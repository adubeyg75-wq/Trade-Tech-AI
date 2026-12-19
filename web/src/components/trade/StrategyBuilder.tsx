import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, Reorder, useDragControls } from 'motion/react';
import { GripVertical, Sparkles, TrendingUp, Zap, Scale, ShieldCheck, LogOut, Wand2 } from 'lucide-react';
import { PRESETS, parseStrategy, type BlockKind, type RuleBlock } from '../../lib/strategyParser';
import { Switch, usePrefersReducedMotion } from '../ui/primitives';

const ICON: Record<BlockKind, typeof TrendingUp> = { trend: TrendingUp, trigger: Zap, size: Scale, exit: LogOut, guard: ShieldCheck };
const LABEL: Record<BlockKind, string> = { trend: 'IF', trigger: 'AND', size: 'SIZE', exit: 'EXIT', guard: 'GUARD' };

function Block({ b, onToggle, reduce }: { b: RuleBlock; onToggle: (id: string) => void; reduce: boolean }) {
  const controls = useDragControls();
  const Icon = ICON[b.kind];
  return (
    <Reorder.Item
      value={b}
      dragListener={false}
      dragControls={controls}
      initial={reduce ? false : { opacity: 0, y: 18, scale: 0.96 }}
      animate={{ opacity: b.enabled ? 1 : 0.45, y: 0, scale: 1 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, x: -24, transition: { duration: 0.2 } }}
      whileDrag={{ scale: 1.03, boxShadow: '0 20px 50px -20px rgb(45 212 191 / 0.55)' }}
      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
      className="relative flex items-center gap-3 rounded-2xl bg-navy-800/80 p-3 ring-1 ring-white/10"
    >
      <button
        type="button"
        aria-label={`Drag to reorder ${b.title}`}
        onPointerDown={(e) => controls.start(e)}
        className="touch-none rounded-lg p-1 text-mist hover:text-silver-100"
        style={{ cursor: 'grab' }}
      >
        <GripVertical className="size-4" aria-hidden />
      </button>
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-trade/12 text-trade ring-1 ring-trade/30">
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-sm font-semibold text-silver-50">
          <span className="num rounded bg-white/5 px-1.5 py-0.5 text-[0.62rem] text-trade">{LABEL[b.kind]}</span>
          {b.title}
        </p>
        <p className="mt-0.5 line-clamp-2 text-xs text-silver-400">{b.detail}</p>
      </div>
      <Switch size="sm" hideLabel checked={b.enabled} onChange={() => onToggle(b.id)} label={`${b.enabled ? 'Disable' : 'Enable'} ${b.title}`} />
    </Reorder.Item>
  );
}

