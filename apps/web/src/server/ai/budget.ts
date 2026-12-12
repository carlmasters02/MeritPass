// §19.9: estimate cost from the price table (USD per 1M tokens), used for the pre-call budget check.
export type PriceTable = Record<string, { input: number; output: number }>;

export function estimateCostUsdMicros(prices: PriceTable, model: string, inputTokens: number, outputTokens: number): number {
  const p = prices[model];
  if (!p) return 0;
  return Math.round(inputTokens * p.input + outputTokens * p.output); // (tokens/1e6 × USD) × 1e6 micros
}

export function providerCostToMicros(cost: string | null, currency: string | null): number | null {
  if (!cost || (currency && currency.toLowerCase() !== 'usd')) return null;
  const v = Number(cost);
  return Number.isFinite(v) && v >= 0 ? Math.round(v * 1_000_000) : null;
}

/** Start of the current JST day as a UTC Date (budget windows reset at 00:00 JST). */
export function jstDayStart(now = new Date()): Date {
  const jst = new Date(now.getTime() + 9 * 3600_000);
  return new Date(Date.UTC(jst.getUTCFullYear(), jst.getUTCMonth(), jst.getUTCDate()) - 9 * 3600_000);
}
