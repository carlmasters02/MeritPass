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
