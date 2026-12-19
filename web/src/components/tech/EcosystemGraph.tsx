import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { RotateCcw, Hand } from 'lucide-react';
import { useOnScreen, usePrefersReducedMotion } from '../ui/primitives';

/**
 * Interactive tech-ecosystem graph. Nodes orbit a hub; hover / focus a node to light its connections and read
 * what it is for; drag a node to pull it out of orbit (it stays where you drop it until "Reset layout").
 * Coordinates are in a 0..100 space mapped onto the container; lines are an SVG under HTML buttons.
 * The technology list comes from the brand overview (examples; actual stack confirmed per project).
 */
interface N { id: string; label: string; ring: 0 | 1; blurb: string }
const NODES: N[] = [
  { id: 'html', label: 'HTML/CSS', ring: 1, blurb: 'Accessible, responsive pages and interfaces.' },
  { id: 'js', label: 'JavaScript', ring: 0, blurb: 'Interactive front ends, islands and dashboards.' },
  { id: 'py', label: 'Python', ring: 0, blurb: 'Strategy logic, data work and backtesting scripts.' },
  { id: 'rest', label: 'REST APIs', ring: 1, blurb: 'Clean endpoints so systems can talk to each other.' },
  { id: 'hook', label: 'Webhooks', ring: 0, blurb: 'Events that trigger workflows the moment something happens.' },
  { id: 'llm', label: 'LLM APIs', ring: 1, blurb: 'Language models for summaries, drafts and chat, behind guardrails.' },
  { id: 'db', label: 'Databases', ring: 0, blurb: 'Structured records, activity logs and history.' },
  { id: 'pay', label: 'Payments', ring: 1, blurb: 'Checkout and subscriptions through established providers.' },
  { id: 'ana', label: 'Analytics', ring: 1, blurb: 'Measure what users do so the product can improve.' },
];
const LINKS: [string, string][] = [
  ['html', 'js'], ['js', 'rest'], ['py', 'rest'], ['py', 'db'], ['rest', 'db'], ['hook', 'llm'], ['hook', 'rest'],
  ['llm', 'py'], ['pay', 'hook'], ['db', 'ana'], ['js', 'ana'], ['pay', 'db'],
];

const HUB = { x: 50, y: 50 };

