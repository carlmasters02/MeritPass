import 'server-only';
import { after } from 'next/server';
import {
  analyze, checkConstraints, deterministicRepresentations, fitProfile, kanaConvert, legalNameKey, PRESETS, splitParts,
  validateLegalName,
} from '@meritpass/identity-kit';
import type { IdentityInput } from '@meritpass/contracts';
import type { Session } from '@/server/authz';
import { ApiError, mapDbError } from '@/server/http';
import { katakanaModule } from '@/server/ai/prompts/assessment-generation';
import { enqueueOperation, executeOperation } from '@/server/ai/run-operation';
import { updateOperation } from '@/server/privileged/ai-operations';
import '@/server/ai/mock-fixtures';

// API 4–6 (FR-ID-01..10, §24). The legal name is stored exactly as entered (trimmed of White_Space only).

export async function getIdentity(s: Session) {
  const [{ data: rec }, { data: reps }] = await Promise.all([
    s.db.from('identity_records').select('legal_name, name_parts, is_mononym, preferred_name, display_order, updated_at').eq('user_id', s.userId).maybeSingle(),
    s.db.from('identity_representations').select('id, kind, value, source, status, transformations, warnings, ai_operation_id, approved_at').eq('user_id', s.userId).order('created_at'),
  ]);
  return { record: rec ?? null, representations: reps ?? [] };
}

export function preview(legalName: string, katakana?: string, preset?: string) {
  const v = validateLegalName(legalName);
  if (!v.ok) return { ok: false as const, errors: v.errors, warnings: v.warnings };
  const reps = deterministicRepresentations(v.value).map((r) => ({ kind: r.kind, value: r.result.value, transformations: r.result.transformations, warnings: r.result.warnings, requiresUserInput: 'requiresUserInput' in r.result ? (r.result as { requiresUserInput: boolean }).requiresUserInput : false }));
  let kana: { value: string; ok: boolean; transformations: unknown[] } | null = null;
  if (katakana?.trim()) {
    const k = kanaConvert(katakana.trim(), 'katakana');
    kana = { value: k.value, ok: k.ok, transformations: k.transformations };
  }
  const approvedForCheck = [...reps.map((r) => ({ kind: r.kind, value: r.value, status: 'approved' as const })), ...(kana?.ok ? [{ kind: 'katakana', value: kana.value, status: 'approved' as const }] : [])];
  const presets = (preset ? [preset] : Object.keys(PRESETS)).filter((p) => PRESETS[p]).map((p) => fitProfile({ legalName: v.value, representations: approvedForCheck }, PRESETS[p]!));
  return {
    ok: true as const, legalName: v.value, warnings: v.warnings, analysis: analyze(v.value), split: splitParts(v.value),
    representations: reps, katakana: kana, compatibility: presets,
  };
}

const DETERMINISTIC = new Set(['nfc', 'fullwidth', 'halfwidth', 'ascii_folded']);

export async function saveIdentity(s: Session, input: IdentityInput) {
  if (s.accountType !== 'student') throw new ApiError('FORBIDDEN');
  const v = validateLegalName(input.legalName);
  if (!v.ok) throw new ApiError('VALIDATION_FAILED', undefined, v.errors.map((e) => ({ path: 'legalName', issue: e.code, ...(e.position ? { limit: e.position } : {}) })));
  // Representations: deterministic ones must equal what the kit produces now (no client-forged "deterministic" values).
  const det = new Map(deterministicRepresentations(v.value).map((r) => [r.kind, r.result]));
  for (const r of input.representations) {
    if (r.source === 'deterministic' && (!DETERMINISTIC.has(r.kind) || det.get(r.kind as never)?.value !== r.value)) {
      throw new ApiError('VALIDATION_FAILED', undefined, [{ path: `representations.${r.kind}`, issue: 'not_deterministic_output' }]);
    }
    if (r.kind === 'katakana' && !checkConstraints(r.value, { id: 'kana', charset: 'fw_katakana', maxLength: 80, perPart: false, splitRequired: false }).ok) {
      throw new ApiError('VALIDATION_FAILED', undefined, [{ path: 'representations.katakana', issue: 'katakana_only' }]);
    }
  }
  const approvedKinds = input.representations.filter((r) => r.approved && r.kind !== 'custom').map((r) => r.kind);
  if (new Set(approvedKinds).size !== approvedKinds.length) throw new ApiError('VALIDATION_FAILED', undefined, [{ path: 'representations', issue: 'one_approved_per_kind' }]);

  const { error } = await s.db.from('identity_records').upsert({
    user_id: s.userId, legal_name: v.value, legal_name_key: legalNameKey(v.value),
    name_parts: input.nameParts, is_mononym: input.isMononym || splitParts(v.value).isMononym,
    preferred_name: input.preferredName?.trim() || null, display_order: input.displayOrder,
  });
  if (error) throw mapDbError(error);
  const { error: delErr } = await s.db.from('identity_representations').delete().eq('user_id', s.userId).neq('source', 'ai_suggested');
  if (delErr) throw mapDbError(delErr);
  await s.db.from('identity_representations').delete().eq('user_id', s.userId).eq('source', 'ai_suggested').neq('status', 'suggested');
  const now = new Date().toISOString();
  const rows = input.representations.map((r) => ({
    user_id: s.userId, kind: r.kind, value: r.value, source: r.source, status: r.approved ? ('approved' as const) : ('suggested' as const),
    approved_at: r.approved ? now : null,
    transformations: (det.get(r.kind as never)?.transformations ?? []) as never,
    warnings: (det.get(r.kind as never)?.warnings ?? []) as never,
  }));
  if (rows.length) {
    const { error: insErr } = await s.db.from('identity_representations').insert(rows);
    if (insErr) throw mapDbError(insErr);
  }
  return getIdentity(s);
}

/** API 6: AI katakana suggestions (labeled; the student chooses or types their own, §24.7). */
export async function suggestKatakana(s: Session, hint: string | undefined, correlationId: string) {
  const { record } = await getIdentity(s);
  if (!record) throw new ApiError('INVALID_STATE');
  const input = { tokens: splitParts(record.legal_name).parts.map((p) => p.text).slice(0, 8), pronunciationHint: hint?.trim() || null };
  const op = await enqueueOperation(katakanaModule, input, {
    orgId: null, actorId: s.userId, subjectType: 'identity', subjectId: s.userId, exemplarSetId: null, correlationId,
  });
  if (!op) throw new ApiError('INVALID_STATE');
  after(async () => {
    const res = await executeOperation(op.id, katakanaModule, input, []);
    if (!res.ok) return;
    await s.db.from('identity_representations').delete().eq('user_id', s.userId).eq('source', 'ai_suggested').eq('status', 'suggested');
    await s.db.from('identity_representations').insert(res.output.suggestions.map((x) => ({
      user_id: s.userId, kind: 'katakana' as const, value: x.katakana, source: 'ai_suggested' as const, status: 'suggested' as const,
      ai_operation_id: op.id, warnings: [x.note] as never,
    })));
    await updateOperation(op.id, { status: 'succeeded', stage: 'done', finished_at: new Date().toISOString() });
  });
  return { operationId: op.id, status: 'queued' as const };
}
