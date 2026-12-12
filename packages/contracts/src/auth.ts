import { z } from 'zod';
import { SafeText } from './common';

export const PASSWORD_MIN = 10; // §18.1, SEC-10

export const SignUpInput = z
  .object({
    email: z.email().max(254),
    password: z.string().min(PASSWORD_MIN).max(128),
    accountType: z.enum(['student', 'employer']),
    locale: z.enum(['en', 'ja']).default('en'),
  })
  .strict();
export type SignUpInput = z.infer<typeof SignUpInput>;

export const SignInInput = z.object({ email: z.email().max(254), password: z.string().min(1).max(128) }).strict();
export type SignInInput = z.infer<typeof SignInInput>;

export const OrganizationCreateInput = z
  .object({
    name: SafeText(160).pipe(z.string().trim().min(1)),
    nameJa: SafeText(160).optional(),
    website: z.url({ protocol: /^https$/ }).max(300).optional(),
  })
  .strict();
export type OrganizationCreateInput = z.infer<typeof OrganizationCreateInput>;

export const UpdateMeInput = z.object({ uiLocale: z.enum(['en', 'ja']) }).strict();
