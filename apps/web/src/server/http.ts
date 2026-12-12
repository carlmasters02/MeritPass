import 'server-only';
import { randomUUID } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { ERROR_HTTP, type ErrorCode } from '@meritpass/contracts';
import { log } from '@/server/log';

/** Typed API error mapped to the §17.2 envelope. */
export class ApiError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message?: string,
    public readonly details?: { path: string; issue: string; limit?: number }[],
    public readonly retryAfterSeconds?: number,
  ) {
    super(message ?? code);
  }
}

const GENERIC: Record<ErrorCode, string> = {
  BAD_REQUEST: 'The request could not be read.',
  UNAUTHENTICATED: 'Please sign in.',
  FORBIDDEN: 'You do not have access to this.',
  NOT_FOUND: 'Not found.',
  INVALID_STATE: 'This action is not available right now.',
  CONFLICT: 'This was changed by someone else. Reload and try again.',
  DEADLINE_PASSED: 'The time limit has passed.',
  ALREADY_EXISTS: 'This already exists.',
  VALIDATION_FAILED: 'Some fields need attention.',
  RATE_LIMITED: 'Too many requests. Try again shortly.',
  AI_OUTPUT_INVALID: 'The AI returned an unusable result.',
  AI_UNAVAILABLE: 'The AI service is unavailable.',
  AI_BUDGET_EXCEEDED: 'The AI budget for today has been reached.',
  INTERNAL: 'Something went wrong.',
};

export function correlationIdFrom(req: Request): string {
  const incoming = req.headers.get('x-correlation-id');
  return incoming && /^[A-Za-z0-9_-]{8,64}$/.test(incoming) ? incoming : `c_${randomUUID()}`;
}

export function errorResponse(err: ApiError, correlationId: string) {
  const res = NextResponse.json(
    {
      error: {
        code: err.code,
        message: GENERIC[err.code],
        ...(err.details ? { details: err.details } : {}),
        correlationId,
      },
    },
    { status: ERROR_HTTP[err.code] },
  );
  res.headers.set('x-correlation-id', correlationId);
  if (err.retryAfterSeconds) res.headers.set('Retry-After', String(err.retryAfterSeconds));
  return res;
}

export function zodDetails(error: z.ZodError) {
  return error.issues.slice(0, 20).map((i) => ({
    path: i.path.join('.'),
    issue: i.code === 'too_big' ? 'too_long' : i.code === 'too_small' ? 'too_short' : i.code,
    ...('maximum' in i && typeof i.maximum === 'number' ? { limit: i.maximum } : {}),
  }));
}

/** SEC-06: same-origin check for every non-GET request; JSON content type required for bodies. */
export function assertSameOrigin(req: Request) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return;
  const origin = req.headers.get('origin');
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  if (!origin || !host) throw new ApiError('FORBIDDEN');
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new ApiError('FORBIDDEN');
  }
  if (originHost !== host) throw new ApiError('FORBIDDEN');
}

export async function parseJson<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  const ct = req.headers.get('content-type') ?? '';
  if (!ct.toLowerCase().startsWith('application/json')) throw new ApiError('BAD_REQUEST');
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new ApiError('BAD_REQUEST');
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new ApiError('VALIDATION_FAILED', undefined, zodDetails(parsed.error));
  return parsed.data;
}

export function parseQuery<T extends z.ZodType>(req: NextRequest, schema: T): z.infer<T> {
  const parsed = schema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) throw new ApiError('VALIDATION_FAILED', undefined, zodDetails(parsed.error));
  return parsed.data;
}

type Handler<C> = (req: NextRequest, ctx: C & { correlationId: string }) => Promise<Response>;

/** Route wrapper: correlation ID, origin check, uniform error envelope. Authz happens inside the handler. */
export function route<C extends { params: Promise<Record<string, string>> }>(handler: Handler<C>) {
  return async (req: NextRequest, ctx: C) => {
    const correlationId = correlationIdFrom(req);
    try {
      assertSameOrigin(req);
      const res = await handler(req, { ...ctx, correlationId });
      res.headers.set('x-correlation-id', correlationId);
      return res;
    } catch (err) {
      if (err instanceof ApiError) return errorResponse(err, correlationId);
      log.error({ correlationId, err: err instanceof Error ? { name: err.name, message: err.message } : 'unknown' }, 'unhandled');
      return errorResponse(new ApiError('INTERNAL'), correlationId);
    }
  };
}

export function json<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

/** Map Postgres/PostgREST errors raised by our definer functions to API errors. */
export function mapDbError(error: { code?: string; message?: string } | null): ApiError {
  const msg = error?.message ?? '';
  if (msg.startsWith('UNAUTHENTICATED')) return new ApiError('UNAUTHENTICATED');
  if (msg.startsWith('NOT_FOUND') || error?.code === 'P0002' || error?.code === 'PGRST116') return new ApiError('NOT_FOUND');
  if (msg.startsWith('ALREADY_EXISTS') || error?.code === '23505') return new ApiError('ALREADY_EXISTS');
  if (msg.startsWith('INVALID_STATE')) return new ApiError('INVALID_STATE');
  if (msg.startsWith('DEADLINE_PASSED')) return new ApiError('DEADLINE_PASSED');
  if (msg.startsWith('CONFLICT')) return new ApiError('CONFLICT');
  if (msg.startsWith('VALIDATION_FAILED')) return new ApiError('VALIDATION_FAILED', undefined, [{ path: '', issue: msg.replace(/^VALIDATION_FAILED:\s*/, '').slice(0, 200) }]);
  if (msg.startsWith('FORBIDDEN') || error?.code === '42501') return new ApiError('NOT_FOUND'); // no existence leak
  if (error?.code === '23514' || error?.code === '22023' || error?.code === '22001') return new ApiError('VALIDATION_FAILED');
  return new ApiError('INTERNAL');
}
