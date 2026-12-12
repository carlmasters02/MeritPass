// Synthetic demo content (§35.2). All organizations, people and texts are fictional. No real personal data.
import { buildTemplateDraft } from '@/server/services/assessment-template';
import { POINTS } from '@/server/ai/prompts/assessment-generation';

export const SEED_VERSION = 'demo-2026-12-13.1';
const L = (en: string, ja: string) => ({ en, ja });

export const ASANOHA_JD = `Security Operations Intern — Asanoha Cyber Co., Ltd. (fictional)
You will monitor alerts in our SIEM, triage suspicious emails reported by staff, review authentication logs, and escalate incidents to the on-call analyst following our runbook. You will write short incident notes in our ticketing system and attend a weekly team meeting.
Requirements: Basic knowledge of networking and common attack techniques. Familiarity with Linux command line. JLPT N2 or above. Ability to work 3 days/week for 6 months. Résumés must be submitted in Japanese.
Preferred: Experience with Splunk or Elastic. CTF participation.`;

export const KITANOUMI_JD = `Customer Support Associate (Logistics) — Kitanoumi Logistics (fictional)
You will answer customer inquiries about delivery status by phone and email in Japanese, update shipment records in our tracking system, and escalate damaged-parcel claims to the claims team using the standard form. You will also summarize recurring issues in a weekly report for your team lead.
Requirements: Business-level Japanese for customer phone calls. Basic spreadsheet skills. Ability to follow written procedures accurately.
Preferred: Experience in customer service.`;

const span = (jd: string, t: string) => { const s = jd.indexOf(t); return s >= 0 ? { spanStart: s, spanEnd: s + t.length } : { spanStart: null, spanEnd: null }; };
const req = (jd: string, id: string, text: string, category: string, classification: string, flags: string[], rationale: [string, string],
  method: [string, string] | null = null, question: [string, string] | null = null, confidence = 'high') => ({
  id, originalText: text, ...span(jd, text), category, classification, flags, rationale: L(...rationale), confidence,
  suggestedAssessmentMethod: method ? L(...method) : null, clarificationQuestion: question ? L(...question) : null, origin: 'ai',
});
const comp = (key: string, type: string, en: string, ja: string, dEn: string, dJa: string, essential: boolean, weight: number,
  derived: string[], requiredLanguage: string | null = null) => ({
  key, type, name: L(en, ja), description: L(dEn, dJa), indicators: [L(`Applies ${en.toLowerCase()} in a realistic task`, `現実的な課題で${ja}を発揮できる`)],
  suggestedEssential: essential, suggestedWeight: weight, requiredLanguage, derivedFromRequirementIds: derived, supportingDutyIds: ['d1'],
});

