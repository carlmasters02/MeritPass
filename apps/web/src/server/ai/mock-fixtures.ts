import 'server-only';
import { toKatakana } from 'wanakana';
import { asciiFold } from '@meritpass/identity-kit';
import { registerMockFixture } from './provider/mock';
import type { StructuredRequest } from './provider/types';
import { buildTemplateDraft, type CompetencyRef } from '@/server/services/assessment-template';

// Mock provider fixtures (§19.3). Outputs are derived deterministically from the request so they pass the same
// validators as live output. Every operation run with them is stored with provider='mock' and labeled
// "Simulated AI output" in the UI — never presented as live.

function untrusted(req: StructuredRequest, label: string): string {
  const m = req.user.match(new RegExp(`<(untrusted_${label}_[0-9a-f]+)>\\n([\\s\\S]*?)\\n</\\1>`));
  return m?.[2] ?? '';
}

const L = (en: string, ja: string) => ({ en, ja });
const DUTY = /monitor|triage|review|escalat|write|attend|handle|respond|support|analy[sz]e|investigat|maintain|担当|対応|監視|作成|確認/i;
const REQ = /require|must|knowledge|familiar|experience|ability|able to|skill|degree|JLPT|TOEIC|BJT|native|preferred|plus|必須|経験|歓迎|能力|以上/i;
const PREFERRED = /preferred|nice to have|a plus|bonus|歓迎|尚可/i;
const GATE = /JLPT|日本語能力試験|BJT|TOEIC|native(?:-level)? japanese|ネイティブ/i;

registerMockFixture('job_analysis', (req) => {
  const jd = untrusted(req, 'job_description');
  const sentences = jd.split(/(?<=[.。!?！？])\s*|\n+/).map((s) => s.trim()).filter((s) => s.length >= 6 && s.length <= 400);
  const dutySents = sentences.filter((s) => DUTY.test(s) && !GATE.test(s)).slice(0, 5);
  const duties = (dutySents.length ? dutySents : sentences.slice(0, 2)).map((s, i) => ({
    id: `d${i + 1}`, text: L(s.slice(0, 280), `業務：${s.slice(0, 120)}`), sourceQuote: s,
    communicationContext: /write|note|report|escalat|メモ|報告/i.test(s) ? 'internal_written' : 'none',
  }));
  let reqSents = sentences.filter((s) => REQ.test(s) && !dutySents.includes(s)).slice(0, 10);
  if (!reqSents.length) reqSents = sentences.slice(-2);
  const dIds = duties.map((d) => d.id);
  const requirements = reqSents.map((s, i) => {
    const gate = GATE.test(s);
    return {
      id: `r${i + 1}`, originalText: s,
      category: gate ? 'language' : /degree|university|大学/i.test(s) ? 'education' : /experience|経験/i.test(s) ? 'experience' : 'technical_skill',
      classification: gate ? 'unclear' : PREFERRED.test(s) ? 'preferred' : 'essential',
      flags: gate ? ['language_certificate_gate', 'needs_clarification'] : [],
      reviewSuggested: gate, supportingDutyIds: gate ? dIds.slice(0, 2) : dIds.slice(0, 1),
      rationale: gate
        ? L('The listed duties involve reading internal instructions and writing short notes. A certificate level is one way to indicate this; the ability itself can also be assessed directly. Please confirm whether the certificate is needed for other duties.',
            '記載の業務には、社内の指示を読み、短い記録を書くことが含まれます。資格レベルはその目安の一つですが、能力自体を直接評価することもできます。他の業務で資格が必要かどうかをご確認ください。')
        : L('This requirement relates to the listed duties.', 'この要件は記載された業務に関連しています。'),
      suggestedAssessmentMethod: gate ? L('Assess reading of a short Japanese workplace text and writing a brief note.', '短い日本語の業務文書の読解と簡潔な記録の作成で評価する。') : null,
      clarificationQuestion: gate ? L('Are there duties where certified proficiency is required?', '資格として証明された能力が必要な業務はありますか？') : null,
      confidence: gate ? 'medium' : 'high',
    };
  });
  const gateReq = requirements.find((r) => r.flags.length)?.id;
  const firstReq = requirements[0]!.id;
  const security = /security_ops/.test(req.user);
  const base = security
    ? [
        ['phishing_recognition', 'technical', 'Recognizing phishing', 'フィッシングの見極め', 4],
        ['log_analysis', 'technical', 'Log analysis', 'ログ分析', 4],
        ['incident_escalation', 'judgment', 'Incident escalation', 'インシデントのエスカレーション', 3],
        ['security_communication', 'communication', 'Clear security communication', '分かりやすいセキュリティ報告', 3],
      ]
    : [
        ['core_technical_skill', 'technical', 'Core technical skill', '中核となる技術力', 4],
        ['problem_solving', 'judgment', 'Problem solving', '問題解決', 3],
        ['written_communication', 'communication', 'Written communication', '文章によるコミュニケーション', 3],
      ];
  const competencies: Record<string, unknown>[] = base.map(([key, type, en, ja, w]) => ({
    key, type, name: L(en as string, ja as string),
    description: L(`Ability to apply ${(en as string).toLowerCase()} in the duties of this role.`, `この職務で${ja}を活用する能力。`),
    indicators: [L('Applies it correctly in a realistic task', '現実的な課題で正しく活用できる')],
    suggestedEssential: true, suggestedWeight: w, requiredLanguage: null,
    derivedFromRequirementIds: [firstReq], supportingDutyIds: [dIds[0]],
  }));
  if (gateReq) {
    competencies.push({
      key: 'workplace_japanese_reading', type: 'language', name: L('Reading workplace instructions in Japanese', '日本語の業務指示の読解'),
      description: L('Understands short written workplace instructions in Japanese.', '日本語で書かれた短い業務指示を理解できる。'),
      indicators: [L('Identifies the required action in a Japanese runbook', '日本語の手順書から必要な対応を読み取れる')],
      suggestedEssential: true, suggestedWeight: 2, requiredLanguage: 'ja', derivedFromRequirementIds: [gateReq], supportingDutyIds: [dIds[0]],
    });
  }
  return {
    summary: L(`Analysis of the "${(req.user.match(/Job title: (.*)/)?.[1] ?? 'role').slice(0, 100)}" description: ${duties.length} duties, ${requirements.length} requirements.`,
               `求人票の分析：業務${duties.length}件、要件${requirements.length}件。`),
    duties, requirements, competencies,
  };
});

