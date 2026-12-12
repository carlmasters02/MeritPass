import 'server-only';
import pino from 'pino';

// SEC-28: redact secrets and personal content. Log IDs, not content.
export const REDACT_PATHS = [
  'authorization', 'headers.authorization', 'headers.cookie', 'req.headers.authorization', 'req.headers.cookie',
  '*.apiKey', '*.api_key', '*.password', '*.token', '*.access_token', '*.refresh_token',
  'email', '*.email', 'legal_name', '*.legal_name', 'legalName', '*.legalName', 'name_parts', '*.name_parts',
  'text_value', '*.text_value', 'answer', '*.answer', 'answers', '*.answers', 'response', '*.response',
  'motivation', '*.motivation', 'prompt', '*.prompt', 'messages', '*.messages',
];

export function createLogger(destination?: pino.DestinationStream) {
  return pino(
    {
      level: process.env.LOG_LEVEL ?? 'info',
      redact: { paths: REDACT_PATHS, censor: '[REDACTED]' },
      base: { service: 'meritpass-web' },
      timestamp: pino.stdTimeFunctions.isoTime,
    },
    destination,
  );
}

export const log = createLogger();
