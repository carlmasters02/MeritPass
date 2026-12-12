import type { AssessmentDraftOutput } from '@meritpass/contracts';

// T-H.01: editable template assessment for the demo role (§23.10), labeled "Template" in the UI. Items are mapped
// onto the employer's approved competencies by key, then by type; uncovered essential competencies get a generic,
// rubric-scored work-sample item so coverage (ASM-R1) always holds. All content is synthetic.

export const TEMPLATE_ID = 'template:security_ops_intern:v1';

type Item = AssessmentDraftOutput['sections'][number]['items'][number] & { points?: number };
type Section = Omit<AssessmentDraftOutput['sections'][number], 'items'> & { items: Item[] };

const L = (en: string, ja: string) => ({ en, ja });
const levels = (d0: [string, string], d1: [string, string], d2: [string, string], d3: [string, string]) =>
  [d0, d1, d2, d3].map(([en, ja], score) => ({ score, descriptor: L(en, ja) }));

const EMAIL = `From: IT Helpdesk <it-support@asanoha-secure-login.example.com>
To: all-staff@asanoha.example.jp
Subject: URGENT: Your mailbox will be suspended in 2 hours

Dear user,
We detected unusual activity on your account. To avoid suspension, confirm your password within 2 hours using the secure portal: hxxp://asanoha-secure-login.example.com/verify
Thank you,
IT Helpdesk`;

const LOG = `2026-12-01 02:14:03 auth sshd: Failed password for admin from 203.0.113.45 port 51122
2026-12-01 02:14:05 auth sshd: Failed password for admin from 203.0.113.45 port 51124
2026-12-01 02:14:06 auth sshd: Failed password for root from 203.0.113.45 port 51130
2026-12-01 02:14:08 auth sshd: Failed password for backup from 203.0.113.45 port 51133
2026-12-01 02:14:09 auth sshd: Failed password for test from 203.0.113.45 port 51140
2026-12-01 02:15:41 auth sshd: Accepted password for backup from 203.0.113.45 port 51188
2026-12-01 02:16:02 auth sudo: backup : COMMAND=/usr/bin/cat /etc/shadow`;

const RUNBOOK_JA = `【手順書 IR-03：不審なログインへの初動対応】
1. 同一の送信元IPから5分以内に5回以上のログイン失敗がある場合、「要確認」とする。
2. 失敗の後にログイン成功がある場合は、直ちにオンコール担当者へ連絡する。夜間（22時〜7時）は電話で連絡すること。
3. 対象アカウントは自分で無効化しない。無効化はオンコール担当者が判断する。
4. チケットには、送信元IP、対象アカウント、発生時刻、確認した内容を記録する。`;

const RUNBOOK_EN_NOTE = `(Employer translation note — candidates see the Japanese original.) Runbook IR-03, first response to suspicious logins: 1) 5+ failed logins from one source IP within 5 minutes = "needs checking". 2) If a success follows failures, contact the on-call analyst immediately; at night (22:00–07:00) by phone. 3) Do not disable the account yourself; the on-call analyst decides. 4) Record source IP, account, time and what you checked in the ticket.`;

const textRubric = (key: string, en: string, ja: string, lv: Parameters<typeof levels>) =>
  ({ key, description: L(en, ja), levels: levels(...lv) });