export const ASANOHA_ANALYSIS = {
  summary: {
    summary: L('An internship in security operations: monitoring alerts, triaging reported emails, reviewing logs and escalating incidents with short written notes.',
               'セキュリティ運用のインターンシップです。アラート監視、報告メールの一次対応、ログ確認、短い記録を伴うインシデントのエスカレーションを担当します。'),
    duties: [
      { id: 'd1', text: L('Monitor SIEM alerts', 'SIEMアラートの監視'), sourceQuote: 'monitor alerts in our SIEM', communicationContext: 'none' },
      { id: 'd2', text: L('Triage suspicious emails reported by staff', '社員から報告された不審メールの一次対応'), sourceQuote: 'triage suspicious emails reported by staff', communicationContext: 'none' },
      { id: 'd3', text: L('Review authentication logs', '認証ログの確認'), sourceQuote: 'review authentication logs', communicationContext: 'none' },
      { id: 'd4', text: L('Escalate incidents following the runbook', '手順書に従ったインシデントのエスカレーション'), sourceQuote: 'escalate incidents to the on-call analyst following our runbook', communicationContext: 'internal_written' },
      { id: 'd5', text: L('Write short incident notes', '簡潔なインシデントメモの作成'), sourceQuote: 'write short incident notes in our ticketing system', communicationContext: 'internal_written' },
    ],
  },
  requirements: [
    req(ASANOHA_JD, 'r1', 'Basic knowledge of networking and common attack techniques.', 'technical_skill', 'essential', [],
      ['Needed to triage alerts and reported emails (d1, d2).', 'アラートや報告メールの一次対応（d1、d2）に必要です。']),
    req(ASANOHA_JD, 'r2', 'Familiarity with Linux command line.', 'technical_skill', 'essential', [],
      ['Authentication log review is typically done on Linux systems (d3).', '認証ログの確認は通常Linux環境で行います（d3）。']),
    req(ASANOHA_JD, 'r3', 'JLPT N2 or above.', 'language', 'unclear', ['language_certificate_gate', 'needs_clarification'],
      ['The listed duties involve internal written communication: following a runbook, writing short incident notes and taking part in a team meeting. These need the ability to read workplace instructions and report issues clearly. A certificate level is one way to indicate this; the ability itself can also be assessed directly. Please confirm whether N2 is needed for other duties not listed, such as customer contact or regulatory documents.',
       '記載の業務には、手順書に沿った対応、簡潔なインシデントメモの作成、週次ミーティングへの参加など、社内での書面コミュニケーションが含まれます。これらには業務上の指示を読み、問題を明確に報告する力が必要です。資格レベルはその目安の一つですが、能力自体を直接評価することもできます。記載のない業務（顧客対応や法令関連文書など）でN2が必要かどうかをご確認ください。'],
      ['Assess reading of a short Japanese runbook excerpt and writing a brief incident note.', '日本語の手順書の抜粋の読解と、簡潔なインシデントメモの作成で評価する。'],
      ['Are there duties (e.g., customer calls, legal documents) where certified Japanese proficiency is required?', '資格として証明された日本語能力が必要な業務（顧客対応の電話、法的文書など）はありますか？'], 'medium'),
    req(ASANOHA_JD, 'r4', 'Ability to work 3 days/week for 6 months.', 'work_condition', 'essential', [],
      ['A working-time condition of the internship.', 'インターンシップの勤務条件です。']),
    req(ASANOHA_JD, 'r5', 'Experience with Splunk or Elastic.', 'technical_skill', 'preferred', [],
      ['Helpful for SIEM monitoring (d1); listed as preferred.', 'SIEM監視（d1）に役立ちます。歓迎要件として記載されています。']),
    req(ASANOHA_JD, 'r6', 'CTF participation.', 'experience', 'preferred', [],
      ['Shows practice with attack techniques; listed as preferred.', '攻撃手法の実践経験を示します。歓迎要件として記載されています。']),
    req(ASANOHA_JD, 'r7', 'Résumés must be submitted in Japanese.', 'language', 'unclear', ['possible_proxy_requirement', 'needs_clarification'],
      ['The application document language is not one of the listed duties. Writing a résumé in Japanese tests document conventions rather than the abilities the role uses; the Japanese the job needs is already assessed through the runbook tasks. Please confirm whether a Japanese résumé is needed for another reason.',
       '応募書類の言語は記載された業務には含まれていません。日本語の履歴書作成は職務で使う能力よりも書式の慣習を問うものであり、業務に必要な日本語力は手順書の課題で評価されます。日本語の履歴書が他の理由で必要かどうかをご確認ください。'],
      ['Accept résumés in English or Japanese; assess workplace Japanese directly in the assessment.', '英語または日本語の履歴書を受け付け、業務上の日本語力は評価課題で直接確認する。'],
      ['Is a Japanese résumé needed for a reason other than the listed duties?', '記載された業務以外の理由で日本語の履歴書が必要ですか？'], 'medium'),
  ],
  competencies: [
    comp('phishing_recognition', 'technical', 'Recognizing phishing', 'フィッシングの見極め', 'Identifies indicators of phishing in reported emails.', '報告されたメールからフィッシングの兆候を見つけられる。', true, 4, ['r1']),
    comp('log_analysis', 'technical', 'Log analysis', 'ログ分析', 'Reads authentication logs and recognizes suspicious patterns.', '認証ログを読み、不審なパターンを認識できる。', true, 4, ['r1', 'r2']),
    comp('incident_escalation', 'judgment', 'Incident escalation', 'インシデントのエスカレーション', 'Decides when and how to escalate, with the facts the analyst needs.', 'いつ・どのようにエスカレーションするかを判断し、必要な事実を伝えられる。', true, 3, ['r1']),
    comp('security_communication', 'communication', 'Clear security communication', '分かりやすいセキュリティ報告', 'Writes short, clear notes about security events.', 'セキュリティ事象について簡潔で分かりやすい記録を書ける。', false, 3, ['r1']),
    comp('workplace_japanese_reading', 'language', 'Reading workplace instructions in Japanese', '日本語の業務指示の読解', 'Understands short written workplace instructions in Japanese.', '日本語で書かれた短い業務指示を理解できる。', true, 2, ['r3'], 'ja'),
    comp('security_tooling_familiarity', 'domain', 'Security tooling familiarity', 'セキュリティツールの知識', 'Familiar with SIEM tools and practice environments.', 'SIEMツールや演習環境に親しんでいる。', false, 2, ['r5', 'r6']),
  ],
};

