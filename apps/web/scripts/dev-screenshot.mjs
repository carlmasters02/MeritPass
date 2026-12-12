// Dev-only screenshot helper (docs/images): node scripts/dev-screenshot.mjs <email|-> <path> <out.png> [width] [locale]
import { chromium } from '@playwright/test';
const [email, path, out, width = '1440', locale = 'en'] = process.argv.slice(2);
const base = 'http://localhost:3100';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: Number(width), height: 900 }, deviceScaleFactor: 1, extraHTTPHeaders: { 'x-forwarded-for': `192.0.2.${Math.floor(Math.random() * 250) + 1}` } });
const page = await ctx.newPage();
if (email !== '-') {
  const r = await page.request.post(`${base}/api/v1/auth/sign-in`, { headers: { Origin: base }, data: { email, password: process.env.DEMO_PASSWORD } });
  if (r.status() !== 200) { console.error('sign-in failed', r.status()); process.exit(1); }
}
const resp = await page.goto(`${base}/${locale}${path}`, { waitUntil: process.env.WAIT ?? 'networkidle', timeout: 180000 });
await page.waitForTimeout(Number(process.env.SETTLE ?? 0));
for (const sel of (process.env.CLICK ?? '').split('|').filter(Boolean)) { await page.click(sel); await page.waitForLoadState('networkidle'); await page.waitForTimeout(600); }
await page.screenshot({ path: out, fullPage: process.env.FULL === '1' });
console.log(resp?.status(), page.url());
await browser.close();
