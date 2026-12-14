import { describe, expect, it } from 'vitest';
import { StartAttemptInput, UpdateVersionInput } from '@meritpass/contracts';
import { interviewGuideModule, type InterviewGuideInput } from '@/server/ai/prompts/interview-guide';

const input: InterviewGuideInput = { items: [
  { index: 0, prompt: 'What does the log show?', competency: 'log_analysis', answer: 'Repeated failed SSH logins from one IP suggest a brute-force attempt. システム障害ではありません。' },
] };
const q = (over: Partial<{ itemIndex: number; quote: string; en: string; ja: string }> = {}) => ({
  itemIndex: over.itemIndex ?? 0, quote: over.quote ?? 'suggest a brute-force attempt',
  question: { en: over.en ?? 'How would you confirm it is brute force rather than a misconfigured script?', ja: over.ja ?? '設定ミスのスクリプトではなく総当たり攻撃だと、どう確認しますか。' },
  lookFor: { en: 'Checks timing and usernames.', ja: '時間間隔とユーザー名を確認する。' },
});
const rules = (questions: ReturnType<typeof q>[]) => interviewGuideModule.ruleChecks!(input, { questions }).map((v) => v.rule);

describe('interview follow-up questions (D-20261214-2)', () => {
  it('accepts a work question anchored on a verbatim quote', () => {
    expect(rules([q()])).toEqual([]);
    expect(rules([q({ quote: 'システム障害ではありません' })])).toEqual([]); // 障害 = outage here, not disability
  });
  it('rejects quotes the candidate did not write and unknown answers', () => {
    expect(rules([q({ quote: 'the candidate clearly used AI' })])).toContain('IG-QUOTE');
    expect(rules([q({ itemIndex: 3 })])).toContain('IG-ITEM');
  });
  it('rejects personal topics and outcome recommendations', () => {
    expect(rules([q({ en: 'Where is your family from?' })])).toContain('IG-TOPIC');
    expect(rules([q({ ja: '年齢を教えてください。' })])).toContain('IG-TOPIC');
    expect(rules([q({ en: 'If they answer well, hire them.' })])).toContain('IG-NO-DECISION');
  });
  it('answers are fenced as untrusted data in the prompt', () => {
    const { user } = interviewGuideModule.build(input, []);
    expect(user).toMatch(/<untrusted_answer_[0-9a-f]+>/);
  });
  it('starting an assessment requires the pledge; the AI-tools rule has two values', () => {
    expect(StartAttemptInput.safeParse({}).success).toBe(false);
    expect(StartAttemptInput.safeParse({ pledge: false }).success).toBe(false);
    expect(StartAttemptInput.safeParse({ pledge: true }).success).toBe(true);
    expect(UpdateVersionInput.safeParse({ aiToolsPolicy: 'allowed' }).success).toBe(true);
    expect(UpdateVersionInput.safeParse({ aiToolsPolicy: 'sometimes' }).success).toBe(false);
  });
});
