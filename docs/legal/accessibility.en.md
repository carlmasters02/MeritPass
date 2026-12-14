<!-- Generated from apps/web/src/content/legal by `pnpm legal:export`. Edit the source, not this file. -->

# Accessibility

Version 2026-12.1, updated 14 December 2026

> **Draft for the prototype.** meritPass is a prototype built for NextGen Hackacase 2026 and is not yet offered to the public. The demo uses fictional people and companies only. These documents are drafts written by the team; a qualified professional in Japan will review them before launch.

How meritPass is built to work for everyone, what we have tested and what is still missing.

## Why it matters here

meritPass exists to remove barriers in hiring, so the product itself must not add new ones. People apply with a keyboard, a screen reader, a phone, a zoomed screen, or in their own language.

## Standard and status

meritPass is designed to meet WCAG 2.2 Level AA; it has not yet been independently audited.

We have not run a conformance test under JIS X 8341-3:2016 and make no conformance claim.

## What we have done

- **Keyboard:** everything works with a keyboard, with a visible focus outline and a "Skip to main content" link.
- **Screen readers:** labels on every form field, errors written out in text, and announcements when work is saved, while a timer runs and while AI is working.
- **Color and contrast:** text and controls meet AA contrast, and color is never the only way information is shown.
- **Motion:** animations are short and follow your reduced-motion setting.
- **Phones and zoom:** layouts work on narrow screens and when zoomed.
- **Language:** every page declares its language, and candidate answers keep their own writing direction. Students can use meritPass in 15 languages.
- **Names:** any script, single names and diacritics are accepted, and the legal name is never changed.
- **Signing in:** password managers and pasting work, and there are no puzzles to solve.
- **No proctoring:** assessments do not lock the screen, block copy and paste, or track tab switches, so screen readers, dictation and translation tools keep working.

## How we test

Automated checks with axe (WCAG 2.0 and 2.1, Level A and AA rules) run on every screen of both portals in our end-to-end tests, and the tests fail on any serious or critical issue. We have also checked every page at phone width (390 px).

A full manual review with screen readers such as NVDA and VoiceOver has not been done yet.

## Known limitations

- The 13 student languages other than English and Japanese are machine translations that native speakers have not reviewed yet.
- The Japanese interface has not had a native fluency review yet.
- Timed assessments: the time limit is part of the assessment. The employer can add 25% or 50% extra time for a candidate.
- Assessment tasks are written or edited by employers, sometimes from AI drafts, and can be less clear than the interface. Employers review them before publishing.
- Manual screen reader testing is still to be done.

## Asking for adjustments

If a disability or health condition makes an assessment hard to take as set, contact the employer before you start. Employers in Japan must consider reasonable accommodation in recruitment when asked, under the Act on Employment Promotion of Persons with Disabilities. In meritPass, the employer can give you extra time.

## Tell us about a barrier

If something in meritPass is hard to use, tell us what you tried and what happened. Until a contact address is published here, open an issue in our [GitHub repository](https://github.com/carlmasters02/MeritPass/issues), and do not include personal information.
