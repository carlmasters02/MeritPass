import { z } from 'zod';

// §17.2 error envelope.
export const ERROR_HTTP = {
  BAD_REQUEST: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  INVALID_STATE: 409,
  CONFLICT: 409,
  DEADLINE_PASSED: 409,
  ALREADY_EXISTS: 409,
  VALIDATION_FAILED: 422,
  RATE_LIMITED: 429,
  AI_OUTPUT_INVALID: 502,
  AI_UNAVAILABLE: 503,
  AI_BUDGET_EXCEEDED: 503,
  INTERNAL: 500,
} as const;
export type ErrorCode = keyof typeof ERROR_HTTP;
export const ErrorCodeSchema = z.enum(Object.keys(ERROR_HTTP) as [ErrorCode, ...ErrorCode[]]);

export const ErrorDetail = z.object({
  path: z.string(),
  issue: z.string(),
  limit: z.number().optional(),
});
export const ErrorEnvelope = z.object({
  error: z.object({
    code: ErrorCodeSchema,
    message: z.string(),
    details: z.array(ErrorDetail).optional(),
    correlationId: z.string(),
  }),
});
export type ErrorEnvelope = z.infer<typeof ErrorEnvelope>;
