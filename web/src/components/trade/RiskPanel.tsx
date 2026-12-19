import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { OctagonX, Power, RotateCcw, ShieldAlert } from 'lucide-react';
import { rng } from '../../lib/sim';
import { SimBadge, SimNote, useOnScreen, usePrefersReducedMotion } from '../ui/primitives';

/** Rotary dial (role="slider"): drag around it, or use arrow keys / Home / End. Knob rotates with a transform. */
function Dial({ label, value, min, max, step, onChange, format, color }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; format: (v: number) => string; color: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const k = (value - min) / (max - min);
  const angle = -135 + k * 270;
  const set = (v: number) => onChange(Math.min(max, Math.max(min, Math.round(v / step) * step)));
  const fromPointer = (e: PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const a = (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI + 90; // 0 = top
    const norm = ((a + 540) % 360) - 180; // -180..180
    const clamped = Math.max(-135, Math.min(135, norm));
    set(min + ((clamped + 135) / 270) * (max - min));
  };
  const onKey = (e: KeyboardEvent) => {
    const map: Record<string, number> = { ArrowUp: step, ArrowRight: step, ArrowDown: -step, ArrowLeft: -step, PageUp: step * 5, PageDown: -step * 5 };
    if (e.key in map) { e.preventDefault(); set(value + map[e.key]!); }
    if (e.key === 'Home') { e.preventDefault(); set(min); }
    if (e.key === 'End') { e.preventDefault(); set(max); }
  };
  const R = 42;
  const C = 2 * Math.PI * R;
  const arc = C * 0.75;
  return (
    <div className="flex flex-col items-center gap-2">
      <div
        ref={ref}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={format(value)}
        onKeyDown={onKey}
        onPointerDown={(e) => { (e.target as Element).setPointerCapture(e.pointerId); fromPointer(e); }}
        onPointerMove={(e) => { if (e.buttons) fromPointer(e); }}
        className="relative size-28 touch-none select-none rounded-full sm:size-32"
        style={{ cursor: 'grab' }}
      >
        <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" aria-hidden>
          <circle cx="50" cy="50" r={R} fill="none" stroke="rgb(255 255 255 / 0.08)" strokeWidth="6" strokeDasharray={`${arc} ${C}`} strokeLinecap="round" transform="rotate(135 50 50)" />
          <circle cx="50" cy="50" r={R} fill="none" stroke={color} strokeWidth="6" strokeDasharray={`${arc * k} ${C}`} strokeLinecap="round" transform="rotate(135 50 50)" style={{ transition: 'stroke-dasharray .25s' }} />
        </svg>
        <div className="absolute inset-[18%] rounded-full bg-gradient-to-b from-navy-700 to-navy-950 shadow-[inset_0_1px_0_rgb(255_255_255/0.08),0_10px_30px_-10px_rgb(0_0_0/0.8)] ring-1 ring-white/10" style={{ transform: `rotate(${angle}deg)`, transition: 'transform .25s cubic-bezier(.16,1,.3,1)' }}>
          <span className="absolute top-1.5 left-1/2 h-3 w-1 -translate-x-1/2 rounded-full" style={{ background: color }} />
        </div>
        <span className="num pointer-events-none absolute inset-0 grid place-items-center text-sm font-semibold text-silver-50">{format(value)}</span>
      </div>
      <p className="text-center text-xs font-medium text-silver-200">{label}</p>
    </div>
  );
}

interface LogLine { id: number; t: string; text: string; tone: 'ok' | 'warn' | 'halt' }

export default function RiskPanel() {
  const reduce = usePrefersReducedMotion();
  const [ref, onScreen] = useOnScreen<HTMLDivElement>();
  const [limit, setLimit] = useState(2); // daily loss limit, %
  const [maxPos, setMaxPos] = useState(10); // max position size, % of equity
  const [used, setUsed] = useState(0.4); // simulated loss used today, %
  const [killed, setKilled] = useState(false);
  const [log, setLog] = useState<LogLine[]>([]);
  const rand = useRef(rng(99));
  const n = useRef(0);
  const breached = used >= limit;
  const halted = killed || breached;

  const push = useCallback((text: string, tone: LogLine['tone']) => {
    n.current += 1;
    const id = n.current;
    const t = `T+${String(id).padStart(3, '0')}`;
    setLog((l) => [{ id, t, text, tone }, ...l].slice(0, 5));
  }, []);

  useEffect(() => {
    if (!onScreen || halted) return;
    const iv = window.setInterval(() => {
      const r = rand.current;
      const side = r() > 0.5 ? 'Buy' : 'Sell';
      const size = Math.max(0.5, Math.round(r() * maxPos * 10) / 10);
      const delta = (r() - 0.45) * 0.35; // positive = more loss used
      setUsed((u) => Math.max(0, +(u + delta).toFixed(2)));
      push(`${side} demo order, size ${size.toFixed(1)}% (cap ${maxPos}%)`, 'ok');
    }, reduce ? 2600 : 1300);
    return () => window.clearInterval(iv);
  }, [onScreen, halted, maxPos, push, reduce]);

  useEffect(() => {
    if (breached && !killed) push('Daily loss limit reached: strategy paused', 'warn');
  }, [breached]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleKill = () => {
    const next = !killed;
    setKilled(next);
    push(next ? 'Kill switch engaged: all demo orders stopped' : 'Kill switch released: demo resumed', next ? 'halt' : 'ok');
  };

  // Gauge (semicircle) showing loss used vs limit
  const frac = Math.min(1, used / limit);
  const R = 80;
  const half = Math.PI * R;
  const gaugeColor = frac > 0.85 ? '#f0647a' : frac > 0.6 ? '#f4c23d' : '#2dd4bf';

  return (
    <div ref={ref} className="card p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
        <p className="flex items-center gap-2 text-sm font-semibold text-silver-50">
          <ShieldAlert className="size-4 text-trade" aria-hidden /> Risk control panel
        </p>
        <SimBadge>Simulated controls</SimBadge>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_1fr]">
        <div className="border-b border-line p-5 sm:p-6 lg:border-r lg:border-b-0">
          <div className="grid grid-cols-2 gap-4">
            <Dial label="Daily loss limit" value={limit} min={0.5} max={5} step={0.25} onChange={setLimit} format={(v) => `${v.toFixed(2)}%`} color="#f4c23d" />
            <Dial label="Max position size" value={maxPos} min={1} max={25} step={1} onChange={setMaxPos} format={(v) => `${v}%`} color="#2dd4bf" />
          </div>
          <p className="mt-4 text-center text-xs text-mist">Drag a dial or focus it and use the arrow keys.</p>

          <div className="relative mx-auto mt-6 max-w-[17rem]">
            <svg viewBox="0 0 200 112" className="w-full" role="img" aria-label={`Simulated loss used today ${used.toFixed(2)}% of a ${limit.toFixed(2)}% limit`}>
              <path d={`M20,100 A${R},${R} 0 0 1 180,100`} fill="none" stroke="rgb(255 255 255 / 0.08)" strokeWidth="14" strokeLinecap="round" />
              <path d={`M20,100 A${R},${R} 0 0 1 180,100`} fill="none" stroke={gaugeColor} strokeWidth="14" strokeLinecap="round" strokeDasharray={`${half * frac} ${half}`} style={{ transition: 'stroke-dasharray .6s cubic-bezier(.16,1,.3,1), stroke .4s' }} />
              <g style={{ transform: `rotate(${-90 + frac * 180}deg)`, transformOrigin: '100px 100px', transition: 'transform .6s cubic-bezier(.16,1,.3,1)' }}>
                <line x1="100" y1="100" x2="100" y2="34" stroke="#eef0f3" strokeWidth="2.5" strokeLinecap="round" />
              </g>
              <circle cx="100" cy="100" r="6" fill="#eef0f3" />
            </svg>
            <div className="-mt-1 text-center">
              <p className="num text-2xl font-semibold text-silver-50">{used.toFixed(2)}% <span className="text-sm text-mist">/ {limit.toFixed(2)}%</span></p>
              <p className="text-xs text-mist">Loss limit used today (simulated)</p>
            </div>
          </div>
        </div>

        <div className="relative p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs text-mist">Demo strategy status</p>
              <p className="mt-1 flex items-center gap-2 font-display text-lg text-silver-50" aria-live="polite">
                <span className={`relative flex size-2.5`}>
                  {!halted && !reduce && <span className="absolute inline-flex size-full animate-ping rounded-full bg-trade opacity-70" />}
                  <span className={`relative inline-flex size-2.5 rounded-full ${halted ? 'bg-down' : 'bg-trade'}`} />
                </span>
                {killed ? 'Halted by kill switch' : breached ? 'Paused: limit reached' : 'Running (paper)'}
              </p>
            </div>
          </div>

          {/* Kill switch */}
          <button
            type="button"
            role="switch"
            aria-checked={killed}
            onClick={toggleKill}
            className={`mt-5 flex w-full items-center gap-4 rounded-2xl p-4 text-left ring-1 transition-colors duration-300 ${killed ? 'bg-down/15 ring-down/50' : 'bg-white/[0.03] ring-white/10 hover:ring-down/40'}`}
          >
            <span className={`grid size-12 shrink-0 place-items-center rounded-full transition-all duration-300 ${killed ? 'bg-down text-abyss shadow-[0_0_30px_rgb(240_100_122/0.6)]' : 'bg-white/5 text-down ring-1 ring-down/40'}`}>
              <Power className="size-5" aria-hidden />
            </span>
            <span>
              <span className="block font-semibold text-silver-50">Kill switch (simulated)</span>
              <span className="block text-xs text-silver-400">{killed ? 'Engaged. Press to release and resume the demo.' : 'Press to stop the demo strategy at once.'}</span>
            </span>
          </button>

          {/* Activity log */}
          <div className="relative mt-5">
            <p className="text-xs font-medium text-silver-200">Activity log (simulated)</p>
            <ul className="mt-2 space-y-1.5" aria-live="off">
              <AnimatePresence initial={false}>
                {log.map((l) => (
                  <motion.li
                    key={l.id}
                    layout={!reduce}
                    initial={reduce ? false : { opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs ring-1 ${l.tone === 'halt' ? 'bg-down/10 text-silver-50 ring-down/30' : l.tone === 'warn' ? 'bg-gold-400/10 text-silver-50 ring-gold-400/30' : 'bg-white/[0.02] text-silver-200 ring-white/5'}`}
                  >
                    <span className="num text-mist">{l.t}</span>
                    <span className="truncate">{l.text}</span>
                  </motion.li>
                ))}
              </AnimatePresence>
              {!log.length && <li className="text-xs text-mist">Waiting for the first demo order…</li>}
            </ul>
            <AnimatePresence>
              {halted && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="pointer-events-none absolute inset-0 top-6 grid place-items-center rounded-2xl bg-abyss/70 backdrop-blur-[2px]"
                >
                  <span className="flex items-center gap-2 rounded-full bg-down/15 px-4 py-2 text-sm font-semibold text-silver-50 ring-1 ring-down/50">
                    <OctagonX className="size-4 text-down" aria-hidden /> {killed ? 'No new demo orders' : 'Paused by guardrail'}
                  </span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <button type="button" className="btn btn-ghost btn-sm mt-4" onClick={() => { setUsed(0.4); setKilled(false); push('New simulated day: counters reset', 'ok'); }}>
            <RotateCcw className="size-3.5" aria-hidden /> Reset day
          </button>
          <SimNote className="mt-4 border-t border-line pt-3" />
        </div>
      </div>
    </div>
  );
}
