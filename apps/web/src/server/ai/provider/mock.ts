import 'server-only';
import type { AiProvider, StructuredRequest, StructuredResult } from './types';

/**
 * Mock provider (§19.3): returns fixture outputs registered per operation kind. Operations run with it are stored
 * with provider='mock', is_mock=true and shown as "Simulated AI output (mock provider)". Never presented as live.
 */
type Fixture = (req: StructuredRequest) => unknown;
const registry = new Map<string, Fixture>();

export function registerMockFixture(kind: string, fixture: Fixture) {
  registry.set(kind, fixture);
}

export function createMockProvider(): AiProvider {
  return {
    name: 'mock',
    async completeStructured(req: StructuredRequest): Promise<StructuredResult> {
      const fixture = registry.get(req.operationKind);
      if (!fixture) throw new Error(`no mock fixture registered for ${req.operationKind}`);
      const out = fixture(req);
      return {
        rawText: typeof out === 'string' ? out : JSON.stringify(out),
        finishReason: 'stop',
        usage: { inputTokens: Math.ceil((req.system.length + req.user.length) / 4), outputTokens: 0 },
        model: `mock:${req.model}`,
        providerRequestId: null,
        providerCost: '0',
        providerCostCurrency: 'usd',
        latencyMs: 5,
      };
    },
  };
}
