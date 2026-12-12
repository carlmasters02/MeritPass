import 'server-only';
import { createHash } from 'node:crypto';
import { createServiceClient } from './service-client';

// §21.6 retrieval: human_reviewed exemplars only, exact task + role family first, then locale, then the rest;
// deterministic order per input hash so runs are reproducible. Exemplars are platform data (no org/user content).
export async function retrieveExemplars(task: 'job_analysis' | 'assessment_generation' | 'response_evaluation',
  roleFamily: string, locale: string, k: number, inputHash: string) {
  const db = createServiceClient();
  const { data } = await db.from('exemplars').select('id, dataset_version_id, role_family, locale, payload')
    .eq('task', task).eq('human_reviewed', true).limit(500);
  const rows = data ?? [];
  if (!rows.length || k <= 0) return { exemplarSetId: null as string | null, exemplars: [] as { id: string; payload: unknown }[] };
  const tie = (id: string) => createHash('sha256').update(`${inputHash}:${id}`).digest('hex');
  const score = (r: (typeof rows)[number]) => (r.role_family === roleFamily ? 2 : 0) + (r.locale === locale ? 1 : 0);
  const picked = [...rows].sort((a, b) => score(b) - score(a) || (tie(a.id) < tie(b.id) ? -1 : 1)).slice(0, k);
  return { exemplarSetId: picked[0]!.dataset_version_id, exemplars: picked.map((r) => ({ id: r.id, payload: r.payload })) };
}