export const KITANOUMI_ANALYSIS = {
  summary: {
    summary: L('A customer support role handling Japanese phone and email inquiries, shipment records, claims escalation and weekly issue reports.',
               '日本語での電話・メール対応、出荷記録の更新、損害申請のエスカレーション、週次報告を担当するカスタマーサポート職です。'),
    duties: [
      { id: 'd1', text: L('Answer customer inquiries by phone and email in Japanese', '日本語での電話・メールによる顧客対応'), sourceQuote: 'answer customer inquiries about delivery status by phone and email in Japanese', communicationContext: 'external_spoken' },
      { id: 'd2', text: L('Update shipment records', '出荷記録の更新'), sourceQuote: 'update shipment records in our tracking system', communicationContext: 'none' },
      { id: 'd3', text: L('Escalate damaged-parcel claims using the standard form', '定型フォームによる破損申請のエスカレーション'), sourceQuote: 'escalate damaged-parcel claims to the claims team using the standard form', communicationContext: 'internal_written' },
    ],
  },
  requirements: [
    req(KITANOUMI_JD, 'r1', 'Business-level Japanese for customer phone calls.', 'language', 'essential', [],
      ['Customers call in Japanese (d1), so spoken business Japanese is part of the job itself. This requirement is supported by the duties.',
       '顧客からの電話は日本語で行われるため（d1）、ビジネスレベルの日本語会話力は業務そのものに必要です。この要件は業務内容に裏付けられています。']),
    req(KITANOUMI_JD, 'r2', 'Basic spreadsheet skills.', 'technical_skill', 'essential', [], ['Used for records and weekly reports (d2).', '記録と週次報告に使用します（d2）。']),
    req(KITANOUMI_JD, 'r3', 'Ability to follow written procedures accurately.', 'communication', 'essential', [], ['Claims use a standard form (d3).', '申請は定型フォームで行います（d3）。']),
    req(KITANOUMI_JD, 'r4', 'Experience in customer service.', 'experience', 'preferred', [], ['Helpful; listed as preferred.', '役立つ経験で、歓迎要件として記載されています。']),
  ],
  competencies: [
    comp('customer_phone_japanese', 'language', 'Customer phone support in Japanese', '日本語での電話対応', 'Handles delivery inquiries politely and clearly in spoken Japanese.', '配送に関する問い合わせに日本語で丁寧かつ明確に対応できる。', true, 4, ['r1'], 'ja'),
    comp('shipment_records', 'technical', 'Shipment record keeping', '出荷記録の管理', 'Keeps tracking records accurate.', '追跡記録を正確に管理できる。', true, 3, ['r2']),
    comp('procedure_following', 'judgment', 'Following procedures', '手順の遵守', 'Applies the claims procedure correctly.', '申請手順を正しく適用できる。', true, 3, ['r3']),
  ],
};

/** Template assessment (T-H.01) for the pre-built opportunity, with points (labeled "Template" in the UI). */
export function asanohaAssessment() {
  const draft = buildTemplateDraft(ASANOHA_ANALYSIS.competencies.map((c) => ({
    key: c.key, type: c.type, is_essential: c.suggestedEssential, required_language: c.requiredLanguage, name: c.name,
  })));
  return { ...draft, sections: draft.sections.map((s) => ({ ...s, items: s.items.map((i) => ({ ...i, points: i.points ?? POINTS[i.type] ?? 3 })) })) };
}

