import { describe, expect, it } from 'vitest';
import { LocalizedText, SafeText, SignUpInput, ErrorEnvelope, OrganizationCreateInput } from '../src';

describe('contracts', () => {
  it('LocalizedText rejects unknown locales and empty maps', () => {
    expect(LocalizedText.safeParse({ en: 'x' }).success).toBe(true);
    expect(LocalizedText.safeParse({ fr: 'x' }).success).toBe(false);
    expect(LocalizedText.safeParse({}).success).toBe(false);
  });
  it('SafeText rejects control and bidi-override characters', () => {
    expect(SafeText(50).safeParse('Nguyễn Thị Minh Khai').success).toBe(true);
    expect(SafeText(50).safeParse('abc\u202Edef').success).toBe(false);
    expect(SafeText(50).safeParse('abc\u0007').success).toBe(false);
  });
  it('SignUpInput enforces 10-char passwords and blocks admin self-registration (mass assignment)', () => {
    const base = { email: 'a@example.com', password: 'longenough1', accountType: 'student' };
    expect(SignUpInput.safeParse(base).success).toBe(true);
    expect(SignUpInput.safeParse({ ...base, password: 'short' }).success).toBe(false);
    expect(SignUpInput.safeParse({ ...base, accountType: 'admin' }).success).toBe(false);
    expect(SignUpInput.safeParse({ ...base, isAdmin: true }).success).toBe(false);
  });
  it('Organization website must be https', () => {
    expect(OrganizationCreateInput.safeParse({ name: 'Acme', website: 'http://x.example' }).success).toBe(false);
    expect(OrganizationCreateInput.safeParse({ name: 'Acme', website: 'https://x.example' }).success).toBe(true);
  });
  it('ErrorEnvelope shape', () => {
    expect(ErrorEnvelope.safeParse({ error: { code: 'NOT_FOUND', message: 'x', correlationId: 'c' } }).success).toBe(true);
    expect(ErrorEnvelope.safeParse({ error: { code: 'NOPE', message: 'x', correlationId: 'c' } }).success).toBe(false);
  });
});