export default function EcosystemGraph() {
  const reduce = usePrefersReducedMotion();
  const [wrapRef, onScreen] = useOnScreen<HTMLDivElement>();
  const box = useRef<HTMLDivElement>(null);
  const [t, setT] = useState(0);
  const [active, setActive] = useState<string | null>(null);
  const [paused, setPaused] = useState(false); // orbit stops while the pointer or focus is inside, so targets hold still
  const [pinned, setPinned] = useState<Record<string, { x: number; y: number }>>({});
  const drag = useRef<{ id: string; moved: boolean } | null>(null);
  const [size, setSize] = useState({ w: 600, h: 600 });
  const aspect = size.w / Math.max(1, size.h);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Slow orbit (paused off-screen, while the pointer/focus is inside, or under reduced motion).
  useEffect(() => {
    if (reduce || !onScreen || active || paused) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      setT((v) => v + (now - last) / 1000);
      last = now;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [reduce, onScreen, active, paused]);

  const pos = useMemo(() => {
    const out: Record<string, { x: number; y: number }> = {};
    const inner = NODES.filter((n) => n.ring === 0);
    const outer = NODES.filter((n) => n.ring === 1);
    const place = (list: N[], r: number, speed: number, offset: number, stretch: number) =>
      list.forEach((n, i) => {
        const a = offset + (i / list.length) * Math.PI * 2 + t * speed;
        // keep circles round on wide boxes: shrink x radius by aspect
        out[n.id] = pinned[n.id] ?? { x: HUB.x + (Math.cos(a) * r * stretch) / Math.max(1, aspect), y: HUB.y + Math.sin(a) * r * Math.min(1, aspect) };
      });
    place(inner, 24, 0.06, 0.4, aspect > 1.2 ? 1.3 : 1);
    place(outer, 41, -0.04, 0, aspect > 1.2 ? 1.5 : 1);
    return out;
  }, [t, pinned, aspect]);

  const related = useMemo(() => {
    if (!active) return new Set<string>();
    const s = new Set<string>([active]);
    LINKS.forEach(([a, b]) => {
      if (a === active) s.add(b);
      if (b === active) s.add(a);
    });
    return s;
  }, [active]);

  const toLocal = (e: RPointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    return { x: Math.min(96, Math.max(4, ((e.clientX - r.left) / r.width) * 100)), y: Math.min(94, Math.max(6, ((e.clientY - r.top) / r.height) * 100)) };
  };

  const activeNode = NODES.find((n) => n.id === active);

  return (
    <div ref={wrapRef} className="card p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
        <div>
          <p className="text-sm font-semibold text-silver-50">The tech ecosystem we connect</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-mist"><Hand className="size-3.5" aria-hidden /> Hover or focus a node to see its links. Drag to rearrange.</p>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPinned({})} disabled={!Object.keys(pinned).length}>
          <RotateCcw className="size-3.5" aria-hidden /> Reset layout
        </button>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-[1.6fr_0.7fr]">
        <div
          ref={box}
          onPointerEnter={() => setPaused(true)}
          onPointerLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
          className="relative aspect-square w-full touch-none select-none overflow-hidden sm:aspect-[16/11]">
          {/* orbits */}
          <svg className="absolute inset-0 size-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            <defs>
              <radialGradient id="eco-hub" cx="50%" cy="50%" r="50%">
                <stop offset="0" stopColor="#818cf8" stopOpacity="0.25" />
                <stop offset="1" stopColor="#818cf8" stopOpacity="0" />
              </radialGradient>
            </defs>
            <ellipse cx="50" cy="50" rx="30" ry="30" fill="url(#eco-hub)" />
            {NODES.map((n) => {
              const p = pos[n.id]!;
              const on = !active || related.has(n.id);
              return <line key={`h-${n.id}`} x1={HUB.x} y1={HUB.y} x2={p.x} y2={p.y} stroke="#818cf8" strokeOpacity={active === n.id ? 0.9 : on ? 0.18 : 0.05} strokeWidth={active === n.id ? 2 : 1} vectorEffect="non-scaling-stroke" strokeDasharray="2 4" />;
            })}
            {LINKS.map(([a, b]) => {
              const pa = pos[a]!;
              const pb = pos[b]!;
              const lit = active && (a === active || b === active);
              return (
                <line
                  key={`${a}-${b}`}
                  x1={pa.x}
                  y1={pa.y}
                  x2={pb.x}
                  y2={pb.y}
                  stroke={lit ? '#2dd4bf' : '#9aa1ab'}
                  strokeOpacity={lit ? 0.95 : active ? 0.06 : 0.22}
                  strokeWidth={lit ? 2.5 : 1}
                  vectorEffect="non-scaling-stroke"
                  style={{ transition: 'stroke-opacity .3s, stroke .3s' }}
                />
              );
            })}
          </svg>
          {/* hub */}
          <div className="pointer-events-none absolute grid size-20 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-center sm:size-24" style={{ left: '50%', top: '50%', background: 'radial-gradient(circle at 30% 30%, #1a2540, #070b14)', boxShadow: '0 0 0 1px rgb(129 140 248 / .5), 0 0 40px rgb(129 140 248 / .35)' }}>
            <span className="font-display text-[0.62rem] leading-tight font-semibold text-silver-50 sm:text-xs">Your<br />system</span>
          </div>
          {/* nodes */}
          {NODES.map((n) => {
            const p = pos[n.id]!;
            const dim = active && !related.has(n.id);
            const isActive = active === n.id;
            return (
              <button
                key={n.id}
                type="button"
                aria-label={`${n.label}: ${n.blurb}`}
                aria-pressed={isActive}
                onPointerEnter={(e) => e.pointerType === 'mouse' && setActive(n.id)}
                onPointerLeave={(e) => e.pointerType === 'mouse' && !drag.current && setActive(null)}
                onFocus={() => setActive(n.id)}
                onBlur={() => setActive(null)}
                onPointerDown={(e) => {
                  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                  drag.current = { id: n.id, moved: false };
                  setActive(n.id);
                }}
                onPointerMove={(e) => {
                  if (!drag.current || drag.current.id !== n.id) return;
                  drag.current.moved = true;
                  setPinned((pp) => ({ ...pp, [n.id]: toLocal(e) }));
                }}
                onPointerUp={(e) => {
                  const wasDrag = drag.current?.moved;
                  drag.current = null;
                  if (e.pointerType !== 'mouse' && !wasDrag) setActive((a) => (a === n.id ? a : n.id));
                }}
                onKeyDown={(e) => {
                  const d: Record<string, [number, number]> = { ArrowUp: [0, -3], ArrowDown: [0, 3], ArrowLeft: [-3, 0], ArrowRight: [3, 0] };
                  const m = d[e.key];
                  if (!m) return;
                  e.preventDefault();
                  setPinned((pp) => ({ ...pp, [n.id]: { x: Math.min(96, Math.max(4, p.x + m[0])), y: Math.min(94, Math.max(6, p.y + m[1])) } }));
                }}
                className={`absolute top-0 left-0 rounded-full px-3 py-1.5 text-[0.7rem] font-semibold whitespace-nowrap ring-1 transition-[opacity,box-shadow,background-color] duration-300 sm:text-xs ${isActive ? 'z-10 bg-tech text-abyss shadow-[0_0_30px_rgb(129_140_248/0.7)] ring-tech' : related.has(n.id) && active ? 'bg-trade/20 text-silver-50 ring-trade/60' : 'bg-navy-800/90 text-silver-100 ring-white/15'} ${dim ? 'opacity-35' : 'opacity-100'}`}
                style={{ transform: `translate3d(${Math.min(size.w - 50, Math.max(50, (p.x * size.w) / 100))}px, ${Math.min(size.h - 18, Math.max(18, (p.y * size.h) / 100))}px, 0) translate(-50%, -50%)`, cursor: 'grab' }}
              >
                {n.label}
              </button>
            );
          })}
        </div>
        <div className="border-t border-line p-5 sm:p-6 lg:border-t-0 lg:border-l" aria-live="polite">
          {activeNode ? (
            <>
              <p className="text-xs text-mist">Selected</p>
              <p className="mt-1 font-display text-xl text-silver-50">{activeNode.label}</p>
              <p className="mt-2 text-sm leading-relaxed text-silver-400">{activeNode.blurb}</p>
              <p className="mt-4 text-xs text-mist">Connects with</p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {[...related].filter((x) => x !== activeNode.id).map((id) => (
                  <li key={id} className="rounded-full bg-trade/10 px-2.5 py-1 text-[0.7rem] text-trade ring-1 ring-trade/30">{NODES.find((n) => n.id === id)!.label}</li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <p className="font-display text-lg text-silver-50">One system, many parts</p>
              <p className="mt-2 text-sm leading-relaxed text-silver-400">Websites, apps, data, payments and AI work best when they are connected on purpose. Pick a node to see how it fits.</p>
              <p className="mt-4 text-xs text-mist">Examples of the technologies we work with; the stack is chosen per project.</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