// Responses keyed by (section ord, item ord) in the template (option ids are the template's, before display shuffle).
export const APPLICANTS = [
  {
    student: 'anh', motivation: 'I study information security at a Japanese vocational school and practise on CTF platforms. I want to work in a SOC.',
    identity: { legalName: 'Trần Minh Anh', legalNameKey: 'trần minh anh', preferredName: 'Anh', nameParts: [{ text: 'Trần', role: 'family' }, { text: 'Minh', role: 'given' }, { text: 'Anh', role: 'given' }] },
    representations: [{ kind: 'ascii_folded', value: 'Tran Minh Anh', source: 'deterministic' }, { kind: 'katakana', value: 'チャン・ミン・アイン', source: 'user_entered' }],
    profile: { headline: 'Information security student', skills: ['Linux', 'Wireshark', 'Python'] },
    responses: [
      { s: 1, i: 1, selected: ['a'] }, { s: 1, i: 2, selected: ['a', 'c'] }, { s: 2, i: 1, selected: ['b'] },
      { s: 2, i: 2, text: 'I would check what the backup account did after 02:15, because the sudo command read /etc/shadow, so password hashes may be exposed. I would also check whether 203.0.113.45 connected to other hosts.' },
      { s: 3, i: 1, text: 'Hi, possible compromise on the SSH server. From 02:14 to 02:15, 203.0.113.45 tried admin, root, backup and test, then logged in as backup at 02:15:41 and ran sudo cat /etc/shadow at 02:16. I have not changed anything. Please decide whether to disable the backup account and block the IP. This is urgent because the account has sudo rights.' },
      { s: 4, i: 1, selected: ['b'] }, { s: 4, i: 2, selected: ['c'] },
      { s: 4, i: 3, text: '送信元IP：203.0.113.45。アカウント：backup。時間は2時15分。失敗が5回あってから、ログインできました。shadowファイルを見ました。オンコールの人に電話しました。' },
    ],
  },
  {
    student: 'kalinda', motivation: 'I completed a networking course and enjoy finding patterns in logs.',
    identity: { legalName: 'Kalinda', legalNameKey: 'kalinda', preferredName: null, isMononym: true, nameParts: [{ text: 'Kalinda', role: null }] },
    representations: [{ kind: 'katakana', value: 'カリンダ', source: 'user_entered' }],
    profile: { headline: 'Networking graduate', skills: ['Networking', 'Linux'] },
    responses: [
      { s: 1, i: 1, selected: ['a'] }, { s: 1, i: 2, selected: ['a', 'b'] }, { s: 2, i: 1, selected: ['b'] },
      { s: 2, i: 2, text: 'Check the backup account and the IP address.' },
      { s: 3, i: 1, text: 'There were failed logins and then a successful login for backup. Please check.' },
      { s: 4, i: 1, selected: ['b'] }, { s: 4, i: 2, selected: ['a'] },
      { s: 4, i: 3, text: 'IP 203.0.113.45 backup 02:15' },
    ],
  },
  {
    student: 'maria', motivation: 'I worked as an IT helpdesk assistant and handled phishing reports from staff.',
    identity: { legalName: 'María José García-Núñez', legalNameKey: 'maría josé garcía-núñez', preferredName: 'María José', nameParts: [{ text: 'María', role: 'given' }, { text: 'José', role: 'given' }, { text: 'García-Núñez', role: 'family' }] },
    representations: [{ kind: 'ascii_folded', value: 'Maria Jose Garcia-Nunez', source: 'deterministic' }],
    profile: { headline: 'IT helpdesk assistant', skills: ['Helpdesk', 'Microsoft 365'] },
    responses: [
      { s: 1, i: 1, selected: ['a'] }, { s: 1, i: 2, selected: ['a', 'c'] }, { s: 2, i: 1, selected: ['c'] },
      { s: 2, i: 2, text: 'I would look at more logs to understand what happened.' },
      { s: 3, i: 1, text: 'To the on-call analyst: I am escalating a suspicious login. Source IP 203.0.113.45 failed to log in to several accounts and then logged in as backup at 02:15:41. The account then read /etc/shadow with sudo. Requested action: please review and decide on containment now; I have not disabled anything, as the runbook says.' },
      { s: 4, i: 1, selected: ['b'] }, { s: 4, i: 2, selected: ['c'] },
      { s: 4, i: 3, text: '送信元IPは203.0.113.45です。対象アカウントはbackupです。発生時刻は02:15です。確認内容：5回の失敗の後にログイン成功があり、/etc/shadowが読まれました。' },
    ],
  },
];
