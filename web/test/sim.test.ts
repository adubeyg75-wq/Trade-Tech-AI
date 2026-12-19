import { describe, expect, it } from 'vitest';
import { backtest, priceSeries, rng, rsi, sma, toPath } from '../src/lib/sim';

describe('rng', () => {
  it('is deterministic per seed and stays in [0,1)', () => {
    const a = rng(42), b = rng(42), c = rng(43);
    const xs = Array.from({ length: 50 }, () => a());
    expect(xs).toEqual(Array.from({ length: 50 }, () => b()));
    expect(xs).not.toEqual(Array.from({ length: 50 }, () => c()));
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
  });
});

describe('priceSeries', () => {
  it('has the requested length, starts at start and never drops below the floor', () => {
    const p = priceSeries(7, 300, 100);
    expect(p).toHaveLength(300);
    expect(p[0]).toBe(100);
    expect(Math.min(...p)).toBeGreaterThanOrEqual(5);
  });
});

describe('sma', () => {
  it('returns nulls until enough data, then the mean', () => {
    const out = sma([1, 2, 3, 4, 5], 3);
    expect(out.slice(0, 2)).toEqual([null, null]);
    expect(out[2]).toBeCloseTo(2);
    expect(out[4]).toBeCloseTo(4);
  });
});

describe('rsi', () => {
  it('is 100 for a strictly rising series and bounded 0..100', () => {
    const up = Array.from({ length: 40 }, (_, i) => 100 + i);
    const r = rsi(up, 14).filter((v): v is number => v != null);
    expect(r.length).toBeGreaterThan(0);
    expect(r.at(-1)).toBeCloseTo(100);
    const mixed = rsi(priceSeries(3), 14).filter((v): v is number => v != null);
    expect(mixed.every((v) => v >= 0 && v <= 100)).toBe(true);
  });
});

describe('backtest (toy model on simulated data)', () => {
  const p = { rsiThreshold: 30, maLength: 50, riskPct: 1 };
  it('is deterministic for the same parameters', () => {
    expect(backtest(p)).toEqual(backtest(p));
  });
  it('produces a consistent result shape', () => {
    const r = backtest(p);
    expect(r.equity).toHaveLength(r.prices.length);
    expect(r.winRate).toBeGreaterThanOrEqual(0);
    expect(r.winRate).toBeLessThanOrEqual(100);
    expect(r.maxDrawdown).toBeGreaterThanOrEqual(0);
    for (const t of r.trades) expect(t.exit).toBeGreaterThanOrEqual(t.entry);
  });
  it('trades less (or equal) with a stricter RSI threshold', () => {
    expect(backtest({ ...p, rsiThreshold: 15 }).trades.length).toBeLessThanOrEqual(backtest({ ...p, rsiThreshold: 45 }).trades.length);
  });
});

describe('toPath', () => {
  it('breaks the line on nulls and maps into the box', () => {
    const d = toPath([0, 1, null, 1], 30, 10, 0, 1, 0);
    expect(d.startsWith('M0.0,10.0')).toBe(true);
    expect(d.match(/M/g)).toHaveLength(2);
  });
});
