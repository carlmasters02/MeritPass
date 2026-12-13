# Legal, privacy and responsible-AI notes

> The meritPass team are not lawyers, and nothing here is legal advice. This page lists the legal material in the repository, the design choices made to reduce risk, what must be filled in before launch, and the questions a qualified professional in Japan must answer first (spec §27).

## What is in place

| Item | Where | Status |
|---|---|---|
| Terms of Use | App: `/[locale]/legal/terms` · Repo: [docs/legal/terms.en.md](legal/terms.en.md), [日本語](legal/terms.ja.md) | Draft, not reviewed by a lawyer |
| Privacy Policy (APPI-structured) | `/[locale]/legal/privacy` · [en](legal/privacy.en.md), [ja](legal/privacy.ja.md) | Draft, not reviewed by a lawyer |
| Accessibility statement | `/[locale]/legal/accessibility` · [en](legal/accessibility.en.md), [ja](legal/accessibility.ja.md) | Draft; states the WCAG target and no conformance claim |
| AI transparency notice | `/[locale]/legal/ai` · [en](legal/ai.en.md), [ja](legal/ai.ja.md) | Draft |
| Policy links on every screen | Footer of the public pages and the signed-in app | Done |
| Notice at sign-up | Sign-up page: agreeing to the terms, having read the privacy policy | Done |
| Separate, versioned consents | Four consents before an application is submitted, each linked to its document; the server accepts only the current version (`LEGAL_VERSION`) | Done |
| Machine-translation notice | Footer in the 13 student-only languages | Done |
| Third-party licenses | [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md), every production dependency with its license text, plus the bundled fonts | Done (`pnpm legal:notices`) |
| Security contact | [SECURITY.md](../SECURITY.md) and `/.well-known/security.txt` (RFC 9116, expires 2027-12-14) | Done |
| Code of conduct | [CODE_OF_CONDUCT.md](../CODE_OF_CONDUCT.md) | Done |

**How the documents are kept honest.** The texts live in `apps/web/src/content/legal/` (English source, Japanese translation). `pnpm legal:export` writes the Markdown copies in `docs/legal/`. Unit tests (`apps/web/tests/unit/legal.test.ts`) fail when:
- the Markdown copies are stale;
- the English and Japanese structures differ;
- a link is broken;
- a banned claim appears (exemption, "not regulated", compliance, "fully accessible", conformance);
- the approved positioning sentence is missing;
- the consent version and the document version differ.

The legal pages are checked with axe in the end-to-end tests.

**Languages.** The documents exist in English and Japanese. The Japanese text is an unreviewed translation and says so; the English version prevails until it is reviewed. The other 13 student languages show the English text with a translated note.

## Before launch: placeholders to fill

These are written into the documents as statements that the information "will be published before launch". Each needs a founder decision or a professional, not more code.

- **Operator identity** (Privacy §"Who is responsible", Terms §"Contact"): legal name, address and representative of the business operating meritPass (APPI requires these to be available to the people whose data is held).
- **Contact point** for privacy requests (disclosure, correction, deletion, suspension of use) and general contact. The accessibility statement temporarily points to GitHub issues.
- **Court for disputes** (Terms §"Law and disputes"). Governing law is Japanese law.
- **Retention periods** (Privacy §"How long we keep it"): currently proposals from spec §16.5 and decision D-08.
- **Account deletion UI**: deletion is by request until `DELETE /me` and its screen are built (P0-deferred).
- **Production access controls** (Privacy §"How we protect it"): named team members, training and access records.
- **Contracts**: ai& (confirm no storage, no training and request logs off), Supabase and Vercel (data processing terms, Tokyo regions), and employers (see OQ-43).

## Needs a lawyer

| ID | Question |
|---|---|
| OQ-40 | Employment Security Act (職業安定法) classification of meritPass (job placement, recruitment information provision, or employer-side software), and whether a license or notification (including the 特定募集情報等提供事業 notification) is required |
| OQ-41 | Whether reusable candidate profiles (a P1 feature) would change that classification |
| OQ-42 | Whether showing an application's status to the candidate could be read as meritPass communicating selection outcomes |
| OQ-43 | APPI role allocation: is meritPass the employer's entrusted processor (委託先) or an independent business operator? This changes consent and notice requirements and the employer contract |
| OQ-44 | Whether using Supabase and Vercel (US companies, Tokyo regions) is a provision to a third party in a foreign country, and the information and consent APPI then requires |
| OQ-45 | AI Promotion Act and AI Guidelines for Business: anything specific to HR uses |
| OQ-46 | Review of the Terms of Use, Privacy Policy and assessment disclosure texts in English and Japanese (the drafts above) |
| OQ-47 | Accessibility and consumer-protection wording in marketing |
| New | **AI-assisted scoring is currently required to apply.** Is consent to it freely given, or must a non-AI route exist? The Privacy Policy states the current behavior plainly |
| New | Liability clause under the Consumer Contract Act (students are consumers), and whether the Terms should name a court |
| New | Minimum age (the drafts say 18, or younger with a parent's or guardian's consent) |
| New | Which language version should prevail once the Japanese text is reviewed |

