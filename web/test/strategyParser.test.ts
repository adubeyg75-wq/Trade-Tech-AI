import { describe, expect, it } from 'vitest';
import { parseStrategy, PRESETS } from '../src/lib/strategyParser';

const kinds = (s: string) => parseStrategy(s).map((b) => b.kind);

describe('parseStrategy', () => {
  it('always adds sizing, a stop and a guardrail', () => {
    expect(kinds('something vague')).toEqual(['size', 'exit', 'guard']);
  });
  it('reads trend + RSI dip + risk', () => {
    const b = parseStrategy('Buy dips in an uptrend, risk 1% per trade');
    expect(b.map((x) => x.kind)).toEqual(['trend', 'trigger', 'size', 'exit', 'guard']);
    expect(b.find((x) => x.kind === 'size')?.detail).toContain('1%');
  });
  it('picks up numbers: MA length, breakout period, stop, take profit, max positions', () => {
    expect(parseStrategy('follow the 50-day moving average')[0]?.code).toBe('close > SMA(50)');
    expect(parseStrategy('breakouts above the 20-day high').find((x) => x.kind === 'trigger')?.code).toBe('close > HIGHEST(20)');
    expect(parseStrategy('stop at 3%').find((x) => x.title === 'Stop loss')?.detail).toContain('3%');
    expect(parseStrategy('take profit at 4%').some((x) => x.title === 'Take profit')).toBe(true);
    expect(parseStrategy('max 2 positions').find((x) => x.kind === 'guard')?.code).toBe('open_positions ≤ 2');
  });
  it('gives unique ids and enables every block', () => {
    for (const p of PRESETS) {
      const b = parseStrategy(p);
      expect(new Set(b.map((x) => x.id)).size).toBe(b.length);
      expect(b.every((x) => x.enabled)).toBe(true);
    }
  });
});
