import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const config = [
  ...nextVitals,
  ...nextTs,
  { ignores: ['.next/**', 'node_modules/**', 'next-env.d.ts', 'src/server/db/database.types.ts', 'playwright-report/**'] },
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', destructuredArrayIgnorePattern: '^_' }],
      // SEC-07
      'react/no-danger': 'error',
      'no-restricted-syntax': ['error', { selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']", message: 'SEC-07: no dangerouslySetInnerHTML' }],
      // SEC-12: service-role client only inside src/server/privileged/**
      'no-restricted-imports': ['error', {
        patterns: [{ group: ['**/privileged/service-client', '@/server/privileged/service-client'], message: 'SEC-12: service-role client is privileged-only' }],
        paths: [{ name: '@supabase/supabase-js', importNames: ['createClient'], message: 'Use createUserClient(); service role only in privileged/' }],
      }],
    },
  },
  {
    files: ['src/server/privileged/**'],
    rules: { 'no-restricted-imports': 'off' },
  },
  {
    // E2E fixtures create confirmed synthetic users through the local admin API; never shipped.
    files: ['tests/e2e/**'],
    rules: { 'no-restricted-imports': 'off' },
  },
  {
    files: ['src/components/**', 'src/lib/**', 'src/app/**/*.tsx'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [{ group: ['@/server/privileged/*'], message: 'Client/UI code must not import privileged modules' }] }],
    },
  },
];
export default config;
