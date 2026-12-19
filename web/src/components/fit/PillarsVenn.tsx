import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { usePrefersReducedMotion, useOnScreen } from '../ui/primitives';

/**
 * "Three pillars, one system": interactive Venn. Hover, tap or use the buttons to pick a pillar or an overlap;
 * the matching region lights up and the panel explains how those pillars work together.
 * Examples drawn from the brand overview (section 4).
 */
type Key = 'trade' | 'tech' | 'ai' | 'trade-tech' | 'tech-ai' | 'trade-ai' | 'all';
const INFO: Record<Key, { title: string; text: string; parts: ('trade' | 'tech' | 'ai')[] }> = {
  trade: { title: 'Trade', text: 'The market use case: strategies, testing, paper trading, risk controls and monitoring.', parts: ['trade'] },
  tech: { title: 'Tech', text: 'The digital layer: websites, apps, dashboards and the integrations that join them.', parts: ['tech'] },
  ai: { title: 'AI', text: 'The intelligence and automation layer: copilots, agents, chatbots and workflows.', parts: ['ai'] },
  'trade-tech': { title: 'Trade + Tech', text: 'A trading dashboard and the software behind a rules-based strategy, with risk controls built in.', parts: ['trade', 'tech'] },
  'tech-ai': { title: 'Tech + AI', text: 'Business tools with an assistant inside: chatbots on your site, agents that draft follow-ups, automated workflows.', parts: ['tech', 'ai'] },
  'trade-ai': { title: 'Trade + AI', text: 'A trading copilot that summarises activity, explains trades and sends alerts, with people approving actions.', parts: ['trade', 'ai'] },
  all: { title: 'One system', text: 'A trader or business gets the dashboard (Tech), the rules and monitoring (Trade) and an assistant that summarises and alerts (AI), designed to work together.', parts: ['trade', 'tech', 'ai'] },
};
const ORDER: Key[] = ['all', 'trade', 'tech', 'ai', 'trade-tech', 'tech-ai', 'trade-ai'];
const C = {
  trade: { cx: 150, cy: 120, color: '#2dd4bf' },
  tech: { cx: 250, cy: 120, color: '#818cf8' },
  ai: { cx: 200, cy: 205, color: 'url(#venn-ai)' },
};
const R = 82;

export default function PillarsVenn() {
  const reduce = usePrefersReducedMotion();
  const [ref, onScreen] = useOnScreen<HTMLDivElement>();
  const [sel, setSel] = useState<Key>('all');
  const info = INFO[sel];
  const lit = (p: 'trade' | 'tech' | 'ai') => info.parts.includes(p);
  const float = !reduce && onScreen;

  return (
    <div ref={ref} className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[1.1fr_0.9fr]">
      <div className="relative mx-auto w-full max-w-[30rem]">
        <svg viewBox="0 0 400 310" className="w-full overflow-visible" role="img" aria-label={`Venn diagram of Trade, Tech and AI. Selected: ${info.title}`}>
          <defs>
            <linearGradient id="venn-ai" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#818cf8" />
              <stop offset="1" stopColor="#2dd4bf" />
            </linearGradient>
            <filter id="venn-glow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="8" />
            </filter>
          </defs>
          {/* orbit ring */}
          <motion.g animate={float ? { rotate: 360 } : { rotate: 0 }} transition={{ repeat: Infinity, duration: 60, ease: 'linear' }}>
            <circle cx="200" cy="150" r="150" fill="none" stroke="rgb(148 163 184 / .14)" strokeDasharray="2 7" />
            <circle cx="200" cy="0" r="4" fill="#f4c23d" />
            <circle cx="70" cy="225" r="3" fill="#5cb6ff" />
          </motion.g>
          {(Object.keys(C) as (keyof typeof C)[]).map((k, i) => (
            <motion.g
              key={k}
              animate={float ? { y: [0, i === 2 ? -5 : 5, 0] } : { y: 0 }}
              transition={{ repeat: Infinity, duration: 5 + i, ease: 'easeInOut' }}
            >
              <circle cx={C[k].cx} cy={C[k].cy} r={R} fill={C[k].color} opacity={lit(k) ? 0.35 : 0.1} filter="url(#venn-glow)" style={{ transition: 'opacity .5s' }} />
              <circle
                cx={C[k].cx}
                cy={C[k].cy}
                r={R}
                fill={C[k].color}
                fillOpacity={lit(k) ? 0.22 : 0.06}
                stroke={C[k].color}
                strokeOpacity={lit(k) ? 1 : 0.4}
                strokeWidth={lit(k) ? 2.5 : 1.5}
                style={{ transition: 'fill-opacity .5s, stroke-opacity .5s', cursor: 'pointer', mixBlendMode: 'screen' }}
                onMouseEnter={() => setSel(k)}
                onClick={() => setSel(k)}
              />
            </motion.g>
          ))}
          {/* labels */}
          <text x="105" y="105" fill="#eef0f3" fontSize="15" fontWeight="600" fontFamily="var(--font-display)" pointerEvents="none">Trade</text>
          <text x="260" y="105" fill="#eef0f3" fontSize="15" fontWeight="600" fontFamily="var(--font-display)" pointerEvents="none">Tech</text>
          <text x="186" y="260" fill="#eef0f3" fontSize="15" fontWeight="600" fontFamily="var(--font-display)" pointerEvents="none">AI</text>
          {/* centre: the system */}
          <g style={{ cursor: 'pointer' }} onMouseEnter={() => setSel('all')} onClick={() => setSel('all')}>
            <motion.circle cx="200" cy="150" r="20" fill="#f4c23d" fillOpacity={sel === 'all' ? 0.25 : 0.1} animate={float ? { r: [18, 24, 18] } : { r: 20 }} transition={{ repeat: Infinity, duration: 2.6 }} />
            <circle cx="200" cy="150" r="7" fill="#f4c23d" />
          </g>
        </svg>
      </div>

      <div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Choose a pillar or overlap">
          {ORDER.map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={sel === k}
              onClick={() => setSel(k)}
              onFocus={() => setSel(k)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition-colors ${sel === k ? 'bg-gold-400 text-abyss ring-gold-400' : 'bg-white/[0.03] text-silver-200 ring-white/10 hover:ring-gold-400/40'}`}
            >
              {INFO[k].title}
            </button>
          ))}
        </div>
        <div className="card mt-5 min-h-[11rem]" aria-live="polite">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={sel} initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }} transition={{ duration: 0.3 }}>
              <div className="flex gap-1.5">
                {info.parts.map((p) => (
                  <span key={p} className={`h-1.5 w-8 rounded-full ${p === 'trade' ? 'bg-trade' : p === 'tech' ? 'bg-tech' : ''}`} style={p === 'ai' ? { background: 'linear-gradient(90deg,#818cf8,#2dd4bf)' } : undefined} />
                ))}
              </div>
              <p className="mt-4 font-display text-2xl text-silver-50">{info.title}</p>
              <p className="mt-2 leading-relaxed text-silver-400">{info.text}</p>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
