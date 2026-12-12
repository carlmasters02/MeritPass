import { z } from 'zod';
import { GenerateDraftInput } from '@meritpass/contracts';
import { requireOrgMember } from '@/server/authz';
import { ApiError, json, parseJson, route } from '@/server/http';
import { enforceRateLimit } from '@/server/rate-limit';
import { createTemplateDraft, startGeneration } from '@/server/services/assessments';

export const maxDuration = 300;
type P = { params: Promise<{ id: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// API 16: mode 'ai' = live generation (202 + operation); mode 'template' = T-H.01 template draft (201).
export const POST = route<P>(async (req, { params, correlationId }) => {
  const s = await requireOrgMember();
  const id = uuid((await params).id);
  const input = await parseJson(req, GenerateDraftInput);
  if (input.mode === 'template') return json(await createTemplateDraft(s, id), 201);
  await enforceRateLimit('aiOrg', s.orgId);
  return json(await startGeneration(s, id, input.targetMinutes, correlationId), 202);
});
