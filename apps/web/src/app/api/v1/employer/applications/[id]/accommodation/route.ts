import { z } from 'zod';
import { AccommodationInput } from '@meritpass/contracts';
import { requireOrgMember } from '@/server/authz';
import { ApiError, parseJson, route } from '@/server/http';
import { setAccommodation } from '@/server/services/review';

type P = { params: Promise<{ id: string }> };
const uuid = (v: string) => { if (!z.uuid().safeParse(v).success) throw new ApiError('NOT_FOUND'); return v; };

// API 43 (§13.5)
export const POST = route<P>(async (req, { params }) => {
  const s = await requireOrgMember();
  const input = await parseJson(req, AccommodationInput);
  await setAccommodation(s, uuid((await params).id), input.pct);
  return new Response(null, { status: 204 });
});
