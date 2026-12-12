import type { NextConfig } from 'next';
import path from 'node:path';
import { loadEnvConfig } from '@next/env';
import createNextIntlPlugin from 'next-intl/plugin';

// Single gitignored .env at the repo root (D-20261212-4).
loadEnvConfig(path.resolve(import.meta.dirname, '../..'));

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

// Static security headers (SEC-05). CSP with per-request nonce is set in src/proxy.ts.
const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
];

const config: NextConfig = {
  devIndicators: false,
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ['@meritpass/contracts', '@meritpass/identity-kit'],
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default withNextIntl(config);
