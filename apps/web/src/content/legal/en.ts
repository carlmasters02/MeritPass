import type { LegalSet } from './types';

// English source of the legal documents. Drafts: not reviewed by a lawyer (spec §27.7, OQ-46/47).
// Claims rule (§27.1): never state or imply exemption from licensing or notification, "not regulated", or compliance
// because employers decide. Tests in tests/unit/legal.test.ts enforce the banned phrases.

const REPO = 'https://github.com/carlmasters02/MeritPass';

export const en: LegalSet = {
  status: {
    title: 'Draft for the prototype',
    body: 'meritPass is a prototype built for NextGen Hackacase 2026 and is not yet offered to the public. The demo uses fictional people and companies only. These documents are drafts written by the team; a qualified professional in Japan will review them before launch.',
  },
  docs: {
    terms: {
      title: 'Terms of Use',
      summary: 'The rules for using meritPass, for students and for employers.',
      sections: [
        {
          id: 'about',
          title: 'What meritPass is',
          blocks: [
            'meritPass is recruitment accessibility and assessment software that an employer uses inside its own hiring process. It turns a job description into a short, practical assessment, flags requirements that may screen out capable candidates, and gives the employer reviewable evidence of what each candidate can do.',
            'meritPass is not a job board, a recruitment agency or an applicant tracking system. It does not introduce candidates to employers, search for candidates or rank them.',
            '**meritPass is designed so that employers make all hiring decisions. Its regulatory classification in Japan is under review.**',
            'meritPass does not promise that anyone will be interviewed, hired or offered a job.',
          ],
        },
        {
          id: 'accounts',
          title: 'Your account',
          blocks: [{ list: [
            'Give accurate information and keep your sign-in details to yourself. You are responsible for what happens under your account.',
            'One account per person. Employer accounts are for people acting for their organization; whoever creates an organization confirms they may act for it.',
            'You must be at least 18 years old, or have the consent of a parent or guardian.',
            'Tell us straight away if you think someone else has used your account.',
          ] }],
        },
        {
          id: 'students',
          title: 'If you are a student or candidate',
          blocks: [{ list: [
            'meritPass is free for students.',
            'You apply only to the opportunity whose link you opened, and your application goes only to that employer.',
            'Your legal name is kept exactly as you write it. Other forms of your name are used only if you approve them.',
            'Your answers must be your own work unless the assessment says otherwise. Do not share an assessment\'s questions or ask someone else to answer for you.',
            'Before an assessment starts, you confirm a short honesty pledge that follows the employer\'s rule on AI tools. Nothing on your screen is tracked; the employer may ask you to explain your answers in an interview.',
            'You see your results only after a person at the employer has reviewed them, and you can ask for a second human look.',
            'The employer decides the outcome of your application. Questions about the outcome, work permission or working conditions go to the employer.',
          ] }],
        },
        {
          id: 'employers',
          title: 'If you use meritPass for an employer',
          blocks: [
            'When you use meritPass to recruit, you agree to:',
            { list: [
              'Make every hiring decision yourself, with a person reviewing the evidence. Do not use meritPass output as the only reason to reject anyone.',
              'Recruit fairly and lawfully, following the Ministry of Health, Labour and Welfare\'s fair-recruitment guidance: judge candidates on their aptitude and ability for the job, and do not ask about unrelated matters such as birthplace, family, beliefs or religion.',
              'Use candidates\' information only for the recruitment they applied to, keep it confidential, and handle it as the Act on the Protection of Personal Information and the Employment Security Act require.',
              'Consider reasonable accommodation when a candidate with a disability asks for it, as the Act on Employment Promotion of Persons with Disabilities requires. meritPass lets you give extra time on timed assessments.',
              'Tell candidates whether AI tools are allowed in each assessment, and judge any doubt about how an answer was written by talking with the candidate, never by AI output alone.',
              'Review each requirement flag and AI suggestion before you rely on it. A flag explains a possible barrier; whether a requirement is needed is your decision.',
              'Meet your own legal obligations for recruiting, employment and work permission. meritPass does not check or advise on visas or status of residence.',
            ] },
            'Job descriptions and assessments you publish must be accurate and must not discriminate.',
          ],
        },
        {
          id: 'ai',
          title: 'AI features',
          blocks: [
            'meritPass uses AI to explain how requirements relate to a job\'s duties, to draft assessment tasks and to suggest rubric levels for written answers. AI suggestions can be wrong. They are labeled as AI output, and a person reviews them before they count.',
            'AI never makes or communicates hiring decisions, never ranks candidates and never gives an overall score. See [How we use AI](/legal/ai).',
          ],
        },
        {
          id: 'conduct',
          title: 'What you must not do',
          blocks: [{ list: [
            'Break the law or anyone\'s rights, including privacy and intellectual property.',
            'Discriminate against candidates, or use meritPass to collect information the job does not need.',
            'Put real personal data into the demo, or personal data you have no right to share.',
            `Try to reach accounts, data or systems that are not yours, test security without following our [security policy](${REPO}/security/policy), or overload the service.`,
            'Copy assessment content, scrape the service, or use it to build a data set.',
            'Try to make the AI produce harmful content or get around its checks.',
          ] }],
        },
        {
          id: 'content',
          title: 'Your content',
          blocks: [
            'You keep ownership of what you put into meritPass: job descriptions, answers, names and profile details. You allow us to store, process and display it only as needed to run the service for you and, for an application, to share it with the employer you applied to.',
            'We do not sell your content, use it for advertising or use candidates\' answers to train AI models.',
            'The meritPass software, design and brand belong to the meritPass team; all rights reserved. Names of other companies and services are trademarks of their owners.',
          ],
        },
        {
          id: 'services',
          title: 'Services we rely on',
          blocks: ['meritPass runs on other companies\' services for hosting, the database and AI. The [Privacy Policy](/legal/privacy) lists them and what they receive. An outage at one of them can affect meritPass.'],
        },
        {
          id: 'prototype',
          title: 'Prototype availability',
          blocks: ['meritPass is provided as a prototype. It may change or be unavailable, and demo data may be reset at any time. Do not use it as your only copy of anything.'],
        },
        {
          id: 'ending',
          title: 'Suspending or closing an account',
          blocks: [
            'We may suspend or close an account that breaks these terms or puts other people or the service at risk. Where we can, we will tell you why first.',
            'You can stop using meritPass at any time and ask us to delete your account. The [Privacy Policy](/legal/privacy) explains what happens to your data.',
          ],
        },
        {
          id: 'liability',
          title: 'Responsibility for loss',
          blocks: [
            'We work to keep meritPass accurate, secure and available, but we cannot promise it is free of errors or interruptions.',
            'To the extent the law allows, we are not responsible for hiring decisions employers make, or for loss caused by services outside our control. Nothing in these terms limits our responsibility for loss caused by our intent or gross negligence, or any right you have under Japan\'s Consumer Contract Act or other laws that a contract cannot exclude.',
          ],
        },
        {
          id: 'changes',
          title: 'Changes to these terms',
          blocks: [
            'If we change these terms, we will announce the change and the date it takes effect in the app beforehand, as Japan\'s Civil Code requires for standard terms. Each version has a date, and the consents you give in meritPass record the version you agreed to.',
          ],
        },
        {
          id: 'law',
          title: 'Law and disputes',
          blocks: ['These terms are governed by the laws of Japan. The court for disputes will be set with legal advice before launch.'],
        },
        {
          id: 'language',
          title: 'Languages',
          blocks: ['These terms are written in English and Japanese. The Japanese version is a translation that has not yet been reviewed; if the two differ, the English version applies until the Japanese text has been reviewed.'],
        },
        {
          id: 'contact',
          title: 'Contact',
          blocks: [`Before meritPass is offered to the public, the operator's name and address and a contact address will be published here. To report a security problem, follow our [security policy](${REPO}/security/policy).`],
        },
      ],
    },

    privacy: {
      title: 'Privacy Policy',
      summary: 'What personal information meritPass collects, why, who receives it and your rights.',
      sections: [
        {
          id: 'scope',
          title: 'About this policy',
          blocks: [
            'This policy explains how meritPass is designed to handle personal information under Japan\'s Act on the Protection of Personal Information (APPI). Until launch, meritPass uses fictional data only.',
          ],
        },
        {
          id: 'operator',
          title: 'Who is responsible',
          blocks: [
            'The meritPass team operates meritPass. Before meritPass is offered to the public, the operator\'s name, address and representative, and a contact point for privacy requests, will be published here.',
            'An employer that uses meritPass is also responsible for the applications it receives. How responsibility is divided between meritPass and each employer, for example whether meritPass handles data on the employer\'s behalf, will be set in contracts reviewed by a professional before launch.',
          ],
        },
        {
          id: 'collect',
          title: 'What we collect',
          blocks: [{ table: {
            head: ['Information', 'Why', 'Shared with the employer you apply to'],
            rows: [
              ['Email address, and a display name if you add one', 'Your account and sign-in; the employer can contact you once it invites you to an interview or asks for more information', 'Only at that stage'],
              ['Legal name, name parts, preferred name and the forms of your name you approve', 'Your identity on the application', 'Yes'],
              ['Education, experience and skills', 'Context for your application', 'Yes'],
              ['Languages and your own level, with an optional certificate', 'Context; never required', 'Yes'],
              ['Motivation text (optional)', 'Your application', 'Yes'],
              ['Assessment answers', 'Evaluating your application', 'Yes'],
              ['Interface language', 'Showing meritPass in your language', 'No'],
              ['Employers: email address, organization name and company profile', 'The employer account and workspace', 'Candidates see the organization name and profile'],
              ['Consent records: what you agreed to, the version and the time', 'Proof of consent', 'No'],
              ['Your honesty pledge before an assessment: the version and the time', 'Record that you agreed to the assessment rules', 'No'],
              ['Sign-in cookies, and a one-way hash of your IP address', 'Security and preventing abuse', 'No'],
            ],
          } }],
        },
        {
          id: 'not-collected',
          title: 'What we do not collect',
          blocks: [
            'We do not ask for your date of birth or age, gender, photo, nationality, status of residence or visa, residence card or passport, address, phone number, family, religion, health, birthplace or registered domicile, political views or union membership. We do not collect special care-required personal information (要配慮個人情報). This follows the Ministry of Health, Labour and Welfare\'s fair-recruitment guidance.',
            'Assessments never use your camera or microphone, and nothing on your screen is tracked: no tab-switch, copy-and-paste or keystroke tracking.',
          ],
        },
        {
          id: 'use',
          title: 'How we use it',
          blocks: [
            { list: [
              'To run your account and keep it secure.',
              'To let you apply to the opportunity you chose and send your application to that employer.',
              'To suggest scores for your written answers with AI, which a person then reviews (see [How we use AI](/legal/ai)).',
              'To show you your results after human review and to handle review requests.',
              'To prevent abuse, fix problems and meet legal obligations.',
            ] },
            'We do not sell your information or use it for advertising. We do not build profiles across employers, and employers you did not apply to never see your information.',
          ],
        },
        {
          id: 'sharing',
          title: 'Who receives your information',
          blocks: [
            '**The employer you apply to.** With the consent you give when you submit, your application goes to that employer only. Your email address is shared only when the employer invites you to an interview or asks for more information.',
            '**Service providers that run meritPass for us:**',
            { table: {
              head: ['Provider', 'What it does', 'Where'],
              rows: [
                ['Supabase (company based in the United States)', 'Database and sign-in', 'Tokyo region (planned)'],
                ['Vercel (company based in the United States)', 'Hosting the app', 'Tokyo region for server functions (planned)'],
                ['ai&', 'AI analysis, drafting and scoring suggestions', 'Japan'],
              ],
            } },
            'Adaption, a dataset service, receives only made-up data for testing our evaluation data. It never receives your information.',
            '**When the law requires it**, for example a lawful request from a court or the police, or to protect someone\'s life, body or property when consent is hard to obtain.',
          ],
        },
        {
          id: 'abroad',
          title: 'Companies outside Japan',
          blocks: [
            'Supabase and Vercel are based outside Japan, even when their Tokyo data centres are used. Before launch we will confirm, with professional advice, whether this counts as providing personal information to a third party in a foreign country under APPI. If it does, we will tell you the country, its system for protecting personal information and the safeguards in place, and ask for your consent where it is needed.',
          ],
        },
        {
          id: 'cookies',
          title: 'Cookies and your browser',
          blocks: [
            { table: {
              head: ['Cookie', 'Purpose', 'How long'],
              rows: [
                ['NEXT_LOCALE', 'Remembers your language', 'Until you close your browser'],
                ['sb-…-auth-token (set when you sign in)', 'Keeps you signed in', 'Until you sign out or the session expires'],
              ],
            } },
            'meritPass uses no advertising or analytics cookies and no third-party trackers. Fonts are bundled with the app, so your browser does not contact font services. Your browser connects only to meritPass and the database service that runs it; no tags or scripts send information about you to other companies.',
          ],
        },
        {
          id: 'security',
          title: 'How we protect it',
          blocks: [
            { list: [
              '**Technical:** every database table enforces row-level security, every request is checked for permission, answer keys are never sent to candidates, connections use HTTPS in production, secrets stay out of the code, logs leave out personal content, and sign-in and other actions are rate-limited.',
              '**Records:** important actions, such as status changes and human reviews, are written to an append-only audit log.',
              '**Organizational and people:** before launch, access to production data will be limited to named team members, who will be trained and whose access will be recorded.',
              '**Data outside Japan:** before launch we will document the data protection systems of any country where personal information is stored.',
            ] },
            `Our [security policy](${REPO}/security/policy) explains how to report a vulnerability.`,
          ],
        },
        {
          id: 'retention',
          title: 'How long we keep it',
          blocks: [
            { table: {
              head: ['Information', 'How long (proposed)'],
              rows: [
                ['Account and profile', 'Until you delete your account, then up to 30 days'],
                ['Applications, answers and evaluations', '1 year after the application\'s final status'],
                ['AI output for scoring', '90 days, then removed (the reviewed results remain)'],
                ['Records of AI operations, without their content', '13 months'],
                ['Consent records', 'For the life of the account plus 3 years'],
                ['Rate-limit records (hashed IP address)', 'Up to 24 hours'],
              ],
            } },
            'These periods are proposals and will be confirmed with legal advice before launch. The demo environment is reset regularly.',
          ],
        },
        {
          id: 'rights',
          title: 'Your rights',
          blocks: [
            'Under APPI you can ask us to disclose the personal information we hold about you and the records of its provision to third parties, to correct or add to it, to stop using it or delete it, and to stop providing it to third parties.',
            'You can correct your profile and name yourself at any time. If you change something after applying, the employer sees that it changed, and the original version stays with that application.',
            'A self-service way to delete your account is not built yet. Until it is, deletion is done on request: your profile, name records and draft applications are deleted within 30 days, and submitted applications are anonymized as "Deleted user".',
            'We will answer requests without undue delay once we have confirmed who you are, through the contact point published in "Who is responsible".',
          ],
        },
        {
          id: 'consent',
          title: 'Consent and withdrawing it',
          blocks: [
            'When you submit an application, you give four separate consents: the Terms of Use, this policy, sharing your application with that employer, and AI-assisted scoring of your written answers. Each is recorded with its version and time.',
            'In this prototype, AI-assisted scoring is part of every application. If you do not want AI to suggest scores for your answers, do not submit, and ask the employer for another way to apply.',
            'You can withdraw consent at any time; withdrawal applies from then on. Information an employer has already received is then also handled by that employer.',
          ],
        },
        {
          id: 'young',
          title: 'Young people',
          blocks: ['meritPass is for students and graduates looking for work. If you are under 18, ask a parent or guardian before you use it.'],
        },
        {
          id: 'changes',
          title: 'Changes to this policy',
          blocks: ['We will announce changes in the app before they take effect. If we want to use your information for a new purpose, we will ask for your consent first.'],
        },
      ],
    },

    accessibility: {
      title: 'Accessibility',
      summary: 'How meritPass is built to work for everyone, what we have tested and what is still missing.',
      sections: [
        {
          id: 'commitment',
          title: 'Why it matters here',
          blocks: ['meritPass exists to remove barriers in hiring, so the product itself must not add new ones. People apply with a keyboard, a screen reader, a phone, a zoomed screen, or in their own language.'],
        },
        {
          id: 'status',
          title: 'Standard and status',
          blocks: [
            'meritPass is designed to meet WCAG 2.2 Level AA; it has not yet been independently audited.',
            'We have not run a conformance test under JIS X 8341-3:2016 and make no conformance claim.',
          ],
        },
        {
          id: 'measures',
          title: 'What we have done',
          blocks: [{ list: [
            '**Keyboard:** everything works with a keyboard, with a visible focus outline and a "Skip to main content" link.',
            '**Screen readers:** labels on every form field, errors written out in text, and announcements when work is saved, while a timer runs and while AI is working.',
            '**Color and contrast:** text and controls meet AA contrast, and color is never the only way information is shown.',
            '**Motion:** animations are short and follow your reduced-motion setting.',
            '**Phones and zoom:** layouts work on narrow screens and when zoomed.',
            '**Language:** every page declares its language, and candidate answers keep their own writing direction. Students can use meritPass in 15 languages.',
            '**Names:** any script, single names and diacritics are accepted, and the legal name is never changed.',
            '**Signing in:** password managers and pasting work, and there are no puzzles to solve.',
            '**No proctoring:** assessments do not lock the screen, block copy and paste, or track tab switches, so screen readers, dictation and translation tools keep working.',
          ] }],
        },
        {
          id: 'testing',
          title: 'How we test',
          blocks: [
            'Automated checks with axe (WCAG 2.0 and 2.1, Level A and AA rules) run on every screen of both portals in our end-to-end tests, and the tests fail on any serious or critical issue. We have also checked every page at phone width (390 px).',
            'A full manual review with screen readers such as NVDA and VoiceOver has not been done yet.',
          ],
        },
        {
          id: 'limitations',
          title: 'Known limitations',
          blocks: [{ list: [
            'The 13 student languages other than English and Japanese are machine translations that native speakers have not reviewed yet.',
            'The Japanese interface has not had a native fluency review yet.',
            'Timed assessments: the time limit is part of the assessment. The employer can add 25% or 50% extra time for a candidate.',
            'Assessment tasks are written or edited by employers, sometimes from AI drafts, and can be less clear than the interface. Employers review them before publishing.',
            'Manual screen reader testing is still to be done.',
          ] }],
        },
        {
          id: 'adjustments',
          title: 'Asking for adjustments',
          blocks: ['If a disability or health condition makes an assessment hard to take as set, contact the employer before you start. Employers in Japan must consider reasonable accommodation in recruitment when asked, under the Act on Employment Promotion of Persons with Disabilities. In meritPass, the employer can give you extra time.'],
        },
        {
          id: 'feedback',
          title: 'Tell us about a barrier',
          blocks: [`If something in meritPass is hard to use, tell us what you tried and what happened. Until a contact address is published here, open an issue in our [GitHub repository](${REPO}/issues), and do not include personal information.`],
        },
      ],
    },

    ai: {
      title: 'How we use AI',
      summary: 'Where meritPass uses AI, what it never does and the checks around it.',
      sections: [
        {
          id: 'short',
          title: 'In short',
          blocks: [{ list: [
            'AI suggests; people decide. A person at the employer makes every hiring decision.',
            'There are no overall scores, no rankings and no automatic rejections.',
            'Every AI result is labeled with where it came from.',
            'Students see results only after a person has reviewed them, and can ask for a second human look.',
          ] }],
        },
        {
          id: 'where',
          title: 'Where AI is used',
          blocks: [
            { table: {
              head: ['Step', 'What the AI does', 'What a person does'],
              rows: [
                ['Checking requirements', 'Compares each job requirement with the duties and explains where it may screen out capable candidates', 'The employer keeps, changes or removes each requirement and records why'],
                ['Drafting the assessment', 'Drafts practical tasks and rubrics for the job', 'The employer reviews and edits everything before publishing'],
                ['Scoring suggestions', 'Suggests a level for each competency, quoting the candidate\'s own words as evidence', 'The employer reviews each competency, resolves every flag one by one and confirms the review'],
                ['Name suggestions', 'Suggests katakana forms of a name', 'The student approves or ignores them; the legal name never changes'],
                ['Interview questions', 'Suggests follow-up questions that quote the candidate\'s own answers, so the employer can check understanding in person', 'The employer decides what to ask; the candidate never sees the list'],
              ],
            } },
            'Some checks are fixed rules, not AI. JLPT score gates, "native speaker" wording and fair-recruitment topics are always flagged by code.',
          ],
        },
        {
          id: 'never',
          title: 'What AI never does',
          blocks: [{ list: [
            'Decide, reject or rank candidates, or give an overall score.',
            'Tell a candidate the outcome of an application.',
            'Change a legal name.',
            'Mark down grammar or spelling, unless a criterion explicitly assesses a language the job requires. Answers in another language are flagged for the employer, never scored zero automatically.',
            'Receive email addresses or phone numbers. They are removed before any text is sent.',
          ] }],
        },
        {
          id: 'provider',
          title: 'Who runs the AI and what it receives',
          blocks: [
            'AI requests go to ai&, an inference service in Japan that runs open-weight models. In the demo, written answers are scored by two different models, Google\'s Gemma 4 and DeepSeek V4, which never see each other\'s scores. According to ai&\'s documentation, it does not store prompts or responses by default, does not train on customer data, and keeps stored data in Japan. We keep its optional request logs switched off. This will be confirmed in a contract before launch.',
            'We send only the text a step needs: the job description, or the candidate\'s answers with contact details removed.',
            'Adaption, a dataset service, is used offline with made-up data only, to test our evaluation data. It never receives real personal information.',
            'We do not use candidates\' answers to train AI models.',
          ],
        },
        {
          id: 'labels',
          title: 'Labels you will see',
          blocks: [{ list: [
            '**Generated by ai&:** produced live, with the model named.',
            '**Simulated output (test provider):** produced by a built-in stand-in when live AI is off. It is never presented as live.',
            '**Recorded ai& output:** a saved earlier result.',
            '**Template:** fixed text written by the team.',
          ] }],
        },
        {
          id: 'fairness',
          title: 'Checking for bias',
          blocks: [
            'We are building a test that the same quality of answer gets the same result whatever the writer\'s language or level. It is not finished yet.',
            `We report benchmark results as measured, including results that show no improvement. See the [benchmark report](${REPO}/blob/main/docs/benchmark.md).`,
          ],
        },
        {
          id: 'limits',
          title: 'Limitations',
          blocks: [
            'AI can misread an answer, miss context or be overconfident. Each competency result shows its confidence and limitations, and low confidence or disagreement between AI passes is flagged for the employer.',
            'AI-drafted assessment tasks can be unclear, so employers review them before publishing.',
          ],
        },
        {
          id: 'recourse',
          title: 'If you disagree with a result',
          blocks: ['From your results page, you can ask for a second human look at your results. The employer sees the request and responds to it.'],
        },
        {
          id: 'guidance',
          title: 'Rules and guidance we follow',
          blocks: ['Japan\'s AI Promotion Act (Act No. 53 of 2025) and the national AI Basic Plan set principles rather than detailed obligations. We use the government\'s AI Guidelines for Business as a reference for human oversight, transparency and fairness. This describes our design; it is not a claim of compliance.'],
        },
      ],
    },
  },
};
