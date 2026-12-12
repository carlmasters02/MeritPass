import 'server-only';
import { createHmac } from 'node:crypto';
import type { Json } from '@/server/db/database.types';
import { APPLICANTS, ASANOHA_ANALYSIS, ASANOHA_JD, asanohaAssessment, KITANOUMI_ANALYSIS, KITANOUMI_JD, SEED_VERSION } from '@/server/demo/fixtures';
import { hashShareCode } from '@/server/services/share-links';
import { createServiceClient } from './service-client';

// FR-ADM-02 demo reset. Caller must be an admin (checked here again) and the deployment must be in demo mode.
const ID = (n: number) => `de300000-0000-4000-8000-${String(n).padStart(12, '0')}`;

export function demoShareCode(password: string, key: string) {
  return createHmac('sha256', password).update(`meritpass-demo-share:${key}`).digest('base64url').slice(0, 22);
}

/** actor: a verified admin user id, or 'system' when called with the server-to-server bearer secret (bootstrap). */
export async function runDemoReset(actor: string | 'system', password: string, appBaseUrl: string) {
  const db = createServiceClient();
  if (actor !== 'system') {
    const { data: me } = await db.from('profiles').select('account_type').eq('id', actor).maybeSingle();
    if (me?.account_type !== 'admin') throw new Error('FORBIDDEN');
  }
  const prebuiltCode = demoShareCode(password, 'asanoha-prebuilt');
  const payload = {
    seedVersion: SEED_VERSION,
    users: [
      { key: 'sato', id: ID(1), email: 'sato.haruka@asanoha.example.jp', type: 'employer', displayName: 'Sato Haruka', locale: 'ja' },
      { key: 'kitanoumi', id: ID(2), email: 'hr@kitanoumi.example.jp', type: 'employer', displayName: 'Kitanoumi HR', locale: 'ja' },
      { key: 'anh', id: ID(11), email: 'anh@students.example.jp', type: 'student', displayName: 'Anh' },
      { key: 'kalinda', id: ID(12), email: 'kalinda@students.example.jp', type: 'student', displayName: 'Kalinda' },
      { key: 'maria', id: ID(13), email: 'maria@students.example.jp', type: 'student', displayName: 'María José' },
      { key: 'admin', id: ID(99), email: 'admin@meritpass.example.jp', type: 'admin', displayName: 'Demo admin', locale: 'ja' },
    ],
    orgs: [
      { key: 'asanoha', owner: 'sato', name: 'Asanoha Cyber Co., Ltd.', nameJa: '麻の葉サイバー株式会社', website: 'https://asanoha.example.jp', industry: 'Security services', sizeBand: '50-249', description: 'Fictional security services company (demo).' },
      { key: 'kitanoumi', owner: 'kitanoumi', name: 'Kitanoumi Logistics', nameJa: '北の海ロジスティクス', website: 'https://kitanoumi.example.jp', industry: 'Logistics', sizeBand: '250-999', description: 'Fictional logistics company (demo).' },
    ],
    opportunities: [
      { key: 'asanoha-live', org: 'asanoha', title: 'Security Operations Intern', employmentType: 'internship', roleFamily: 'security_ops', locationText: 'Tokyo (Shibuya)', workStyle: 'hybrid', compensationText: '¥1,500 / hour', descriptionRaw: ASANOHA_JD },
      { key: 'asanoha-prebuilt', org: 'asanoha', title: 'Security Operations Intern — Spring intake', employmentType: 'internship', roleFamily: 'security_ops', locationText: 'Tokyo (Shibuya)', workStyle: 'hybrid', compensationText: '¥1,500 / hour', descriptionRaw: ASANOHA_JD,
        analysis: ASANOHA_ANALYSIS, decisions: [{ ord: 3, decision: 'assess_instead' }, { ord: 7, decision: 'remove', note: 'We accept résumés in English or Japanese; Japanese is assessed in the runbook tasks.' }], approve: true,
        assessment: asanohaAssessment(), timeLimit: 35, publish: true, shareCodeHash: hashShareCode(prebuiltCode), shareCodeHint: prebuiltCode.slice(-4) },
      { key: 'kitanoumi-support', org: 'kitanoumi', title: 'Customer Support Associate', employmentType: 'full_time', roleFamily: 'customer_support', locationText: 'Osaka', workStyle: 'onsite', descriptionRaw: KITANOUMI_JD,
        analysis: KITANOUMI_ANALYSIS, approve: true },
    ],
    applications: APPLICANTS.map((a) => ({ ...a, opportunity: 'asanoha-prebuilt' })),
  };
  const started = Date.now();
  const { data, error } = await db.rpc('demo_reset', { p_password: password, p_payload: payload as unknown as Json });
  if (error) throw new Error(`demo_reset: ${error.message}`);
  const result = data as unknown as { evaluations: string[]; opportunities: Record<string, string>; seedVersion: string };
  return {
    seedVersion: result.seedVersion, durationMs: Date.now() - started, evaluationIds: result.evaluations,
    prebuiltShareUrl: `${appBaseUrl}/o/${prebuiltCode}`,
    accounts: payload.users.map((u) => ({ email: u.email, type: u.type })),
  };
}