registerMockFixture('assessment_generation', (req) => {
  const comps = JSON.parse(untrusted(req, 'approved_competencies') || '[]') as { key: string; type: string; isEssential: boolean; requiredLanguage: string | null; name: { en?: string; ja?: string } }[];
  const refs: CompetencyRef[] = comps.map((c) => ({ key: c.key, type: c.type, is_essential: c.isEssential, required_language: c.requiredLanguage, name: c.name }));
  const draft = buildTemplateDraft(refs);
  return { ...draft, sections: draft.sections.map((s) => ({ ...s, items: s.items.map(({ points: _p, ...it }) => it) })) };
});

registerMockFixture('response_evaluation', (req) => {
  const response = untrusted(req, 'candidate_response');
  const keys = [...req.user.matchAll(/criterion key: ([a-z0-9_]+)/g)].map((m) => m[1]!);
  const len = response.trim().length;
  const level = len >= 160 ? 3 : len >= 60 ? 2 : len >= 12 ? 1 : 0;
  const quote = response.trim().split(/(?<=[.。!?！？\n])/)[0]?.trim().slice(0, 120) ?? '';
  return {
    criteria: keys.map((key) => ({
      key, level, evidenceQuotes: level > 0 && quote.length >= 3 ? [quote] : [],
      rationale: L(`Simulated score based on response length (${len} characters).`, `回答の長さ（${len}文字）に基づく模擬採点です。`),
      insufficientEvidence: level === 0,
    })),
    observedResponseLanguage: /[぀-ヿ一-鿿]/.test(response) ? 'ja' : 'en',
    possibleInstructionToScorer: false,
  };
});

// Interview follow-up questions: one per answer, anchored on the answer's first sentence (verbatim).
registerMockFixture('interview_guide', (req) => {
  const answers = [...req.user.matchAll(/Answer (\d+) — competency: ([^\n]*)\n[\s\S]*?<(untrusted_answer_[0-9a-f]+)>\n([\s\S]*?)\n<\/\3>/g)];
  return {
    questions: answers.slice(0, 8).map((m) => {
      const quote = (m[4]!.trim().split(/(?<=[.。!?！？\n])/)[0] ?? '').trim().slice(0, 120) || m[4]!.trim().slice(0, 120);
      return {
        itemIndex: Number(m[1]), quote,
        question: L(`You wrote: "${quote.slice(0, 80)}". Can you walk me through how you would do that in practice?`, `「${quote.slice(0, 80)}」と書かれていました。実際にはどのように進めるか、順を追って説明していただけますか。`),
        lookFor: L(`Explains the reasoning in their own words, consistent with the written answer (${m[2]}).`, `記述した回答と一貫した内容を、自分の言葉で説明できているか（${m[2]}）。`),
      };
    }),
  };
});

registerMockFixture('katakana_suggestion', (req) => {
  const tokens = JSON.parse(untrusted(req, 'name_tokens') || '[]') as string[];
  const kana = tokens
    .map((t) => toKatakana(asciiFold(t).value.toLowerCase().replace(/[^a-z]/g, '')).replace(/[^゠-ヿー]/g, ''))
    .filter(Boolean)
    .join('・');
  return { suggestions: [{ katakana: kana || 'none', note: L('Simulated suggestion from romaji conversion.', 'ローマ字変換による模擬候補です。') }] };
});
