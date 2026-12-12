import { z } from 'zod';
import { requireSession } from '@/server/authz';
import { ApiError, json, route } from '@/server/http';

// API 44 — poll status. RLS + column grants: actor or org members; `output` is never returned to clients.
export const GET = route<{ params: Promise<{ opId: string }> }>(async (_req, { params }) => {
  const s = await requireSession();
  const { opId } = await params;
  if (!z.uuid().safeParse(opId).success) throw new ApiError('NOT_FOUND');
  const { data } = await s.db
    .from('ai_operations')
    .select('id, kind, status, stage, error_code, is_mock, provider, model, created_at, started_at, finished_at')
    .eq('id', opId)
    .maybeSingle();
  if (!data) throw new ApiError('NOT_FOUND');
  return json({
    id: data.id, kind: data.kind, status: data.status, stage: data.stage, errorCode: data.error_code,
    isMock: data.is_mock, provider: data.provider, model: data.model,
    createdAt: data.created_at, startedAt: data.started_at, finishedAt: data.finished_at,
  });
});
