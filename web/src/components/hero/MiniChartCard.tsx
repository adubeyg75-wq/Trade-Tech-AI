import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Activity, PauseCircle } from 'lucide-react';
import { SIM_DISCLAIMER } from '../../lib/site';

/**
 * Small animated card: a SIMULATED paper-trading equity line that streams in real time.
 * Numbers come from a bounded random walk in the browser, never from a market or an account.
 * The line slides with a transform (no path interpolation); one new point per tick.
 */
const W = 300;
const H = 112;
const N = 36; // visible intervals
const TICK = 1.1; // seconds
const STEP = W / N;
const MID = 100;
const SPAN = 2.4; // ±range shown

const walk = (prev: number) => {
  const pull = (MID - prev) * 0.08;
  const next = prev + pull + (Math.random() - 0.5) * 0.7;
  return Math.max(MID - SPAN * 0.95, Math.min(MID + SPAN * 0.95, next));
};
const yOf = (v: number) => H - ((v - (MID - SPAN)) / (SPAN * 2)) * H;

function seed(): number[] {
  const pts = [MID];
  for (let i = 1; i < N + 2; i++) pts.push(walk(pts[i - 1]!));
  return pts;
}

export default function MiniChartCard() {
  const reduce = useReducedMotion();
  const [pts, setPts] = useState<number[]>(() => Array.from({ length: N + 2 }, (_, i) => MID + Math.sin(i / 4) * 0.6));
  const [tick, setTick] = useState(0);
  const [running, setRunning] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Randomise on the client only (keeps SSR markup deterministic).
  useEffect(() => setPts(seed()), []);

  useEffect(() => {
    if (reduce || !ref.current) return;
    const io = new IntersectionObserver(([e]) => setRunning(!!e?.isIntersecting && document.visibilityState === 'visible'));
    io.observe(ref.current);
    const onVis = () => setRunning(document.visibilityState === 'visible' && !!ref.current && ref.current.getBoundingClientRect().bottom > 0);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [reduce]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setPts((p) => [...p.slice(1), walk(p[p.length - 1]!)]);
      setTick((t) => t + 1);
    }, TICK * 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const { line, area } = useMemo(() => {
    const coords = pts.map((v, i) => `${(i * STEP).toFixed(2)},${yOf(v).toFixed(2)}`);
    const l = `M${coords.join(' L')}`;
    return { line: l, area: `${l} L${((pts.length - 1) * STEP).toFixed(2)},${H} L0,${H} Z` };
  }, [pts]);

  // The value shown is the newest point fully inside the window.
  const value = pts[N] ?? MID;
  const prev = pts[N - 1] ?? MID;
  const up = value >= prev;
  const lossUsed = Math.min(0.92, Math.max(0.08, (MID + SPAN - value) / (SPAN * 2))); // illustrative meter

  return (
    <div ref={ref} className="card catchlight relative w-full max-w-[22rem] overflow-hidden p-5" data-tilt data-tilt-max="6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-semibold text-silver-200">
            <Activity aria-hidden className="size-3.5 text-data-300" />
            Strategy preview
          </p>
          <p className="mt-0.5 text-[0.7rem] text-mist">Trend template, paper mode (demo)</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-data-700/15 px-2.5 py-1 text-[0.68rem] font-semibold text-data-300 ring-1 ring-data-500/30">
          <span className="relative flex size-1.5">
            {!reduce && running && <span className="absolute inline-flex size-full animate-ping rounded-full bg-data-300 opacity-70" />}
            <span className="relative inline-flex size-1.5 rounded-full bg-data-300" />
          </span>
          Simulated
        </span>
      </div>

      <div className="mt-4 flex items-baseline gap-2">
        <span className="num text-[1.7rem] font-semibold text-silver-50" aria-live="off">{value.toFixed(2)}</span>
        <span className={`num text-xs ${up ? 'text-up' : 'text-down'}`}>
          {up ? '▲' : '▼'} {Math.abs(value - prev).toFixed(2)}
        </span>
        <span className="ml-auto text-[0.68rem] text-mist">equity index, base 100</span>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 h-28 w-full overflow-hidden" preserveAspectRatio="none" role="img" aria-label="Simulated equity line, illustration only">
        <defs>
          <linearGradient id="mc-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#5cb6ff" stopOpacity="0.32" />
            <stop offset="1" stopColor="#1663d6" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="mc-line" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#1663d6" />
            <stop offset="1" stopColor="#5cb6ff" />
          </linearGradient>
          <clipPath id="mc-clip">
            <rect x="0" y="0" width={W} height={H} />
          </clipPath>
        </defs>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1="0" x2={W} y1={H * f} y2={H * f} stroke="rgb(148 163 184 / 0.12)" strokeDasharray="2 4" />
        ))}
        <g clipPath="url(#mc-clip)">
          <motion.g
            key={tick}
            initial={{ x: 0 }}
            animate={{ x: running && !reduce ? -STEP : 0 }}
            transition={{ duration: TICK, ease: 'linear' }}
          >
            <path d={area} fill="url(#mc-area)" />
            <path d={line} fill="none" stroke="url(#mc-line)" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </motion.g>
        </g>
        <circle cx={N * STEP - STEP} cy={yOf(value)} r="3.5" fill="#f4c23d" />
        <circle cx={N * STEP - STEP} cy={yOf(value)} r="8" fill="#f4c23d" opacity="0.18" />
      </svg>

      <div className="mt-4 grid grid-cols-2 gap-3 text-[0.7rem]">
        <div className="rounded-xl bg-white/[0.03] p-2.5 ring-1 ring-line">
          <p className="text-mist">Daily loss limit (example)</p>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10">
            <div className="h-full origin-left rounded-full transition-transform duration-700" style={{ transform: `scaleX(${lossUsed})`, background: 'var(--gold-gradient)' }} />
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-white/[0.03] p-2.5 ring-1 ring-line">
          <PauseCircle aria-hidden className="size-4 shrink-0 text-gold-400" />
          <p className="leading-tight text-silver-200">Kill switch shown as a simulated control</p>
        </div>
      </div>

      <p className="disclaimer mt-4 border-t border-line pt-3">{SIM_DISCLAIMER}</p>
    </div>
  );
}
