import { z } from 'zod';
import { SectionEdit } from '@meritpass/contracts';
import { requireOrgMember } from '@/server/authz';
import { ApiError, json, parseJson, route } from '@/server/http';
import { updateSection } from '@/server/services/assessments';

type P = { params: Promise<{ vId: string; sectionId: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// Section title/stimulus edit (FR-ASM-05 partial)
export const PATCH = route<P>(async (req, { params }) => {
  const s = await requireOrgMember();
  const p = await params;
  const input = await parseJson(req, SectionEdit);
  return json(await updateSection(s, uuid(p.vId), uuid(p.sectionId), input as never));
});
