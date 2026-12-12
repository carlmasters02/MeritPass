import { getRequestConfig } from 'next-intl/server';
import { hasLocale } from 'next-intl';
import { routing } from './routing';

type Msgs = Record<string, unknown>;
const merge = (base: Msgs, over: Msgs): Msgs => {
  const out: Msgs = { ...base };
  for (const [k, v] of Object.entries(over)) {
    out[k] = v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object' ? merge(base[k] as Msgs, v as Msgs) : v;
  }
  return out;
};

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  const en = (await import('../../messages/en.json')).default as Msgs;
  if (locale === 'en') return { locale, messages: en };
  // Additional languages contain the student-facing namespaces; anything missing falls back to English.
  const own = (await import(`../../messages/${locale}.json`).catch(() => ({ default: {} }))).default as Msgs;
  return { locale, messages: merge(en, own) };
});
