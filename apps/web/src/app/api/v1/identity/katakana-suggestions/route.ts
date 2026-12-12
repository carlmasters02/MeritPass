import { KatakanaSuggestionInput } from '@meritpass/contracts';
import { requireStudent } from '@/server/authz';
import { json, parseJson, route } from '@/server/http';
import { enforceRateLimit } from '@/server/rate-limit';
import { suggestKatakana } from '@/server/services/identity';

export const maxDuration = 60;

// API 6 — AI suggestion (labeled; student confirms or types their own).
export const POST = route(async (req, { correlationId }) => {
  const s = await requireStudent();
  const input = await parseJson(req, KatakanaSuggestionInput);
  await enforceRateLimit('aiStudentKatakana', s.userId);
  return json(await suggestKatakana(s, input.pronunciationHint, correlationId), 202);
});