/** API 47 (FR-ADM-01): AI usage aggregates from ai_operations (no prompts, no outputs). */
export async function aiUsage(adminId: string, days: number) {
  const db = createServiceClient();
  const { data: me } = await db.from('profiles').select('account_type').eq('id', adminId).maybeSingle();
  if (me?.account_type !== 'admin') throw new Error('FORBIDDEN');
  const since = new Date(Date.now() - days * 86_400_000).toISOString();
  const { data } = await db.from('ai_operations')
    .select('kind, provider, model, status, attempt_count, latency_ms, cost_usd_micros, input_tokens, output_tokens, exemplar_set_id, created_at')
    .gte('created_at', since).limit(5000);
  const rows = data ?? [];
  const groups = new Map<string, typeof rows>();
  for (const r of rows) {
    const k = `${r.kind}|${r.provider}|${r.model ?? ''}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(r);
  }
  const pct = (xs: number[], p: number) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))]! : null; };
  return {
    days, since,
    rows: [...groups.entries()].map(([k, rs]) => {
      const [kind = '', provider = '', model = ''] = k.split('|');
      const lat = rs.map((r) => r.latency_ms).filter((x): x is number => typeof x === 'number');
      return {
        kind, provider, model, isMock: provider !== 'aiand', calls: rs.length,
        succeeded: rs.filter((r) => r.status === 'succeeded').length, failed: rs.filter((r) => r.status === 'failed').length,
        firstAttemptValid: rs.filter((r) => r.status === 'succeeded' && r.attempt_count === 1).length,
        withExemplars: rs.filter((r) => r.exemplar_set_id).length,
        latencyP50Ms: pct(lat, 0.5), latencyP95Ms: pct(lat, 0.95),
        costUsd: rs.reduce((a, r) => a + Number(r.cost_usd_micros ?? 0), 0) / 1_000_000,
        inputTokens: rs.reduce((a, r) => a + (r.input_tokens ?? 0), 0), outputTokens: rs.reduce((a, r) => a + (r.output_tokens ?? 0), 0),
      };
    }).sort((a, b) => a.kind.localeCompare(b.kind) || a.provider.localeCompare(b.provider)),
  };
}

/** Dataset version card (§21.10): versions and exemplar counts. */
export async function datasetVersions(adminId: string) {
  const db = createServiceClient();
  const { data: me } = await db.from('profiles').select('account_type').eq('id', adminId).maybeSingle();
  if (me?.account_type !== 'admin') throw new Error('FORBIDDEN');
  const { data: versions } = await db.from('dataset_versions').select('id, name, version, purpose, source, external_ref, record_count, review_status, content_hash, notes, created_at');
  const { data: ex } = await db.from('exemplars').select('dataset_version_id, locale, human_reviewed');
  return (versions ?? []).map((v) => ({
    ...v,
    exemplars: {
      total: (ex ?? []).filter((e) => e.dataset_version_id === v.id).length,
      humanReviewed: (ex ?? []).filter((e) => e.dataset_version_id === v.id && e.human_reviewed).length,
      byLocale: Object.fromEntries(['en', 'ja', 'vi'].map((l) => [l, (ex ?? []).filter((e) => e.dataset_version_id === v.id && e.locale === l).length])),
    },
  }));
}
