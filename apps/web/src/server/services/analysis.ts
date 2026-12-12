import 'server-only';
import { after } from 'next/server';
import type { JobAnalysisInput } from '@meritpass/contracts';
import type { OrgSession } from '@/server/authz';
import { ApiError } from '@/server/http';
import { log } from '@/server/log';
import { minimizeText } from '@/server/ai/minimize';
import { detectLanguage, jobAnalysisModule, mapAnalysis } from '@/server/ai/prompts/job-analysis';
import { canonicalHash, enqueueOperation, executeOperation } from '@/server/ai/run-operation';
import { env } from '@/server/env';
import { retrieveExemplars } from '@/server/privileged/exemplars';
import { updateOperation } from '@/server/privileged/ai-operations';
import { storeAnalysis } from '@/server/privileged/store';
import { getOpportunity } from './opportunities';
import '@/server/ai/mock-fixtures';

// API 11 (FR-ANL-01..04): async job analysis (§14.5). Returns the operation id; work continues after the response.
export async function startAnalysis(s: OrgSession, opportunityId: string, correlationId: string) {
  const opp = await getOpportunity(s, opportunityId);
  if (!['draft', 'requirements_review'].includes(opp.status)) throw new ApiError('INVALID_STATE');
  const descriptionRedacted = minimizeText(opp.description_raw);
  const input: JobAnalysisInput = {
    opportunityId: opp.id, title: opp.title, employmentType: opp.employment_type as JobAnalysisInput['employmentType'],
    roleFamily: opp.role_family as JobAnalysisInput['roleFamily'], descriptionRedacted,
    descriptionLang: detectLanguage(descriptionRedacted),
    ...(opp.conditions_text ? { conditionsText: minimizeText(opp.conditions_text) } : {}),
  };
  // §21.6: reviewed exemplars (k = 3) when enabled; the dataset version is recorded on the operation.
  const ex = env().AI_EXEMPLARS_ENABLED
    ? await retrieveExemplars('job_analysis', input.roleFamily, input.descriptionLang === 'ja' ? 'ja' : 'en', 3, canonicalHash(input))
    : { exemplarSetId: null, exemplars: [] };
  const op = await enqueueOperation(jobAnalysisModule, input, {
    orgId: s.orgId, actorId: s.userId, subjectType: 'opportunity', subjectId: opp.id, exemplarSetId: ex.exemplarSetId, correlationId,
  });
  if (!op) throw new ApiError('INVALID_STATE', 'An analysis is already running.');

  after(async () => {
    try {
      const res = await executeOperation(op.id, jobAnalysisModule, input, ex.exemplars);
      if (!res.ok) return;
      await updateOperation(op.id, { status: 'running', stage: 'saving' });
      const rows = mapAnalysis(input, res.output);
      const setId = await storeAnalysis(s.userId, s.orgId, opp.id, op.id, rows);
      await updateOperation(op.id, { status: 'succeeded', stage: 'done', finished_at: new Date().toISOString() });
      log.info({ opId: op.id, setId, correlationId }, 'analysis stored');
    } catch (err) {
      log.error({ opId: op.id, correlationId, err: err instanceof Error ? err.message.slice(0, 200) : 'unknown' }, 'analysis failed');
      await updateOperation(op.id, { status: 'failed', error_code: 'INTERNAL', finished_at: new Date().toISOString() }).catch(() => {});
    }
  });
  return { operationId: op.id, status: 'queued' as const };
}
