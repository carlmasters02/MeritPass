// Dev-only: measures horizontal overflow on every page of both portals at phone width (default 390px).
// Needs a running app (default :3100) with the demo seeded and DEMO_PASSWORD set. Usage: [W=390] [BASE=http://localhost:3000] node scripts/check-mobile-overflow.mjs
import { chromium } from '@playwright/test';
const base = process.env.BASE ?? 'http://localhost:3100';
const width = Number(process.env.W ?? 390);
const browser = await chromium.launch();
async function sweep(email, locale, seeds, pattern) {
  const ctx = await browser.newContext({ viewport: { width, height: 800 }, extraHTTPHeaders: { 'x-forwarded-for': `192.0.2.${Math.floor(Math.random() * 250) + 1}` } });
  const page = await ctx.newPage();
  if (email) {
    const r = await page.request.post(`${base}/api/v1/auth/sign-in`, { headers: { Origin: base }, data: { email, password: process.env.DEMO_PASSWORD } });
    if (r.status() !== 200) throw new Error('sign-in ' + r.status());
  }
  const seen = new Set(); const queue = seeds.map((p) => `/${locale}${p}`);
  while (queue.length && seen.size < 40) {
    const p = queue.shift(); if (seen.has(p)) continue; seen.add(p);
    const resp = await page.goto(base + p, { waitUntil: 'networkidle' });
    const m = await page.evaluate(() => {
      const de = document.documentElement; const over = de.scrollWidth - de.clientWidth;
      const culprits = over > 0 ? [...document.querySelectorAll('body *')].filter((el) => el.getBoundingClientRect().right > de.clientWidth + 1 && getComputedStyle(el).position !== 'fixed').slice(-3).map((el) => `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)}`) : [];
      return { over, culprits, links: [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')) };
    });
    console.log(`${resp?.status()} ${m.over > 0 ? 'OVERFLOW ' + m.over + 'px' : 'ok'}  ${p}${m.culprits.length ? '  <- ' + m.culprits.join(' | ') : ''}`);
    for (const l of m.links) if (l && pattern.test(l) && !seen.has(l)) queue.push(l);
  }
  await ctx.close();
}
await sweep(null, 'en', ['/', '/auth/sign-in', '/auth/sign-up'], /^\/en\/o\//);
await sweep('sato.haruka@asanoha.example.jp', 'ja', ['/employer', '/employer/opportunities', '/employer/applicants', '/employer/assessments', '/employer/company', '/employer/opportunities/new', '/employer/search?q=Security'], /^\/ja\/employer\/(opportunities\/[0-9a-f-]{36}(\/[a-z]+)?|applications\/[0-9a-f-]{36})$/);
await sweep('anh@students.example.jp', 'en', ['/student', '/student/identity'], /^\/en\/(student\/(applications|attempts)\/[0-9a-f-]{36}(\/results)?|o\/[A-Za-z0-9_-]+)$/);
await sweep('admin@meritpass.example.jp', 'en', ['/admin', '/admin/datasets', '/admin/demo'], /^$/);
await browser.close();
