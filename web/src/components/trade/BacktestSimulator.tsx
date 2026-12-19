import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { FlaskConical, RotateCcw } from 'lucide-react';
import { backtest, toPath } from '../../lib/sim';
import { AnimatedNumber, SimBadge, SimNote, Slider, useHydrated, useOnScreen, usePrefersReducedMotion } from '../ui/primitives';

const W = 640;
const PH = 200; // price panel height
const EH = 110; // equity panel height
const SERIES = [
  { seed: 23, label: 'Series A' },
  { seed: 42, label: 'Series B' },
  { seed: 7, label: 'Series C' },
];
const DEFAULTS = { rsiThreshold: 30, maLength: 50, riskPct: 1 };

export default function BacktestSimulator() {
  const reduce = usePrefersReducedMotion();
  const hydrated = useHydrated();
  const [rootRef, onScreen] = useOnScreen<HTMLDivElement>();
  // Server HTML shows the finished chart; once interactive, the first time it is on screen it redraws.
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (onScreen && round === 0) setRound(1);
  }, [onScreen, round]);
  const [params, setParams] = useState(DEFAULTS);
  const [seed, setSeed] = useState(23);
  const p = useDeferredValue(params);
  const res = useMemo(() => backtest(p, seed), [p, seed]);

  const { pricePath, maPath, eqPath, eqArea, markers, eqMin, eqMax } = useMemo(() => {
    const vals = res.prices;
    const min = Math.min(...vals) * 0.98;
    const max = Math.max(...vals) * 1.02;
    const eMin = Math.min(...res.equity, 96) - 0.5; // keep at least a ±4 point window so small moves are not exaggerated
    const eMax = Math.max(...res.equity, 104) + 0.5;
    const eq = toPath(res.equity, W, EH, eMin, eMax, 6);
    const n = vals.length - 1;
    const y = (v: number) => 4 + (1 - (v - min) / (max - min)) * (PH - 8);
    return {
      pricePath: toPath(vals, W, PH, min, max),
      maPath: toPath(res.ma, W, PH, min, max),
      eqPath: eq,
      eqArea: `${eq} L${W},${EH} L0,${EH} Z`,
      markers: res.trades.map((t) => ({ x1: (t.entry / n) * W, y1: y(vals[t.entry]!), x2: (t.exit / n) * W, y2: y(vals[t.exit]!), win: t.win })),
      eqMin: eMin,
      eqMax: eMax,
    };
  }, [res]);

  const key = `${round}-${seed}-${p.rsiThreshold}-${p.maLength}-${p.riskPct}`;
  const animate = hydrated && !reduce && round > 0;
  const baseY = 6 + (1 - (100 - eqMin) / (eqMax - eqMin)) * (EH - 12);
  const draw = reduce ? { duration: 0 } : { duration: 1.1, ease: [0.16, 1, 0.3, 1] as const };

  return (
    <div ref={rootRef} className="card p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
        <p className="flex items-center gap-2 text-sm font-semibold text-silver-50">
          <FlaskConical className="size-4 text-trade" aria-hidden /> Backtest simulator
        </p>
        <div className="flex items-center gap-2">
          <SimBadge>Simulated prices</SimBadge>
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-[0.8fr_1.6fr]">
        <div className="space-y-6 border-b border-line p-5 sm:p-6 lg:border-r lg:border-b-0">
          <Slider id="bt-rsi" label="Buy when RSI is below" min={10} max={50} step={1} value={params.rsiThreshold} onChange={(v) => setParams((s) => ({ ...s, rsiThreshold: v }))} format={(v) => `${v}`} hint="The dip trigger" />
          <Slider id="bt-ma" label="Uptrend moving average" min={10} max={200} step={5} value={params.maLength} onChange={(v) => setParams((s) => ({ ...s, maLength: v }))} format={(v) => `${v} bars`} hint="Only buy above this line" />
          <Slider id="bt-risk" label="Risk per trade" min={0.25} max={5} step={0.25} value={params.riskPct} onChange={(v) => setParams((s) => ({ ...s, riskPct: v }))} format={(v) => `${v.toFixed(2)}%`} hint="Of simulated equity" tone="#f4c23d" />
          <fieldset>
            <legend className="text-sm font-medium text-silver-100">Simulated price series</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {SERIES.map((s) => (
                <label key={s.seed} className={`cursor-pointer rounded-full px-3 py-1.5 text-xs ring-1 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-gold-400 ${seed === s.seed ? 'bg-trade/15 text-silver-50 ring-trade/50' : 'bg-white/[0.03] text-silver-200 ring-white/10'}`}>
                  <input type="radio" name="bt-series" className="sr-only" checked={seed === s.seed} onChange={() => setSeed(s.seed)} />
                  {s.label}
                </label>
              ))}
            </div>
          </fieldset>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setParams(DEFAULTS); setSeed(23); }}>
            <RotateCcw className="size-3.5" aria-hidden /> Reset
          </button>
        </div>

        <div className="p-5 sm:p-6">
          <dl className="grid grid-cols-3 gap-3" aria-live="polite">
            {[
              { k: 'Trades', v: res.trades.length, d: 0, s: '' },
              { k: 'Win rate', v: res.winRate, d: 0, s: '%' },
              { k: 'Max drawdown', v: res.maxDrawdown, d: 1, s: '%' },
            ].map((s) => (
              <div key={s.k} className="rounded-2xl bg-white/[0.03] p-3 ring-1 ring-line">
                <dt className="text-[0.7rem] text-mist">{s.k} <span className="text-data-300">(sim)</span></dt>
                <dd className="mt-1 text-xl font-semibold text-silver-50 sm:text-2xl">
                  <AnimatedNumber value={s.v} decimals={s.d} suffix={s.s} />
                </dd>
              </div>
            ))}
          </dl>

          <figure className="mt-5">
            <svg viewBox={`0 0 ${W} ${PH}`} className="h-44 w-full sm:h-52" preserveAspectRatio="none" role="img" aria-label={`Simulated price line with moving average and ${res.trades.length} example trades`}>
              <defs>
                <linearGradient id="bt-price" x1="0" x2="1">
                  <stop offset="0" stopColor="#1663d6" />
                  <stop offset="1" stopColor="#5cb6ff" />
                </linearGradient>
              </defs>
              {[0.25, 0.5, 0.75].map((f) => (
                <line key={f} x1="0" x2={W} y1={PH * f} y2={PH * f} stroke="rgb(148 163 184 / 0.1)" strokeDasharray="3 5" />
              ))}
              <path d={pricePath} fill="none" stroke="url(#bt-price)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
              <motion.path key={`ma-${key}`} d={maPath} fill="none" stroke="#f4c23d" strokeWidth="1.6" initial={animate ? { pathLength: 0 } : false} animate={{ pathLength: 1 }} transition={draw} />
              {markers.map((m, i) => (
                <motion.g key={`${key}-${i}`} initial={animate ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ delay: animate ? 0.3 + i * 0.05 : 0 }}>
                  <line x1={m.x1} y1={m.y1} x2={m.x2} y2={m.y2} stroke={m.win ? '#2dd4bf' : '#f0647a'} strokeWidth="2" vectorEffect="non-scaling-stroke" />
                  <circle cx={m.x1} cy={m.y1} r="3.2" fill="#2dd4bf" />
                  <circle cx={m.x2} cy={m.y2} r="3.2" fill={m.win ? '#eef0f3' : '#f0647a'} />
                </motion.g>
              ))}
            </svg>
            <figcaption className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[0.7rem] text-mist">
              <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-data-300" aria-hidden />Simulated price</span>
              <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-gold-400" aria-hidden />Moving average</span>
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-trade" aria-hidden />Entry</span>
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-down" aria-hidden />Losing exit</span>
            </figcaption>
          </figure>

          <figure className="mt-5">
            <figcaption className="mb-2 text-xs font-medium text-silver-200">Equity curve, base 100 (simulated)</figcaption>
            <svg viewBox={`0 0 ${W} ${EH}`} className="h-24 w-full sm:h-28" preserveAspectRatio="none" role="img" aria-label="Simulated equity curve">
              <defs>
                <linearGradient id="bt-eq" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#2dd4bf" stopOpacity="0.28" />
                  <stop offset="1" stopColor="#2dd4bf" stopOpacity="0" />
                </linearGradient>
              </defs>
              <line x1="0" x2={W} y1={baseY} y2={baseY} stroke="rgb(148 163 184 / 0.25)" strokeDasharray="2 4" vectorEffect="non-scaling-stroke" />
              <motion.path key={`ea-${key}`} d={eqArea} fill="url(#bt-eq)" initial={animate ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: animate ? 0.4 : 0 }} />
              <motion.path key={`e-${key}`} d={eqPath} fill="none" stroke="#2dd4bf" strokeWidth="2" initial={animate ? { pathLength: 0 } : false} animate={{ pathLength: 1 }} transition={draw} />
            </svg>
          </figure>
          <SimNote className="mt-4 border-t border-line pt-3" />
          <p className="disclaimer mt-1">Toy model on generated prices: no fees, slippage, gaps or real market data. Results change with the inputs and are not a forecast.</p>
        </div>
      </div>
    </div>
  );
}
