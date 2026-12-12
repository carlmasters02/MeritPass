import { StartApplicationInput } from '@meritpass/contracts';
import { requireStudent } from '@/server/authz';
import { json, parseJson, route } from '@/server/http';
import { listStudentApplications } from '@/server/privileged/student-views';
import { startApplication } from '@/server/services/applications';

// API 27 — idempotent per (opportunity, student): 201 when created, 200 when existing.
export const POST = route(async (req) => {
  const s = await requireStudent();
  const input = await parseJson(req, StartApplicationInput);
  const r = await startApplication(s, input.code);
  return json(r, r.created ? 201 : 200);
});

// Student dashboard (FR-DASH-01)
export const GET = route(async () => {
  const s = await requireStudent();
  return json({ items: await listStudentApplications(s.userId) });
});