export const SECURITY_OPS_TEMPLATE: { estimatedMinutes: number; sections: Section[] } & Omit<AssessmentDraftOutput, 'sections' | 'estimatedMinutes'> = {
  estimatedMinutes: 35,
  instructions: L(
    'This assessment contains short work tasks based on the role. Answer in English or Japanese unless an item says otherwise. Your progress is saved automatically. There is no camera or screen monitoring.',
    'この評価には、職務に基づく短い業務課題が含まれます。指定がない限り、英語または日本語で回答してください。回答は自動保存されます。カメラや画面の監視はありません。',
  ),
  permittedResources: L(
    'You may use notes, a dictionary or a translation tool. Do not ask another person to answer for you.',
    'メモ、辞書、翻訳ツールを使用できます。他の人に回答を依頼しないでください。',
  ),
  languageAccommodations: L(
    'Items in sections 1–3 can be answered in English or Japanese; grammar and spelling are not scored. Section 4 checks reading of Japanese workplace instructions, as approved by the employer.',
    'セクション1〜3の設問は英語または日本語で回答できます。文法やつづりは採点対象外です。セクション4では、採用担当者が承認した日本語の業務指示の読解を確認します。',
  ),
  sections: [
    {
      tempId: 's1', title: L('Reported email', '報告されたメール'), stimulusKind: 'email', stimulus: L(EMAIL, EMAIL),
      items: [
        {
          tempId: 'i1', competencyKey: 'phishing_recognition', type: 'single_choice', points: 2, estimatedMinutes: 2,
          prompt: L('What is the strongest indicator that this email is phishing?', 'このメールがフィッシングであることを示す最も強い兆候はどれですか？'),
          options: [
            { id: 'a', text: L('The sender domain is not the company domain, and the link asks for a password', '送信元ドメインが自社ドメインではなく、リンク先でパスワードを求めている') },
            { id: 'b', text: L('The email is addressed to all staff', '全社員宛てに送られている') },
            { id: 'c', text: L('The email was sent from the IT Helpdesk', 'ITヘルプデスクから送られている') },
            { id: 'd', text: L('The email mentions unusual activity', '不審なアクティビティに言及している') },
          ],
          correctOptionIds: ['a'],
          keyExplanation: L('Lookalike sender domain plus a credential request is the strongest combined signal.', '類似ドメインからの送信と認証情報の要求の組み合わせが最も強い兆候です。'),
          responseLanguagePolicy: 'any', maxChars: null, rubric: null,
        },
        {
          tempId: 'i2', competencyKey: 'phishing_recognition', type: 'multi_choice', points: 3, estimatedMinutes: 3,
          prompt: L('A staff member reported this email. Which first actions follow good practice? Select all that apply.', '社員がこのメールを報告しました。適切な初動対応をすべて選んでください。'),
          options: [
            { id: 'a', text: L('Check whether other staff received the same email', '他の社員にも同じメールが届いていないか確認する') },
            { id: 'b', text: L('Open the link in your own browser to see the page', '自分のブラウザでリンクを開いて内容を確認する') },
            { id: 'c', text: L('Ask the reporter whether they clicked the link or entered a password', '報告者にリンクをクリックしたかやパスワードを入力したかを確認する') },
            { id: 'd', text: L('Reply to the sender to ask if the email is genuine', '送信者に返信して本物か確認する') },
          ],
          correctOptionIds: ['a', 'c'],
          keyExplanation: L('Scope the campaign and check for credential exposure; never interact with the sender or link.', '影響範囲の確認と認証情報の漏えい有無の確認を行い、送信者やリンクには触れません。'),
          responseLanguagePolicy: 'any', maxChars: null, rubric: null,
        },
      ],
    },
    {
      tempId: 's2', title: L('Authentication log', '認証ログ'), stimulusKind: 'log', stimulus: L(LOG, LOG),
      items: [
        {
          tempId: 'i3', competencyKey: 'log_analysis', type: 'single_choice', points: 2, estimatedMinutes: 2,
          prompt: L('Which pattern best describes this log?', 'このログを最もよく表しているパターンはどれですか？'),
          options: [
            { id: 'a', text: L('A user forgot their password', 'ユーザーがパスワードを忘れた') },
            { id: 'b', text: L('Password guessing across several accounts, followed by a successful login and privileged command', '複数アカウントへのパスワード推測の後、ログインに成功し特権コマンドが実行された') },
            { id: 'c', text: L('A scheduled backup job', '定期バックアップ処理') },
            { id: 'd', text: L('A network outage', 'ネットワーク障害') },
          ],
          correctOptionIds: ['b'],
          keyExplanation: L('Failures against many accounts from one IP, then success on "backup" and reading /etc/shadow.', '同一IPから複数アカウントへの失敗の後、「backup」でのログイン成功と/etc/shadowの読み取りが続いています。'),
          responseLanguagePolicy: 'any', maxChars: null, rubric: null,
        },
        {
          tempId: 'i4', competencyKey: 'log_analysis', type: 'short_text', points: 3, estimatedMinutes: 5, maxChars: 600,
          prompt: L('What would you check next, and why? (2–4 sentences)', '次に何を確認しますか？その理由も書いてください。（2〜4文）'),
          options: null, correctOptionIds: null, keyExplanation: null, responseLanguagePolicy: 'any',
          rubric: [
            textRubric('next_step_relevance', 'Proposes checks that follow from the log evidence', 'ログの証拠に基づいた確認内容を提案している', [
              ['No relevant check', '関連する確認がない'], ['A generic check not tied to the log', 'ログと結びつかない一般的な確認'],
              ['One relevant check tied to the evidence (e.g. activity of the "backup" account)', '証拠に基づく関連した確認が1つある（例：「backup」アカウントの活動）'],
              ['Two or more relevant checks tied to the evidence (e.g. session activity after 02:15, other hosts contacted from 203.0.113.45)', '証拠に基づく関連した確認が2つ以上ある（例：02:15以降のセッション活動、203.0.113.45からの他ホストへのアクセス）'],
            ]),
            textRubric('reasoning', 'Explains why the checks matter', '確認が必要な理由を説明している', [
              ['No reason given', '理由がない'], ['Reason is unclear', '理由が不明確'],
              ['Reason links to risk', '理由がリスクと結びついている'], ['Reason links to specific risk and urgency (privileged access after compromise)', '具体的なリスクと緊急性（侵害後の特権アクセス）と結びついている'],
            ]),
          ],
        },
      ],
    },
    {
      tempId: 's3', title: L('Escalation', 'エスカレーション'), stimulusKind: 'none', stimulus: null,
      items: [
        {
          tempId: 'i5', competencyKey: 'incident_escalation', type: 'long_text', points: 4, estimatedMinutes: 8, maxChars: 1500,
          prompt: L('Write the message you would send to the on-call analyst about the log in section 2.', 'セクション2のログについて、オンコール担当者に送るメッセージを書いてください。'),
          options: null, correctOptionIds: null, keyExplanation: null, responseLanguagePolicy: 'any',
          rubric: [
            textRubric('facts_complete', 'Includes the key facts (source IP, accounts, times, what happened)', '主要な事実（送信元IP、アカウント、時刻、発生事象）を含んでいる', [
              ['No usable facts', '使える事実がない'], ['Some facts, key ones missing', '一部の事実のみで重要な情報が欠けている'],
              ['Most key facts', '主要な事実の大半を含む'], ['All key facts, accurately', '主要な事実をすべて正確に含む'],
            ]),
            textRubric('requested_action', 'States clearly what the analyst should do or decide', '担当者に何をしてほしいか・判断してほしいかを明確に述べている', [
              ['No request', '依頼がない'], ['Vague request', '依頼があいまい'], ['Clear request', '依頼が明確'],
              ['Clear request with a sensible proposed next step', '明確な依頼と妥当な次の対応の提案がある'],
            ]),
            textRubric('urgency', 'Conveys appropriate urgency', '適切な緊急度を伝えている', [
              ['Urgency missing or wrong', '緊急度がない、または不適切'], ['Urgency implied', '緊急度が暗示されている'],
              ['Urgency stated', '緊急度が明記されている'], ['Urgency stated and justified by the evidence', '緊急度が証拠に基づいて明記されている'],
            ]),
          ],
        },
      ],
    },
    {
      tempId: 's4', title: L('Japanese runbook excerpt', '日本語の手順書（抜粋）'), stimulusKind: 'document', stimulus: L(RUNBOOK_EN_NOTE, RUNBOOK_JA),
      items: [
        {
          tempId: 'i6', competencyKey: 'workplace_japanese_reading', type: 'single_choice', points: 2, estimatedMinutes: 2,
          prompt: L('(Translation note) According to the runbook, what should you do if a successful login follows the failures at 02:15?', '手順書によると、02:15に失敗の後でログイン成功があった場合、どうすべきですか？'),
          options: [
            { id: 'a', text: L('Disable the account yourself', '自分でアカウントを無効化する') },
            { id: 'b', text: L('Phone the on-call analyst immediately', '直ちにオンコール担当者へ電話で連絡する') },
            { id: 'c', text: L('Send an email the next morning', '翌朝メールで連絡する') },
            { id: 'd', text: L('Mark it as "needs checking" and wait', '「要確認」として待機する') },
          ],
          correctOptionIds: ['b'], keyExplanation: L('Step 2: contact immediately; at night by phone.', '手順2：直ちに連絡、夜間は電話。'),
          responseLanguagePolicy: 'required:ja', maxChars: null, rubric: null,
        },
        {
          tempId: 'i7', competencyKey: 'workplace_japanese_reading', type: 'single_choice', points: 2, estimatedMinutes: 2,
          prompt: L('(Translation note) Who decides whether to disable the account?', 'アカウントを無効化するかどうかを判断するのは誰ですか？'),
          options: [
            { id: 'a', text: L('You (the intern)', 'あなた（インターン）') },
            { id: 'b', text: L('The account owner', 'アカウントの利用者') },
            { id: 'c', text: L('The on-call analyst', 'オンコール担当者') },
            { id: 'd', text: L('Nobody; it is automatic', '誰も判断しない（自動）') },
          ],
          correctOptionIds: ['c'], keyExplanation: L('Step 3.', '手順3。'),
          responseLanguagePolicy: 'required:ja', maxChars: null, rubric: null,
        },
        {
          tempId: 'i8', competencyKey: 'workplace_japanese_reading', type: 'short_text', points: 3, estimatedMinutes: 6, maxChars: 600,
          prompt: L('(Translation note) In Japanese, write the ticket note for this incident as the runbook requires.', '手順書の指示に従って、このインシデントのチケット記録を日本語で書いてください。'),
          options: null, correctOptionIds: null, keyExplanation: null, responseLanguagePolicy: 'required:ja',
          rubric: [
            textRubric('required_fields', 'Records the four fields the runbook asks for (source IP, account, time, what was checked); keigo and grammar are not scored', '手順書が求める4項目（送信元IP、アカウント、時刻、確認内容）を記録している（敬語や文法は採点しない）', [
              ['None of the fields', 'いずれの項目もない'], ['One or two fields', '1〜2項目'], ['Three fields', '3項目'], ['All four fields', '4項目すべて'],
            ]),
          ],
        },
      ],
    },
  ],
};

