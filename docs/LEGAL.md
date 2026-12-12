# Legal, privacy and responsible-AI notes

> The MeritPass team are not lawyers, and nothing here is legal advice. This page summarizes spec §27, the design choices made to reduce risk, and the questions a qualified professional in Japan must answer before commercial deployment.

## Positioning

MeritPass is recruitment accessibility and assessment software that an employer uses inside its own hiring process. It is not a job board, a recruitment agency or an applicant tracking system.

**MeritPass is designed so that employers make all hiring decisions. Its regulatory classification in Japan is under review.**

No statement in this repository, the product, pitch materials or demo narration may say or imply that MeritPass is exempt from licensing or notification, is "not regulated", or is compliant because employers make the decisions.

## Employment Security Act (職業安定法)

The Ministry of Health, Labour and Welfare (MHLW) distinguishes job placement (職業紹介, which requires a license or a notification) from recruitment information provision (募集情報等提供). Providers that collect information about jobseekers may be *specified* providers (特定募集情報等提供事業) with notification and reporting duties. Services that select candidates for the employer can be treated as job placement in substance.

Design choices that **reduce identified risk factors**. They do not establish that MeritPass falls outside the Act or that no license or notification is required.
- AI never selects, ranks, rejects or messages candidates about outcomes.
- Employers make every status decision, and only after a recorded human review.
- There is no public candidate database, search or scouting. Candidates apply only to the opportunity whose link they opened.
- Only the personal information needed for the application is collected.

**Open questions (spec OQ-40..42):**
- Does employer-side SaaS fall under 募集情報等提供, and does the 特定 notification apply?
- Does hosting the application form and candidate profiles change that analysis?
- How do processor (委託先) contract terms affect it?

## Personal information (APPI)

- **Purpose and notice at collection:** explained on each form; the privacy policy draft is pending counsel.
- **Special care-required information (要配慮個人情報):** not collected. The fair-recruitment detector also flags job requirements that touch birthplace, family, age, gender or nationality.
- **Provision to the employer:** each application records separate, explicit consents: terms, privacy, sharing with this employer, and AI-assisted scoring.
- **Cross-border transfer:** Supabase and Vercel are non-Japanese companies even when using Tokyo regions. ai& states that stored data stays in Japan. Adaption (US) receives synthetic data only. Whether cloud hosting counts as "provision" depends on contract handling (OQ-43/44).
- **Retention and deletion:** spec §26.8 and decision D-08. The deletion request endpoint (`DELETE /me`) and its UI are P0-deferred; an admin script handles requests during the pilot.

## Fair recruitment (公正な採用選考)

- Requirements are flagged *for review* and explained. They are never removed or called "unnecessary" by the product; the employer decides, and each decision is recorded with an optional or required note.
- Rule-based notes on fair-recruitment topics are fixed text (not AI) and cite MHLW guidance.
- Japanese can still be an essential requirement when the duties show the need. The demo includes such a case: customer phone support in Japanese.

## Responsible AI

| Principle | How it shows up |
|---|---|
| Human decision-making | Decisions unlock only after per-competency review, individual resolution of every flagged score and an attestation. There is no bulk confirmation. |
| Transparency | Every AI artifact shows its source (live ai& and model, simulated, recorded, or template). Students see their results, with their own words as evidence. |
| Evidence over verdicts | There is no overall score and no ranking. Levels per competency carry confidence and limitations. |
| Language fairness | Grammar and spelling are not scored unless a criterion explicitly assesses a required language. Answers in another language are flagged for the employer, never zeroed automatically. |
| Measured, not claimed | The benchmark is reported as measured, including null results (`docs/benchmark.md`). The fairness equivalence suite (spec §25.6) is pending and will be reported the same way. |
| Recourse | Students can request a second human look at their results. |

Japan's AI Promotion Act (Act No. 53 of 2025) and the AI Basic Plan set principles rather than detailed obligations. MeritPass tracks the related guidance (OQ-45).

## Licenses and third parties

All runtime dependencies are MIT, Apache-2.0, ISC or MPL-2.0 licensed (checked in T-0.04). Fonts are under the SIL Open Font License. The demo organizations, people and documents are fictional.

The project license has not been chosen yet. Until a license file is added, all rights are reserved by the founders.
