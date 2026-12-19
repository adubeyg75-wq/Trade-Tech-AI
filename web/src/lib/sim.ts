/**
 * Local, deterministic simulation helpers for the M2 demos.
 * NOTHING here touches a market, an exchange or an account. Every series is generated from a fixed seed
 * so the same slider values always give the same simulated result.
 */

/** mulberry32: tiny seeded PRNG (public-domain algorithm). Returns a function giving floats in [0, 1). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Simulated price series: slow regime-switching drift + noise. Purely synthetic. */
export function priceSeries(seed = 23, n = 420, start = 100): number[] {
  const r = rng(seed);
  const out = [start];
  let drift = 0.0006;
  for (let i = 1; i < n; i++) {
    if (i % 60 === 0) drift = (r() - 0.5) * 0.004; // regime change
    const shock = (r() + r() + r() - 1.5) * 0.03; // ~normal noise
    out.push(Math.max(5, out[i - 1]! * (1 + drift + shock)));
  }
  return out;
}

export function sma(xs: number[], len: number): (number | null)[] {
  const out: (number | null)[] = [];
  let sum = 0;
  for (let i = 0; i < xs.length; i++) {
    sum += xs[i]!;
    if (i >= len) sum -= xs[i - len]!;
    out.push(i >= len - 1 ? sum / len : null);
  }
  return out;
}

/** Wilder RSI. */
export function rsi(xs: number[], len = 14): (number | null)[] {
  const out: (number | null)[] = [null];
  let gain = 0;
  let loss = 0;
  for (let i = 1; i < xs.length; i++) {
    const ch = xs[i]! - xs[i - 1]!;
    const g = Math.max(ch, 0);
    const l = Math.max(-ch, 0);
    if (i <= len) {
      gain += g / len;
      loss += l / len;
      out.push(i === len ? 100 - 100 / (1 + gain / (loss || 1e-9)) : null);
    } else {
      gain = (gain * (len - 1) + g) / len;
      loss = (loss * (len - 1) + l) / len;
      out.push(100 - 100 / (1 + gain / (loss || 1e-9)));
    }
  }
  return out;
}

export interface BacktestParams {
  rsiThreshold: number; // enter when RSI below this
  maLength: number; // and price above this moving average (uptrend)
  riskPct: number; // % of equity risked per trade
}
export interface Trade { entry: number; exit: number; win: boolean }
export interface BacktestResult {
  prices: number[];
  ma: (number | null)[];
  equity: number[];
  trades: Trade[];
  winRate: number;
  maxDrawdown: number; // percent, positive number
}

const STOP = 0.04; // 4% stop distance used for position sizing (illustrative)

/** "Buy dips in an uptrend" toy backtest on simulated prices. Illustration only. */
export function backtest(p: BacktestParams, seed = 23): BacktestResult {
  const prices = priceSeries(seed);
  const ma = sma(prices, p.maLength);
  const r = rsi(prices, 5); // short RSI suits "buy the dip" rules
  let equity = 100;
  const curve: number[] = [];
  const trades: Trade[] = [];
  let pos: { entry: number; i: number; size: number } | null = null;
  for (let i = 0; i < prices.length; i++) {
    const px = prices[i]!;
    if (pos) {
      const ret = px / pos.entry - 1;
      const exit = ret <= -STOP || (r[i] ?? 50) > 65 || i - pos.i > 25 || i === prices.length - 1;
      if (exit) {
        const pnl = pos.size * Math.max(ret, -STOP * 1.15); // allow a little slippage past the stop
        equity += pnl;
        trades.push({ entry: pos.i, exit: i, win: pnl > 0 });
        pos = null;
      }
    } else {
      const m = ma[i];
      const ri = r[i];
      if (m != null && ri != null && px > m && ri < p.rsiThreshold) {
        const size = Math.min(equity, (equity * (p.riskPct / 100)) / STOP);
        pos = { entry: px, i, size };
      }
    }
    const open = pos ? pos.size * (px / pos.entry - 1) : 0;
    curve.push(equity + open);
  }
  let peak = curve[0]!;
  let dd = 0;
  for (const v of curve) {
    peak = Math.max(peak, v);
    dd = Math.max(dd, (peak - v) / peak);
  }
  const wins = trades.filter((t) => t.win).length;
  return { prices, ma, equity: curve, trades, winRate: trades.length ? (wins / trades.length) * 100 : 0, maxDrawdown: dd * 100 };
}

/** Build an SVG path ("M x,y L ...") for values mapped into a w×h box. Nulls break the line. */
export function toPath(vals: (number | null)[], w: number, h: number, min: number, max: number, pad = 4): string {
  const span = max - min || 1;
  let d = '';
  let pen = false;
  vals.forEach((v, i) => {
    if (v == null) {
      pen = false;
      return;
    }
    const x = (i / (vals.length - 1)) * w;
    const y = pad + (1 - (v - min) / span) * (h - pad * 2);
    d += `${pen ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)} `;
    pen = true;
  });
  return d.trim();
}
