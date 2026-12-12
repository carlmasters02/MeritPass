import { getMyOrg, requireSession } from '@/server/authz';
import { UpdateMeInput } from '@meritpass/contracts';
import { json, mapDbError, parseJson, route } from '@/server/http';

export const GET = route(async () => {
  const s = await requireSession();
  const org = s.accountType === 'employer' ? await getMyOrg(s) : null;
  return json({ userId: s.userId, accountType: s.accountType, locale: s.locale, isDemo: s.isDemo, org });
});

// Remembered UI language (employers default to Japanese; students choose per visit).
export const PATCH = route(async (req) => {
  const s = await requireSession();
  const input = await parseJson(req, UpdateMeInput);
  const { error } = await s.db.from('profiles').update({ ui_locale: input.uiLocale }).eq('id', s.userId);
  if (error) throw mapDbError(error);
  return new Response(null, { status: 204 });
});
