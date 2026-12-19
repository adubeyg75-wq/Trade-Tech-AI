/**
 * Toy plain-language → rule-block "parser" for the strategy builder demo.
 * Keyword matching only, runs in the browser, no AI. Illustrative rules, not recommendations.
 */
export type BlockKind = 'trend' | 'trigger' | 'size' | 'exit' | 'guard';
export interface RuleBlock {
  id: string;
  kind: BlockKind;
  title: string;
  detail: string;
  code: string;
  enabled: boolean;
}

export const PRESETS = [
  'Buy dips in an uptrend, risk 1% per trade',
  'Buy breakouts above the 20-day high, risk 0.5% per trade, stop at 3%',
  'Mean reversion when RSI is oversold, take profit at 4%',
  'Follow the trend with a 50-day moving average, max 2 positions',
] as const;

export function parseStrategy(text: string): RuleBlock[] {
  const t = text.toLowerCase();
  const blocks: RuleBlock[] = [];
  const add = (b: Omit<RuleBlock, 'id' | 'enabled'>) => blocks.push({ ...b, id: `${b.kind}-${blocks.length}-${b.code}`, enabled: true });

  const maMatch = t.match(/(\d{1,3})[- ]?(?:day|period|bar)?\s*(?:moving average|ma|sma|ema)/);
  const maLen = maMatch ? Number(maMatch[1]) : 50;
  if (/uptrend|trend|moving average|\bma\b|sma|ema/.test(t)) {
    add({ kind: 'trend', title: 'Trend filter', detail: `Price above its ${maLen}-period moving average`, code: `close > SMA(${maLen})` });
  }
  if (/dip|pullback|oversold|rsi|mean reversion|revert/.test(t)) {
    const rsiN = t.match(/rsi[^\d]{0,12}(\d{1,2})/);
    const lvl = rsiN ? Number(rsiN[1]) : 30;
    add({ kind: 'trigger', title: 'Entry trigger', detail: `RSI(14) drops below ${lvl}`, code: `RSI(14) < ${lvl}` });
  }
  const bo = t.match(/(\d{1,3})[- ]?(?:day|bar|period)\s*high/);
  if (/breakout|break out|high/.test(t)) {
    const n = bo ? Number(bo[1]) : 20;
    add({ kind: 'trigger', title: 'Entry trigger', detail: `Close breaks above the ${n}-period high`, code: `close > HIGHEST(${n})` });
  }
  const risk = t.match(/risk\s*(\d+(?:\.\d+)?)\s*%/);
  add({
    kind: 'size',
    title: 'Position sizing',
    detail: `Risk ${risk ? risk[1] : '1'}% of equity per trade`,
    code: `size = equity × ${risk ? risk[1] : '1'}% ÷ stop`,
  });
  const stop = t.match(/stop[^\d]{0,10}(\d+(?:\.\d+)?)\s*%/);
  add({ kind: 'exit', title: 'Stop loss', detail: `Exit if price falls ${stop ? stop[1] : '2'}% from entry`, code: `stop = entry × (1 − ${stop ? stop[1] : '2'}%)` });
  const tp = t.match(/(?:take profit|target)[^\d]{0,10}(\d+(?:\.\d+)?)\s*%/);
  if (tp) add({ kind: 'exit', title: 'Take profit', detail: `Exit at +${tp[1]}% from entry`, code: `target = entry × (1 + ${tp[1]}%)` });
  const maxPos = t.match(/max(?:imum)?\s*(\d+)\s*positions?/);
  add({
    kind: 'guard',
    title: 'Guardrail',
    detail: maxPos ? `No more than ${maxPos[1]} open positions` : 'Pause if the daily loss limit is reached',
    code: maxPos ? `open_positions ≤ ${maxPos[1]}` : 'daily_loss < limit',
  });
  return blocks;
}
