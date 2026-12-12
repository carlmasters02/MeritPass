import { getMyOrg, requireSession } from '@/server/authz';
import { json, route } from '@/server/http';

export const GET = route(async () => {
  const s = await requireSession();
  const org = s.accountType === 'employer' ? await getMyOrg(s) : null;
  return json({ userId: s.userId, accountType: s.accountType, locale: s.locale, isDemo: s.isDemo, org });
});