export default function StrategyBuilder() {
  const reduce = usePrefersReducedMotion();
  const [text, setText] = useState<string>(PRESETS[0]);
  const [blocks, setBlocks] = useState<RuleBlock[]>(() => parseStrategy(PRESETS[0]));
  const [phase, setPhase] = useState<'idle' | 'typing' | 'parsing'>('idle');
  const timers = useRef<number[]>([]);

  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };
  useEffect(() => clear, []);

  const build = (src: string) => {
    clear();
    setPhase('parsing');
    setBlocks([]);
    timers.current.push(window.setTimeout(() => {
      setBlocks(parseStrategy(src));
      setPhase('idle');
    }, reduce ? 0 : 650));
  };

  const pick = (p: string) => {
    clear();
    if (reduce) {
      setText(p);
      build(p);
      return;
    }
    setPhase('typing');
    setText('');
    [...p].forEach((_, i) => {
      timers.current.push(window.setTimeout(() => setText(p.slice(0, i + 1)), 18 * i));
    });
    timers.current.push(window.setTimeout(() => build(p), 18 * p.length + 150));
  };

  const toggle = (id: string) => setBlocks((bs) => bs.map((b) => (b.id === id ? { ...b, enabled: !b.enabled } : b)));
  const active = blocks.filter((b) => b.enabled);
  const conds = active.filter((b) => b.kind === 'trend' || b.kind === 'trigger').map((b) => b.code);
  const rest = active.filter((b) => b.kind !== 'trend' && b.kind !== 'trigger');

  return (
    <div className="card relative overflow-hidden p-0">
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.1fr]">
        {/* Input side */}
        <div className="border-b border-line p-5 sm:p-6 lg:border-r lg:border-b-0">
          <p className="flex items-center gap-2 text-sm font-semibold text-silver-50">
            <Wand2 className="size-4 text-trade" aria-hidden /> Describe a strategy
          </p>
          <p className="mt-1 text-xs text-mist">Demo: keyword matching in your browser turns words into example rule blocks. No AI, no orders.</p>
          <form
            className="mt-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim()) build(text);
            }}
          >
            <label htmlFor="sb-input" className="sr-only">Strategy in plain language</label>
            <textarea
              id="sb-input"
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="w-full resize-none rounded-2xl bg-abyss/70 p-4 text-[0.95rem] leading-relaxed text-silver-50 ring-1 ring-white/10 placeholder:text-mist focus:ring-trade/60 focus:outline-none"
              placeholder="e.g. Buy dips in an uptrend, risk 1% per trade"
            />
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button type="submit" className="btn btn-sm text-abyss" style={{ background: 'linear-gradient(110deg,#5eead4,#2dd4bf)' }} disabled={phase !== 'idle'}>
                <Sparkles className="size-4" aria-hidden /> Build rules
              </button>
              <span className="text-xs text-mist" aria-live="polite">
                {phase === 'typing' ? 'Typing…' : phase === 'parsing' ? 'Turning words into rules…' : `${active.length} of ${blocks.length} rules on`}
              </span>
            </div>
          </form>
          <p className="mt-6 text-xs font-medium text-silver-400">Or pick an example</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <li key={p}>
                <button
                  type="button"
                  onClick={() => pick(p)}
                  className={`rounded-full px-3 py-1.5 text-left text-xs ring-1 transition-colors ${text === p ? 'bg-trade/15 text-silver-50 ring-trade/50' : 'bg-white/[0.03] text-silver-200 ring-white/10 hover:ring-trade/40'}`}
                >
                  {p}
                </button>
              </li>
            ))}
          </ul>
          {/* compiled preview */}
          <div className="mt-6 rounded-2xl bg-abyss/80 p-4 ring-1 ring-white/5" aria-label="Rules as pseudo-code">
            <p className="text-[0.68rem] font-semibold text-mist">Rules preview (pseudo-code)</p>
            <pre className="num mt-2 overflow-x-auto text-[0.75rem] leading-6 whitespace-pre-wrap text-silver-200">
              <span className="text-trade">WHEN </span>
              {conds.length ? conds.join(' AND ') : <span className="text-mist">no entry rule on</span>}
              {'\n'}
              {rest.map((b) => (
                <span key={b.id}>
                  <span className="text-tech">{LABEL[b.kind].padEnd(5, ' ')}</span> {b.code}
                  {'\n'}
                </span>
              ))}
            </pre>
          </div>
        </div>

        {/* Blocks side */}
        <div className="relative p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-silver-50">Rule blocks</p>
            <p className="text-xs text-mist">Drag the handle to reorder · switch to toggle</p>
          </div>
          <div className="relative mt-4 min-h-[22rem]">
            {phase !== 'idle' && (
              <div className="absolute inset-0 grid place-items-center" aria-hidden>
                <div className="flex gap-1.5">
                  {[0, 1, 2].map((i) => (
                    <motion.span
                      key={i}
                      className="size-2 rounded-full bg-trade"
                      animate={reduce ? undefined : { y: [0, -8, 0], opacity: [0.4, 1, 0.4] }}
                      transition={{ repeat: Infinity, duration: 0.9, delay: i * 0.15 }}
                    />
                  ))}
                </div>
              </div>
            )}
            <Reorder.Group axis="y" values={blocks} onReorder={setBlocks} className="space-y-2.5" aria-label="Rule blocks, reorderable">
              <AnimatePresence initial={false}>
                {blocks.map((b) => (
                  <Block key={b.id} b={b} onToggle={toggle} reduce={reduce} />
                ))}
              </AnimatePresence>
            </Reorder.Group>
          </div>
          <p className="mt-4 text-xs text-mist">Example rules for illustration, not a recommended strategy.</p>
        </div>
      </div>
    </div>
  );
}