**Not applicable today:** the Act on Specified Commercial Transactions disclosure (特定商取引法に基づく表記) applies to paid sales; meritPass has no billing (the commercial model is a separate founder workstream, spec §28.4).

## Positioning

meritPass is recruitment accessibility and assessment software that an employer uses inside its own hiring process. It is not a job board, a recruitment agency or an applicant tracking system.

**meritPass is designed so that employers make all hiring decisions. Its regulatory classification in Japan is under review.**

No statement in this repository, the product, pitch materials or demo narration may say or imply that meritPass is exempt from licensing or notification, is "not regulated", or is compliant because employers make the decisions.

## Employment Security Act (職業安定法)

The Ministry of Health, Labour and Welfare (MHLW) distinguishes job placement (職業紹介, which requires a license or a notification) from recruitment information provision (募集情報等提供). Providers that collect information about jobseekers may be *specified* providers (特定募集情報等提供事業) with notification and reporting duties. Services that select candidates for the employer can be treated as job placement in substance.

Design choices that **reduce identified risk factors**. They do not establish that meritPass falls outside the Act or that no license or notification is required.
- AI never selects, ranks, rejects or messages candidates about outcomes.
- Employers make every status decision, and only after a recorded human review.
- There is no public candidate database, search or scouting. Candidates apply only to the opportunity whose link they opened.
- Only the personal information needed for the application is collected.

## Personal information (APPI)

- **Purpose and notice at collection:** explained on each form and in the Privacy Policy.
- **Special care-required information (要配慮個人情報):** not collected. The fair-recruitment detector also flags job requirements that touch birthplace, family, age, gender or nationality.
- **Provision to the employer:** each application records separate, explicit consents: terms, privacy, sharing with this employer, and AI-assisted scoring.
- **Cross-border transfer:** Supabase and Vercel are non-Japanese companies even when using Tokyo regions. ai& states that stored data stays in Japan. Adaption (US) receives synthetic data only (OQ-43/44).
- **Browser and cookies:** only the language cookie and the sign-in cookies; no analytics, advertising or third-party tags; fonts are bundled; the CSP allows connections only to meritPass and its database service.
- **Retention and deletion:** spec §26.8 and decision D-08.

## Fair recruitment (公正な採用選考)

- Requirements are flagged *for review* and explained. They are never removed or called "unnecessary" by the product; the employer decides, and each decision is recorded with an optional or required note.
- Rule-based notes on fair-recruitment topics are fixed text (not AI) and cite MHLW guidance.
- Japanese can still be an essential requirement when the duties show the need. The demo includes such a case: customer phone support in Japanese.
- The Terms of Use bind employers to fair, lawful recruitment and to considering reasonable accommodation (Act on Employment Promotion of Persons with Disabilities); the app lets employers give 25% or 50% extra time.

## Responsible AI

| Principle | How it shows up |
|---|---|
| Human decision-making | Decisions unlock only after per-competency review, individual resolution of every flagged score and an attestation. There is no bulk confirmation. |
| Transparency | Every AI artifact shows its source (live ai& and model, simulated, recorded, or template). The AI notice explains each use. Students see their results, with their own words as evidence. |
| Evidence over verdicts | There is no overall score and no ranking. Levels per competency carry confidence and limitations. |
| Language fairness | Grammar and spelling are not scored unless a criterion explicitly assesses a required language. Answers in another language are flagged for the employer, never zeroed automatically. |
| Measured, not claimed | The benchmark is reported as measured, including null results (`docs/benchmark.md`). The fairness equivalence suite (spec §25.6) is pending and will be reported the same way. |
| Recourse | Students can request a second human look at their results. |

Japan's AI Promotion Act (Act No. 53 of 2025) and the AI Basic Plan set principles rather than detailed obligations. meritPass uses the AI Guidelines for Business as a design reference and tracks related guidance (OQ-45).

## Licenses, trademarks and content

- **This project:** no open-source license has been chosen. All rights are reserved by the meritPass team; the code is visible on GitHub but may not be reused without permission.
- **Dependencies:** [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) lists each production dependency with its license text. Most are MIT, Apache-2.0, ISC or BSD. Two need care:
  - `@img/sharp-libvips-*` (LGPL-3.0-or-later) is used server-side by Next.js image optimization, installed unmodified from npm, and never shipped to browsers.
  - `caniuse-lite` (CC-BY-4.0) requires attribution, which is given in the notices file.
- **Fonts:** DM Sans, Zen Kaku Gothic New and Be Vietnam Pro are under the SIL Open Font License 1.1, bundled at build time. Icons are Lucide (ISC).
- **Brand:** the meritPass name, mark and lockup were made for the project by the team's designer.
- **Trademarks:** ai&, Adaption, Supabase, Vercel, Next.js, Google and Gemma are trademarks of their owners. Naming them describes what meritPass uses and implies no endorsement.
- **Demo content:** all organizations, people, job descriptions and answers in the demo are fictional; any resemblance is coincidental.
