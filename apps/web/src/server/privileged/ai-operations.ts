import 'server-only';
import { createServiceClient } from './service-client';
import { jstDayStart } from '@/server/ai/budget';
import type { Json } from '@/server/db/database.types';
import type { AiOpKindT } from '@/server/ai/provider/types';

// Privileged persistence for ai_operations (clients have no write grants). Callers pass a verified actor;
// each function re-asserts that the actor may act for the org before writing (SEC-12).

export interface NewOperation {
  kind: AiOpKindT;
  orgId: string | null;
  /** null = system operation (e.g. evaluation after submit); the caller has verified the subject's org. */
  actorId: string | null;
  subjectType: 'opportunity' | 'assessment_version' | 'evaluation' | 'identity';
  subjectId: string;
  provider: 'aiand' | 'mock' | 'recorded';
  model: string;
  promptId: string;
  promptVersion: string;
  exemplarSetId: string | null;
  inputHash: string;
  correlationId: string;
}

async function assertActor(actorId: string, orgId: string | null) {
  const db = createServiceClient();
  const { data: profile } = await db.from('profiles').select('account_type, deactivated_at').eq('id', actorId).maybeSingle();
  if (!profile || profile.deactivated_at) throw new Error('FORBIDDEN');
  if (orgId) {
    const { data: m } = await db.from('organization_members').select('user_id').eq('org_id', orgId).eq('user_id', actorId).maybeSingle();
    if (!m) throw new Error('FORBIDDEN');
  }
}

/** Inserts a queued operation. Returns null when another active op exists for the subject (unique index). */
export async function insertOperation(op: NewOperation): Promise<{ id: string } | null> {
  if (op.actorId) await assertActor(op.actorId, op.orgId);
  const db = createServiceClient();
  const { data, error } = await db
    .from('ai_operations')
    .insert({
      kind: op.kind, org_id: op.orgId, actor_id: op.actorId, subject_type: op.subjectType, subject_id: op.subjectId,
      provider: op.provider, is_mock: op.provider !== 'aiand', model: op.model, prompt_id: op.promptId,
      prompt_version: op.promptVersion, exemplar_set_id: op.exemplarSetId, input_hash: op.inputHash,
      correlation_id: op.correlationId, stage: 'queued',
    })
    .select('id')
    .single();
  if (error) {
    if (error.code === '23505') return null;
    throw new Error(`insert ai_operation: ${error.code}`);
  }
  return data;
}

export type OperationPatch = Partial<{
  status: 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled';
  stage: string;
  model: string;
  output: Json;
  attempt_count: number;
  input_tokens: number;
  output_tokens: number;
  cost_usd_micros: number;
  latency_ms: number;
  error_code: string | null;
  validation_errors: Json;
  started_at: string;
  finished_at: string;
}>;

/** Internal: called only by run-operation for an operation id it created in the same request. */
export async function updateOperation(id: string, patch: OperationPatch) {
  const db = createServiceClient();
  const { error } = await db.from('ai_operations').update(patch).eq('id', id);
  if (error) throw new Error(`update ai_operation: ${error.code}`);
}

/** Sum of provider-reported cost for the current JST day across all orgs (platform budget, §19.9). */
export async function spentTodayUsdMicros(): Promise<number> {
  const db = createServiceClient();
  const { data, error } = await db
    .from('ai_operations')
    .select('cost_usd_micros')
    .gte('created_at', jstDayStart().toISOString())
    .not('cost_usd_micros', 'is', null);
  if (error) throw new Error(`budget query: ${error.code}`);
  return (data ?? []).reduce((s, r) => s + Number(r.cost_usd_micros ?? 0), 0);
}

/** Cron sweep: operations running longer than 10 minutes fail with TIMEOUT and release the lock (§14.5). */
export async function sweepStaleOperations(): Promise<number> {
  const db = createServiceClient();
  const cutoff = new Date(Date.now() - 10 * 60_000).toISOString();
  const { data, error } = await db
    .from('ai_operations')
    .update({ status: 'failed', error_code: 'TIMEOUT', finished_at: new Date().toISOString() })
    .in('status', ['queued', 'running'])
    .lt('created_at', cutoff)
    .select('id');
  if (error) throw new Error(`sweep: ${error.code}`);
  return data?.length ?? 0;
}

/** §19.8 recorded fallback: latest successful LIVE output for an identical input (same kind + input hash). */
export async function findRecordedOutput(kind: AiOpKindT, inputHash: string) {
  const db = createServiceClient();
  const { data } = await db.from('ai_operations').select('id, output, model').eq('kind', kind).eq('input_hash', inputHash)
    .eq('provider', 'aiand').eq('status', 'succeeded').not('output', 'is', null).order('finished_at', { ascending: false }).limit(1).maybeSingle();
  return data ?? null;
}
