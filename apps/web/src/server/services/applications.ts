import 'server-only';
import { after } from 'next/server';
import type { ResponseInput } from '@meritpass/contracts';
import type { Session } from '@/server/authz';
import { ApiError, mapDbError } from '@/server/http';
import { getAttemptView, getStudentApplication, getStudentResults } from '@/server/privileged/student-views';
import { runEvaluationSafe } from './evaluation/run';
import { queuedEvaluationForAttempt } from '@/server/privileged/store';
import { hashShareCode } from './share-links';

// Student application flow (API 27–37). State changes go through §16.7 definer functions with the caller's session.

import { LEGAL_VERSION } from '@/content/legal/meta';

export const POLICY_VERSION = LEGAL_VERSION;

export async function startApplication(s: Session, code: string) {
  const { data, error } = await s.db.rpc('start_application', { p_code_hash: hashShareCode(code) });
  if (error) throw mapDbError(error);
  const row = (data as { application_id: string; created: boolean }[])[0]!;
  return { applicationId: row.application_id, created: row.created };
}

export async function getApplication(s: Session, id: string) {
  const app = await getStudentApplication(s.userId, id);
  if (!app) throw new ApiError('NOT_FOUND');
  return app;
}

export async function updateApplication(s: Session, id: string, motivation: string | undefined) {
  const { error } = await s.db.rpc('update_application_draft', { p_application: id, p_motivation: motivation ?? null } as never);
  if (error) throw mapDbError(error);
  return getApplication(s, id);
}

export async function recordConsents(s: Session, id: string, kinds: string[], policyVersion: string) {
  // A consent must name the version of the documents actually published, so a page opened before a policy change
  // (or a hand-made request) cannot record agreement to a version that is not the current one.
  if (policyVersion !== POLICY_VERSION) {
    throw new ApiError('VALIDATION_FAILED', undefined, [{ path: 'policyVersion', issue: 'not_current' }]);
  }
  const { error } = await s.db.rpc('grant_application_consents', {
    p_application: id, p_kinds: kinds as ('terms' | 'privacy' | 'share_with_employer' | 'ai_assisted_evaluation')[], p_policy_version: policyVersion,
  });
  if (error) throw mapDbError(error);
}

/** The candidate's honesty pledge is required to start (D-20261214-2); it is recorded with the current policy version. */
export async function startAttempt(s: Session, applicationId: string) {
  const { data, error } = await s.db.rpc('start_attempt', { p_application: applicationId, p_pledge_version: POLICY_VERSION });
  if (error) throw mapDbError(error);
  return attemptView(s, data as string);
}

export async function attemptView(s: Session, attemptId: string) {
  const v = await getAttemptView(s.userId, attemptId);
  if (!v) throw new ApiError('NOT_FOUND');
  return v;
}

// SEC-08 / §23.9: strip control characters from text responses (keep newline and tab). ZWNJ/ZWJ (U+200C/U+200D) are kept:
// Sinhala, Bengali and emoji need them. Invisible characters that can smuggle text to a model are handled at scoring
// (evaluation/injection.ts), where they are removed before the model and flagged for the reviewer.
const stripControls = (t: string) => t.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u200B\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, '');

export async function saveResponse(s: Session, attemptId: string, itemId: string, input: ResponseInput) {
  const { data, error } = await s.db.rpc('save_response', {
    p_attempt: attemptId, p_item: itemId, p_revision: input.revision,
    p_selected: (input.selectedOptionIds ?? null) as string[], p_text: (input.textValue !== undefined ? stripControls(input.textValue) : null) as string,
  });
  if (error) throw mapDbError(error);
  const row = (data as { revision: number; saved_at: string }[])[0]!;
  return { revision: row.revision, savedAt: row.saved_at };
}

export async function submitAttempt(s: Session, attemptId: string) {
  const { error } = await s.db.rpc('submit_attempt', { p_attempt: attemptId });
  if (error) throw mapDbError(error);
  return attemptView(s, attemptId);
}

/** API 34: submit and enqueue evaluation (runs after the response, §14.5). */
export async function submitApplication(s: Session, id: string) {
  const { error } = await s.db.rpc('submit_application', { p_application: id });
  if (error) throw mapDbError(error);
  const app = await getApplication(s, id);
  if (app.attempt) {
    const attemptId = app.attempt.id;
    after(async () => {
      const evalId = await queuedEvaluationForAttempt(attemptId);
      if (evalId) await runEvaluationSafe(evalId);
    });
  }
  return app;
}

export async function withdrawApplication(s: Session, id: string, note?: string) {
  const { error } = await s.db.rpc('withdraw_application', { p_application: id, p_note: note ?? null } as never);
  if (error) throw mapDbError(error);
  return getApplication(s, id);
}

export async function requestReview(s: Session, id: string, reason: string) {
  const { data, error } = await s.db.rpc('create_review_request', { p_application: id, p_reason: reason });
  if (error) throw mapDbError(error);
  return { id: data as string, status: 'open' as const };
}

/** API 36: results exist only after human review completion (RLS evaluation_released_to_me). */
export async function getResults(s: Session, applicationId: string) {
  const { data: att } = await s.db.from('assessment_attempts').select('id').eq('application_id', applicationId).maybeSingle();
  if (!att) throw new ApiError('NOT_FOUND');
  const { data: ev } = await s.db.from('evaluations').select('id').eq('attempt_id', att.id)
    .not('human_review_completed_at', 'is', null).order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (!ev) throw new ApiError('NOT_FOUND');
  const res = await getStudentResults(s.userId, applicationId, ev.id);
  if (!res) throw new ApiError('NOT_FOUND');
  return res;
}
