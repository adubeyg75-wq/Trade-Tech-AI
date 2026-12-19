/**
 * Small shared React pieces for the M2 islands: Switch, SimBadge, SimNote, AnimatedNumber, useInViewOnce.
 * Kept in one module so every island shares one tiny chunk.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { SIM_DISCLAIMER } from '../../lib/site';

/** Accessible on/off switch (role="switch"). */
export function Switch({
  checked,
  onChange,
  label,
  tone = 'trade',
  size = 'md',
  hideLabel = false,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  tone?: 'trade' | 'tech' | 'ai' | 'danger' | 'gold';
  size?: 'sm' | 'md';
  hideLabel?: boolean;
}) {
  const on = {
    trade: 'bg-trade',
    tech: 'bg-tech',
    ai: 'bg-[linear-gradient(110deg,#818cf8,#2dd4bf)]',
    danger: 'bg-down',
    gold: 'bg-gold-400',
  }[tone];
  const dims = size === 'sm' ? 'h-5 w-9' : 'h-6 w-11';
  const knob = size === 'sm' ? 'size-4' : 'size-5';
  const shift = size === 'sm' ? 'translate-x-4' : 'translate-x-5';
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={hideLabel ? label : undefined}
      onClick={() => onChange(!checked)}
      className="group inline-flex items-center gap-2.5 text-sm text-silver-200"
    >
      <span className={`relative inline-flex shrink-0 items-center rounded-full p-0.5 ring-1 ring-white/15 transition-colors duration-300 ${dims} ${checked ? on : 'bg-white/10'}`}>
        <span className={`${knob} rounded-full bg-white shadow transition-transform duration-300 ease-[cubic-bezier(.16,1,.3,1)] ${checked ? shift : 'translate-x-0'}`} />
      </span>
      {!hideLabel && <span>{label}</span>}
    </button>
  );
}

export function SimBadge({ children = 'Simulated' }: { children?: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-data-700/15 px-2.5 py-1 text-[0.68rem] font-semibold text-data-300 ring-1 ring-data-500/30">
      <span className="size-1.5 rounded-full bg-data-300" aria-hidden />
      {children}
    </span>
  );
}

export function SimNote({ className = '' }: { className?: string }) {
  return <p className={`disclaimer ${className}`}>{SIM_DISCLAIMER}</p>;
}

/** Tween a number toward its target with rAF (instant under reduced motion). */
export function AnimatedNumber({ value, decimals = 0, suffix = '', duration = 700 }: { value: number; decimals?: number; suffix?: string; duration?: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setShown(value);
      from.current = value;
      return;
    }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / duration);
      const e = 1 - Math.pow(1 - k, 3);
      const v = a + (value - a) * e;
      setShown(v);
      from.current = v;
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return (
    <span className="num">
      {shown.toFixed(decimals)}
      {suffix}
    </span>
  );
}

/** True while the element is on screen (used to pause loops off-screen). */
export function useOnScreen<T extends Element>(margin = '0px') {
  const ref = useRef<T>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const io = new IntersectionObserver(([e]) => setOn(!!e?.isIntersecting), { rootMargin: margin });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [margin]);
  return [ref, on] as const;
}

export function usePrefersReducedMotion() {
  const [r, setR] = useState(false);
  useEffect(() => {
    const m = window.matchMedia('(prefers-reduced-motion: reduce)');
    setR(m.matches);
    const f = () => setR(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return r;
}

/** Labelled range slider with value readout. */
export function Slider({
  id,
  label,
  min,
  max,
  step,
  value,
  onChange,
  format,
  tone = '#2dd4bf',
  hint,
}: {
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
  format: (v: number) => string;
  tone?: string;
  hint?: string;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-silver-100">
          {label}
        </label>
        <output htmlFor={id} className="num text-sm text-silver-50">
          {format(value)}
        </output>
      </div>
      {hint && <p className="mt-0.5 text-xs text-mist">{hint}</p>}
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="tta-range mt-3 w-full"
        style={{ ['--pct' as string]: `${pct}%`, ['--tone' as string]: tone }}
      />
    </div>
  );
}

/**
 * False during SSR and the hydration render, true afterwards. Use it to keep server-rendered markup fully
 * visible (initial={false}) and only animate elements that appear after the island is interactive.
 */
export function useHydrated() {
  const [h, setH] = useState(false);
  useEffect(() => setH(true), []);
  return h;
}
