// Client-safe JSON fetcher for /api/v1 (same-origin; cookies carry the session).
export type ApiResult<T> = { ok: true; data: T } | { ok: false; code: string; details?: { path: string; issue: string }[] };

export async function apiPost<T>(path: string, body: unknown): Promise<ApiResult<T>> {
  try {
    const res = await fetch(`/api/v1${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body ?? {}),
    });
    const json = res.status === 204 ? null : await res.json().catch(() => null);
    if (!res.ok) return { ok: false, code: json?.error?.code ?? 'INTERNAL', details: json?.error?.details };
    return { ok: true, data: json as T };
  } catch {
    return { ok: false, code: 'INTERNAL' };
  }
}

export async function apiPut<T>(path: string, body: unknown): Promise<ApiResult<T>> {
  try {
    const res = await fetch(`/api/v1${path}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) });
    const json = res.status === 204 ? null : await res.json().catch(() => null);
    if (!res.ok) return { ok: false, code: json?.error?.code ?? 'INTERNAL', details: json?.error?.details };
    return { ok: true, data: json as T };
  } catch {
    return { ok: false, code: 'INTERNAL' };
  }
}

export async function apiPatch<T>(path: string, body: unknown): Promise<ApiResult<T>> {
  try {
    const res = await fetch(`/api/v1${path}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) });
    const json = res.status === 204 ? null : await res.json().catch(() => null);
    if (!res.ok) return { ok: false, code: json?.error?.code ?? 'INTERNAL', details: json?.error?.details };
    return { ok: true, data: json as T };
  } catch {
    return { ok: false, code: 'INTERNAL' };
  }
}