const TEMPLATE_TYPES: Record<string, string> = {
  phishing_recognition: 'technical', log_analysis: 'technical', incident_escalation: 'judgment',
  security_communication: 'communication', workplace_japanese_reading: 'language', security_tooling_familiarity: 'domain',
};

export interface CompetencyRef {
  key: string; type: string; is_essential: boolean; required_language: string | null; name: { en?: string; ja?: string };
}

/** Builds the template draft for the approved competencies (deterministic; labeled "Template"). */
export function buildTemplateDraft(competencies: CompetencyRef[]) {
  const byKey = new Map(competencies.map((c) => [c.key, c]));
  const resolve = (key: string, policy: string) => {
    if (byKey.has(key)) return byKey.get(key)!;
    const type = TEMPLATE_TYPES[key];
    const sameType = competencies.find((c) => c.type === type && (policy === 'any' || c.required_language === policy.split(':')[1]));
    return sameType ?? null;
  };
  const sections: Section[] = [];
  const used = new Set<string>();
  for (const sec of SECURITY_OPS_TEMPLATE.sections) {
    const items: Item[] = [];
    for (const it of sec.items) {
      const c = resolve(it.competencyKey, it.responseLanguagePolicy);
      if (!c) continue;
      used.add(c.key);
      items.push({ ...it, competencyKey: c.key });
    }
    if (items.length) sections.push({ ...sec, items });
  }
  const uncovered = competencies.filter((c) => c.is_essential && !used.has(c.key));
  if (uncovered.length) {
    sections.push({
      tempId: `s${sections.length + 1}`, title: L('Additional work tasks', '追加の業務課題'), stimulusKind: 'none', stimulus: null,
      items: uncovered.slice(0, 6).map((c, i) => {
        const name = { en: c.name.en ?? c.name.ja ?? c.key, ja: c.name.ja ?? c.name.en ?? c.key };
        const policy = c.required_language && (c.type === 'language' || c.type === 'communication') ? (`required:${c.required_language}` as 'required:ja' | 'required:en') : ('any' as const);
        return {
          tempId: `i${20 + i}`, competencyKey: c.key, type: 'long_text' as const, points: 3, estimatedMinutes: 6, maxChars: 1500,
          prompt: L(
            `Describe a concrete situation from your studies, projects or work where you used "${name.en}". What did you do, and what was the result?`,
            `「${name.ja}」を使った具体的な場面（授業、プロジェクト、仕事など）を説明してください。何をして、どのような結果になりましたか？`,
          ),
          options: null, correctOptionIds: null, keyExplanation: null, responseLanguagePolicy: policy,
          rubric: [
            textRubric('specific_evidence', `Gives specific, relevant evidence of ${name.en}`, `${name.ja}について具体的で関連性のある根拠を示している`, [
              ['No relevant evidence', '関連する根拠がない'], ['General statements only', '一般的な記述のみ'],
              ['One specific relevant example', '具体的で関連する例が1つある'], ['Specific example with actions and outcome', '行動と結果を含む具体例がある'],
            ]),
            textRubric('own_contribution', 'Makes clear what the candidate did personally and why', '本人が何をなぜ行ったかが明確である', [
              ['Not stated', '記載がない'], ['Unclear whose actions they were', '誰の行動か不明確'],
              ['Own actions stated', '本人の行動が記載されている'], ['Own actions and reasoning stated clearly', '本人の行動と理由が明確に記載されている'],
            ]),
          ],
        };
      }),
    });
  }
  return {
    estimatedMinutes: SECURITY_OPS_TEMPLATE.estimatedMinutes,
    instructions: SECURITY_OPS_TEMPLATE.instructions,
    permittedResources: SECURITY_OPS_TEMPLATE.permittedResources,
    languageAccommodations: SECURITY_OPS_TEMPLATE.languageAccommodations,
    sections,
  };
}
