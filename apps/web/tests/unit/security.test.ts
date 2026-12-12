import { describe, expect, it } from 'vitest';
import { Writable } from 'node:stream';
import { ApiError, assertSameOrigin, mapDbError } from '@/server/http';
import { createLogger } from '@/server/log';
import { cronAuthorized } from '@/server/privileged/cron';

const req = (method: string, headers: Record<string, string>) => new Request('http://localhost:3000/api/v1/x', { method, headers });

describe('SEC-06 origin check', () => {
  it('allows GET without Origin', () => expect(() => assertSameOrigin(req('GET', {}))).not.toThrow());
  it('allows same-origin POST', () =>
    expect(() => assertSameOrigin(req('POST', { origin: 'http://localhost:3000', host: 'localhost:3000' }))).not.toThrow());
  it('rejects cross-origin POST', () =>
    expect(() => assertSameOrigin(req('POST', { origin: 'https://evil.example', host: 'localhost:3000' }))).toThrow(ApiError));
  it('rejects POST without Origin', () => expect(() => assertSameOrigin(req('POST', { host: 'localhost:3000' }))).toThrow(ApiError));
});

describe('SEC-02 no existence leak', () => {
  it('maps FORBIDDEN/42501 to NOT_FOUND', () => {
    expect(mapDbError({ code: '42501', message: 'FORBIDDEN' }).code).toBe('NOT_FOUND');
    expect(mapDbError({ code: 'P0001', message: 'INVALID_STATE: a -> b' }).code).toBe('INVALID_STATE');
  });
});

describe('SEC-28 logger redaction', () => {
  it('never writes keys, emails, legal names or answers', () => {
    let out = '';
    const sink = new Writable({ write(chunk, _e, cb) { out += chunk.toString(); cb(); } });
    const log = createLogger(sink as never);
    log.info({
      email: 'student@example.com', legal_name: 'Nguyễn Văn A', headers: { authorization: 'Bearer sk-secret' },
      user: { password: 'hunter22222', email: 'x@example.com' }, item: { text_value: 'my answer' }, opId: 'op-1',
    }, 'test');
    expect(out).not.toMatch(/student@example\.com|Nguyễn|sk-secret|hunter2|my answer|x@example/);
    expect(out).toContain('op-1');
  });
});

describe('cron auth', () => {
  it('requires exact bearer secret', () => {
    expect(cronAuthorized('Bearer abc', 'abc')).toBe(true);
    expect(cronAuthorized('Bearer abd', 'abc')).toBe(false);
    expect(cronAuthorized(null, 'abc')).toBe(false);
  });
});
