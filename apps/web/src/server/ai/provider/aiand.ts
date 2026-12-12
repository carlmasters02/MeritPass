import 'server-only';
import OpenAI from 'openai';
import { classifyProviderError, type AiProvider, type StructuredRequest, type StructuredResult } from './types';

/** ai& adapter: OpenAI SDK with baseURL (§20.3). Retries are handled by run-operation, not the SDK. */
export function createAiandProvider(apiKey: string, baseURL: string): AiProvider {
  const client = new OpenAI({ apiKey, baseURL, maxRetries: 0 });
  return {
    name: 'aiand',
    async completeStructured(req: StructuredRequest): Promise<StructuredResult> {
      const t0 = performance.now();
      try {
        const { data, response } = await client.chat.completions
          .create(
            {
              model: req.model,
              temperature: req.temperature,
              seed: req.seed,
              max_completion_tokens: req.maxOutputTokens,
              messages: [
                { role: 'system', content: req.system },
                { role: 'user', content: req.user },
              ],
              response_format: { type: 'json_schema', json_schema: { name: req.schemaName, strict: true, schema: req.jsonSchema } },
            },
            { timeout: req.timeoutMs, signal: req.signal, headers: { 'X-Aiand-Metrics': 'true' } },
          )
          .withResponse();
        const choice = data.choices[0];
        // Only message.content is used; reasoning fields are never stored (§20.2).
        return {
          rawText: choice?.message?.content ?? '',
          finishReason: choice?.finish_reason ?? null,
          usage: data.usage ? { inputTokens: data.usage.prompt_tokens, outputTokens: data.usage.completion_tokens } : null,
          model: response.headers.get('x-model') ?? data.model ?? req.model,
          providerRequestId: response.headers.get('x-request-id'),
          providerCost: response.headers.get('x-cost'),
          providerCostCurrency: response.headers.get('x-cost-currency'),
          latencyMs: Math.round(performance.now() - t0),
        };
      } catch (err) {
        if (err instanceof OpenAI.APIError) {
          const e = err as InstanceType<typeof OpenAI.APIError> & { headers?: Headers };
          const h = e.headers;
          const code = (e.code as string | null | undefined) ?? (e.error as { code?: string } | undefined)?.code ?? null;
          throw classifyProviderError(e.status ?? null, code, h?.get?.('x-ratelimit-policy') ?? null, h?.get?.('retry-after') ?? null);
        }
        throw classifyProviderError(null, err instanceof Error ? err.name : null, null, null);
      }
    },
  };
}
