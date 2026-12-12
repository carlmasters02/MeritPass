import { z } from 'zod';
import { ItemEdit } from '@meritpass/contracts';
import { requireOrgMember } from '@/server/authz';
import { ApiError, json, parseJson, route } from '@/server/http';
import { deleteItem, replaceItem } from '@/server/services/assessments';

type P = { params: Promise<{ vId: string; itemId: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// API 19–20 (reduced editor: replace text/key/rubric, delete)
export const PUT = route<P>(async (req, { params }) => {
  const s = await requireOrgMember();
  const p = await params;
  const input = await parseJson(req, ItemEdit);
  return json(await replaceItem(s, uuid(p.vId), uuid(p.itemId), input));
});

export const DELETE = route<P>(async (_req, { params }) => {
  const s = await requireOrgMember();
  const p = await params;
  return json(await deleteItem(s, uuid(p.vId), uuid(p.itemId)));
});
