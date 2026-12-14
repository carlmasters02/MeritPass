// §19.5 input minimization: replace contact details before text leaves our servers.
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
// International and Japanese phone formats (e.g. +81 90-1234-5678, 03-1234-5678, 090 1234 5678, ０９０…).
const PHONE = /(?:\+?\d[\d\s\-().０-９]{7,}\d)/g;
const URL_RE = /\bhttps?:\/\/[^\s<>"']+/gi;

export function minimizeText(input: string): string {
  return input
    .normalize('NFKC')
    .replace(EMAIL, '[contact]')
    .replace(URL_RE, '[link]')
    .replace(PHONE, (m) => (m.replace(/\D/g, '').length >= 9 ? '[contact]' : m));
}

// Candidate answers (§19.5): remove emails, links and phone numbers, but keep the text otherwise exactly as written.
// No NFKC here (it would change the candidate's characters), and the phone pattern only matches real phone formats
// (Japanese numbers starting with 0, or +country codes), so IP addresses, dates, times and version numbers survive.
const PHONE_STRICT = /(?:\+\d{1,3}[\s-]?\(?\d{1,4}\)?|(?<!\d)(?<!\d[.:/-])0\d{1,4})[\s-]?\d{2,4}[\s-]?\d{3,4}(?!\d)(?![.:/-]\d)/g;
const FULLWIDTH_DIGITS = /[０-９]/g;

export function minimizeAnswer(input: string): string {
  return input
    .replace(EMAIL, '[contact]')
    .replace(URL_RE, '[link]')
    .replace(PHONE_STRICT, '[contact]')
    // Full-width phone numbers: check a half-width copy, replace in the original.
    .replace(/[＋０-９][０-９－ー\s（）]{8,}[０-９]/g, (m) => (/^(?:\+\d|0)\d/.test(m.replace(FULLWIDTH_DIGITS, (d) => String(d.charCodeAt(0) - 0xff10)).replace('＋', '+')) ? '[contact]' : m));
}
