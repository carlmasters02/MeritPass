import { describe, expect, it } from 'vitest';
import { env } from '@/server/env';
import { responseEvaluationModule, responseEvaluationSecondModule, type ResponseEvaluationInput } from '@/server/ai/prompts/response-evaluation';
import { combinePasses } from '@/server/services/evaluation/scoring';

const input = (variant: 'A' | 'B'): ResponseEvaluationInput => ({
  variant, itemPrompt: 'Explain the log.', stimulus: null, responseLanguagePolicy: 'any',
  criteria: [{ key: 'c1', description: { en: 'Explains' }, levels: [0, 1, 2, 3].map((score) => ({ score, descriptor: { en: `L${score}` } })) },
    { key: 'c2', description: { en: 'Acts' }, levels: [0, 1, 2, 3].map((score) => ({ score, descriptor: { en: `L${score}` } })) }],
  response: 'The IP 203.0.113.45 is brute-forcing SSH; block it and check for a successful login.',
});

describe('two independent raters (§23.6)', () => {
  it('pass B runs on its own model setting, which falls back to pass A\'s model when unset', () => {
    expect(responseEvaluationModule.modelEnv).toBe('AI_MODEL_EVALUATION');
    expect(responseEvaluationSecondModule.modelEnv).toBe('AI_MODEL_EVALUATION_SECOND');
    expect(env().AI_MODEL_EVALUATION_SECOND).toBe(env().AI_MODEL_EVALUATION);
  });

  it('the passes get different instructions and rubric order, and neither prompt contains the other pass\'s result', () => {
    const a = responseEvaluationModule.build(input('A'), []);
    const b = responseEvaluationSecondModule.build(input('B'), []);
    expect(a.system).not.toBe(b.system);
    expect(a.user.indexOf('criterion key: c1')).toBeLessThan(a.user.indexOf('criterion key: c2'));
    expect(b.user.indexOf('criterion key: c2')).toBeLessThan(b.user.indexOf('criterion key: c1'));
    for (const p of [a.user, b.user]) expect(p).not.toMatch(/pass A|first rater|other rater|previous score/i);
  });

  it('code, not AI, reconciles the two scores: average within one level, otherwise the lower score and a flag', () => {
    expect(combinePasses(3, 2)).toEqual({ score: 2.5, disagree: false });
    expect(combinePasses(3, 1)).toEqual({ score: 1, disagree: true });
  });
});
