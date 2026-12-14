<!-- Generated from apps/web/src/content/legal by `pnpm legal:export`. Edit the source, not this file. -->

# Privacy Policy

Version 2026-12.1, updated 14 December 2026

> **Draft for the prototype.** meritPass is a prototype built for NextGen Hackacase 2026 and is not yet offered to the public. The demo uses fictional people and companies only. These documents are drafts written by the team; a qualified professional in Japan will review them before launch.

What personal information meritPass collects, why, who receives it and your rights.

## About this policy

This policy explains how meritPass is designed to handle personal information under Japan's Act on the Protection of Personal Information (APPI). Until launch, meritPass uses fictional data only.

## Who is responsible

The meritPass team operates meritPass. Before meritPass is offered to the public, the operator's name, address and representative, and a contact point for privacy requests, will be published here.

An employer that uses meritPass is also responsible for the applications it receives. How responsibility is divided between meritPass and each employer, for example whether meritPass handles data on the employer's behalf, will be set in contracts reviewed by a professional before launch.

## What we collect

| Information | Why | Shared with the employer you apply to |
|---|---|---|
| Email address, and a display name if you add one | Your account and sign-in; the employer can contact you once it invites you to an interview or asks for more information | Only at that stage |
| Legal name, name parts, preferred name and the forms of your name you approve | Your identity on the application | Yes |
| Education, experience and skills | Context for your application | Yes |
| Languages and your own level, with an optional certificate | Context; never required | Yes |
| Motivation text (optional) | Your application | Yes |
| Assessment answers | Evaluating your application | Yes |
| Interface language | Showing meritPass in your language | No |
| Employers: email address, organization name and company profile | The employer account and workspace | Candidates see the organization name and profile |
| Consent records: what you agreed to, the version and the time | Proof of consent | No |
| Your honesty pledge before an assessment: the version and the time | Record that you agreed to the assessment rules | No |
| Sign-in cookies, and a one-way hash of your IP address | Security and preventing abuse | No |

## What we do not collect

We do not ask for your date of birth or age, gender, photo, nationality, status of residence or visa, residence card or passport, address, phone number, family, religion, health, birthplace or registered domicile, political views or union membership. We do not collect special care-required personal information (要配慮個人情報). This follows the Ministry of Health, Labour and Welfare's fair-recruitment guidance.

Assessments never use your camera or microphone, and nothing on your screen is tracked: no tab-switch, copy-and-paste or keystroke tracking.

## How we use it

- To run your account and keep it secure.
- To let you apply to the opportunity you chose and send your application to that employer.
- To suggest scores for your written answers with AI, which a person then reviews (see [How we use AI](ai.en.md)).
- To show you your results after human review and to handle review requests.
- To prevent abuse, fix problems and meet legal obligations.

We do not sell your information or use it for advertising. We do not build profiles across employers, and employers you did not apply to never see your information.

## Who receives your information

**The employer you apply to.** With the consent you give when you submit, your application goes to that employer only. Your email address is shared only when the employer invites you to an interview or asks for more information.

**Service providers that run meritPass for us:**

| Provider | What it does | Where |
|---|---|---|
| Supabase (company based in the United States) | Database and sign-in | Tokyo region (planned) |
| Vercel (company based in the United States) | Hosting the app | Tokyo region for server functions (planned) |
| ai& | AI analysis, drafting and scoring suggestions | Japan |

Adaption, a dataset service, receives only made-up data for testing our evaluation data. It never receives your information.

**When the law requires it**, for example a lawful request from a court or the police, or to protect someone's life, body or property when consent is hard to obtain.

## Companies outside Japan

Supabase and Vercel are based outside Japan, even when their Tokyo data centres are used. Before launch we will confirm, with professional advice, whether this counts as providing personal information to a third party in a foreign country under APPI. If it does, we will tell you the country, its system for protecting personal information and the safeguards in place, and ask for your consent where it is needed.

## Cookies and your browser

| Cookie | Purpose | How long |
|---|---|---|
| NEXT_LOCALE | Remembers your language | Until you close your browser |
| sb-…-auth-token (set when you sign in) | Keeps you signed in | Until you sign out or the session expires |

meritPass uses no advertising or analytics cookies and no third-party trackers. Fonts are bundled with the app, so your browser does not contact font services. Your browser connects only to meritPass and the database service that runs it; no tags or scripts send information about you to other companies.

## How we protect it

- **Technical:** every database table enforces row-level security, every request is checked for permission, answer keys are never sent to candidates, connections use HTTPS in production, secrets stay out of the code, logs leave out personal content, and sign-in and other actions are rate-limited.
- **Records:** important actions, such as status changes and human reviews, are written to an append-only audit log.
- **Organizational and people:** before launch, access to production data will be limited to named team members, who will be trained and whose access will be recorded.
- **Data outside Japan:** before launch we will document the data protection systems of any country where personal information is stored.

Our [security policy](https://github.com/carlmasters02/MeritPass/security/policy) explains how to report a vulnerability.

## How long we keep it

| Information | How long (proposed) |
|---|---|
| Account and profile | Until you delete your account, then up to 30 days |
| Applications, answers and evaluations | 1 year after the application's final status |
| AI output for scoring | 90 days, then removed (the reviewed results remain) |
| Records of AI operations, without their content | 13 months |
| Consent records | For the life of the account plus 3 years |
| Rate-limit records (hashed IP address) | Up to 24 hours |

These periods are proposals and will be confirmed with legal advice before launch. The demo environment is reset regularly.

## Your rights

Under APPI you can ask us to disclose the personal information we hold about you and the records of its provision to third parties, to correct or add to it, to stop using it or delete it, and to stop providing it to third parties.

You can correct your profile and name yourself at any time. If you change something after applying, the employer sees that it changed, and the original version stays with that application.

A self-service way to delete your account is not built yet. Until it is, deletion is done on request: your profile, name records and draft applications are deleted within 30 days, and submitted applications are anonymized as "Deleted user".

We will answer requests without undue delay once we have confirmed who you are, through the contact point published in "Who is responsible".

## Consent and withdrawing it

When you submit an application, you give four separate consents: the Terms of Use, this policy, sharing your application with that employer, and AI-assisted scoring of your written answers. Each is recorded with its version and time.

In this prototype, AI-assisted scoring is part of every application. If you do not want AI to suggest scores for your answers, do not submit, and ask the employer for another way to apply.

You can withdraw consent at any time; withdrawal applies from then on. Information an employer has already received is then also handled by that employer.

## Young people

meritPass is for students and graduates looking for work. If you are under 18, ask a parent or guardian before you use it.

## Changes to this policy

We will announce changes in the app before they take effect. If we want to use your information for a new purpose, we will ask for your consent first.
