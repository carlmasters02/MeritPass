import { z } from 'zod';
import { SafeText } from './common';
import { RepKind } from './enums';

// API 4–6 (§24).
export const NamePart = z.object({
  text: z.string().min(1).max(200),
  role: z.enum(['given', 'family', 'patronymic', 'particle', 'other']).nullable(),
}).strict();

export const IdentityInput = z.object({
  legalName: z.string().min(1).max(400), // validated by identity-kit (code points, control chars, script rules)
  nameParts: z.array(NamePart).max(12).default([]),
  isMononym: z.boolean().default(false),
  preferredName: SafeText(120).optional(),
  displayOrder: z.enum(['as_entered', 'given_first', 'family_first']).default('as_entered'),
  representations: z.array(z.object({
    kind: RepKind,
    value: z.string().min(1).max(400),
    source: z.enum(['deterministic', 'ai_suggested', 'user_entered']),
    approved: z.boolean(),
  }).strict()).max(12).default([]),
}).strict();
export type IdentityInput = z.infer<typeof IdentityInput>;

export const CompatPreset = z.enum(['fw_katakana_20_split', 'hw_upper_latin_30', 'sjis_any_30', 'latin_split_required']);
export const IdentityPreviewInput = z.object({
  legalName: z.string().min(1).max(400),
  nameParts: z.array(NamePart).max(12).optional(),
  katakana: z.string().max(80).optional(),
  preset: CompatPreset.optional(),
}).strict();

export const KatakanaSuggestionInput = z.object({ pronunciationHint: SafeText(100).optional() }).strict();
