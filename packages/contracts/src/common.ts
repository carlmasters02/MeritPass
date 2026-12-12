import { z } from 'zod';

export const LOCALES = ['en', 'ja'] as const;
export const Locale = z.enum(LOCALES);
export type Locale = z.infer<typeof Locale>;

/** Localized text map; keys ⊆ supported locales (§16.1). At least one locale must be present. */
export const LocalizedText = z
  .object({ en: z.string().max(5000).optional(), ja: z.string().max(5000).optional() })
  .strict()
  .refine((v) => v.en !== undefined || v.ja !== undefined, { message: 'at_least_one_locale' });
export type LocalizedText = z.infer<typeof LocalizedText>;

/** Bilingual text where both locales are required (AI rationales, rubric descriptors). */
export const BilingualText = z.object({ en: z.string().min(1).max(2000), ja: z.string().min(1).max(2000) }).strict();
export type BilingualText = z.infer<typeof BilingualText>;

export const Uuid = z.uuid();

/** Rejects Unicode control characters (SEC-08) except ordinary whitespace in multi-line fields. */
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/;
export const SafeText = (max: number) =>
  z.string().max(max).refine((s) => !CONTROL_CHARS.test(s), { message: 'control_characters' });

export const Pagination = z
  .object({ cursor: z.string().max(200).optional(), limit: z.coerce.number().int().min(1).max(50).default(20) })
  .strict();
