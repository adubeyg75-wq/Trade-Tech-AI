import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bot, Send, User, RotateCcw } from 'lucide-react';
import { SIM_DISCLAIMER } from '../../lib/site';
import { useHydrated, usePrefersReducedMotion } from '../ui/primitives';

/**
 * Scripted copilot demo. There is NO AI here: replies are fixed strings, picked by chip or simple keywords,
 * "typed" out character by character. Screen readers get each reply once, when it is complete.
 */
interface Reply { text: string; card?: 'summary' | 'drawdown'; next: string[] }
const SCRIPT: Record<string, Reply> = {
  'Summarise today’s paper trades': {
    text: 'Here is a sample summary of a simulated paper session: three demo entries, two closed, one still open. Every trade stayed inside the example 1% risk rule and the daily loss limit was not reached.',
    card: 'summary',
    next: ['Why was a trade skipped?', 'Explain max drawdown'],
  },
  'Why was a trade skipped?': {
    text: 'In this example the entry signal fired, but the risk filter blocked it: the position size needed would have been larger than the limit you set. Guardrails run before any order, even in paper mode.',
    next: ['Explain max drawdown', 'Draft a follow-up for a new lead'],
  },
  'Explain max drawdown': {
    text: 'Max drawdown is the largest fall from a peak to a later low in an equity curve. It shows how deep a losing stretch got, which matters as much as how a strategy finished.',
    card: 'drawdown',
    next: ['Summarise today’s paper trades', 'Draft a follow-up for a new lead'],
  },
  'Draft a follow-up for a new lead': {
    text: 'Draft for your review: “Hi Priya, thanks for asking about a dashboard for your team. Could we book 20 minutes this week to understand what you track today?” (Sample name. Nothing is sent until a person approves it.)',
    next: ['Summarise today’s paper trades', 'Why was a trade skipped?'],
  },
};
const FALLBACK: Reply = {
  text: 'This is a scripted demo, so it only knows the suggested questions below. A real copilot would be built and connected for your own data and rules.',
  next: Object.keys(SCRIPT).slice(0, 3),
};
const START = Object.keys(SCRIPT).slice(0, 3);

function match(q: string): Reply {
  const t = q.toLowerCase();
  if (/summar|today|paper/.test(t)) return SCRIPT['Summarise today’s paper trades']!;
  if (/skip|block|why/.test(t)) return SCRIPT['Why was a trade skipped?']!;
  if (/drawdown|dd|loss/.test(t)) return SCRIPT['Explain max drawdown']!;
  if (/lead|follow|email|draft/.test(t)) return SCRIPT['Draft a follow-up for a new lead']!;
  return FALLBACK;
}

interface Msg { id: number; from: 'bot' | 'user'; text: string; card?: Reply['card']; done: boolean }

export default function CopilotChat() {
  const reduce = usePrefersReducedMotion();
  const hydrated = useHydrated();
  const [msgs, setMsgs] = useState<Msg[]>([{ id: 0, from: 'bot', text: 'Hi, I am a scripted copilot demo. Pick a question to see how a trading or business copilot could answer.', done: true }]);
  const [chips, setChips] = useState<string[]>(START);
  const [typing, setTyping] = useState(false);
  const [input, setInput] = useState('');
  const idRef = useRef(1);
  const scroller = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: reduce ? 'auto' : 'smooth' });
  }, [msgs, typing, reduce]);

  const ask = (q: string) => {
    if (typing || !q.trim()) return;
    const reply = SCRIPT[q] ?? match(q);
    const uid = idRef.current++;
    setMsgs((m) => [...m, { id: uid, from: 'user', text: q, done: true }]);
    setChips([]);
    setInput('');
    setTyping(true);
    timers.current.push(window.setTimeout(() => {
      setTyping(false);
      const bid = idRef.current++;
      if (reduce) {
        setMsgs((m) => [...m, { id: bid, from: 'bot', text: reply.text, card: reply.card, done: true }]);
        setChips(reply.next);
        return;
      }
      setMsgs((m) => [...m, { id: bid, from: 'bot', text: '', card: reply.card, done: false }]);
      const words = reply.text.split(/(\s+)/);
      let acc = '';
      words.forEach((w, i) => {
        timers.current.push(window.setTimeout(() => {
          acc += w;
          const done = i === words.length - 1;
          setMsgs((m) => m.map((x) => (x.id === bid ? { ...x, text: acc, done } : x)));
          if (done) setChips(reply.next);
        }, i * 28));
      });
    }, reduce ? 200 : 900));
  };

  const restart = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setTyping(false);
    setMsgs((m) => [m[0]!]);
    setChips(START);
  };

  return (
    <div className="card flex h-full flex-col p-0">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-xl text-silver-50" style={{ background: 'linear-gradient(135deg,#818cf8,#2dd4bf)' }}>
            <Bot className="size-5" aria-hidden />
          </span>
          <div>
            <p className="text-sm font-semibold text-silver-50">Copilot</p>
            <p className="text-[0.7rem] text-mist">Scripted demo · not a real AI</p>
          </div>
        </div>
        <button type="button" onClick={restart} className="rounded-full p-2 text-mist ring-1 ring-white/10 hover:text-silver-50" aria-label="Restart conversation">
          <RotateCcw className="size-3.5" aria-hidden />
        </button>
      </div>

      <div ref={scroller} className="h-[24rem] space-y-3 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5" role="log" aria-label="Copilot conversation" data-lenis-prevent>
        {msgs.map((m) => (
          <motion.div key={m.id} initial={reduce || !hydrated ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={`flex gap-2.5 ${m.from === 'user' ? 'flex-row-reverse' : ''}`}>
            <span className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-full ${m.from === 'user' ? 'bg-tech/20 text-tech' : 'bg-white/5 text-trade'}`} aria-hidden>
              {m.from === 'user' ? <User className="size-3.5" /> : <Bot className="size-3.5" />}
            </span>
            <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${m.from === 'user' ? 'rounded-tr-md bg-tech/20 text-silver-50' : 'rounded-tl-md bg-white/[0.05] text-silver-100'}`}>
              <span className="sr-only">{m.from === 'user' ? 'You said: ' : 'Copilot said: '}</span>
              {m.done ? m.text : <span aria-hidden>{m.text}<span className="ml-0.5 inline-block h-3.5 w-1.5 translate-y-0.5 animate-pulse bg-trade" /></span>}
              {m.card === 'summary' && m.done && (
                <div className="mt-3 rounded-xl bg-abyss/70 p-3 ring-1 ring-white/10">
                  <div className="flex items-center justify-between text-[0.7rem]"><span className="text-mist">Sample paper session</span><span className="rounded-full bg-data-700/15 px-2 py-0.5 font-semibold text-data-300">Simulated</span></div>
                  <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                    {[['Entries', '3'], ['Closed', '2'], ['Open', '1']].map(([k, v]) => (
                      <div key={k} className="rounded-lg bg-white/[0.04] py-1.5"><p className="num text-base text-silver-50">{v}</p><p className="text-[0.65rem] text-mist">{k}</p></div>
                    ))}
                  </div>
                  <p className="disclaimer mt-2">{SIM_DISCLAIMER}</p>
                </div>
              )}
              {m.card === 'drawdown' && m.done && (
                <div className="mt-3 rounded-xl bg-abyss/70 p-3 ring-1 ring-white/10">
                  <svg viewBox="0 0 240 70" className="w-full" role="img" aria-label="Illustration of a drawdown from a peak to a low">
                    <path d="M0,50 L40,30 L70,18 L100,40 L130,52 L160,34 L200,22 L240,14" fill="none" stroke="#5cb6ff" strokeWidth="2" />
                    <line x1="70" y1="18" x2="130" y2="18" stroke="#f0647a" strokeDasharray="3 3" />
                    <line x1="130" y1="18" x2="130" y2="52" stroke="#f0647a" strokeWidth="2" />
                    <text x="136" y="38" fill="#f0647a" fontSize="9">drawdown</text>
                  </svg>
                  <p className="disclaimer mt-1">Illustration only, not real data.</p>
                </div>
              )}
            </div>
          </motion.div>
        ))}
        <AnimatePresence>
          {typing && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-2.5" aria-label="Copilot is typing">
              <span className="grid size-7 place-items-center rounded-full bg-white/5 text-trade" aria-hidden><Bot className="size-3.5" /></span>
              <span className="flex gap-1 rounded-2xl rounded-tl-md bg-white/[0.05] px-3.5 py-3">
                {[0, 1, 2].map((i) => (
                  <motion.span key={i} className="size-1.5 rounded-full bg-silver-200" animate={reduce ? undefined : { y: [0, -4, 0], opacity: [0.4, 1, 0.4] }} transition={{ repeat: Infinity, duration: 0.9, delay: i * 0.15 }} />
                ))}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="border-t border-line px-4 py-3 sm:px-5">
        <div className="flex min-h-9 flex-wrap gap-2" aria-label="Suggested questions">
          <AnimatePresence initial={false}>
            {chips.map((c, i) => (
              <motion.button
                key={c}
                type="button"
                initial={reduce ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0, transition: { delay: reduce ? 0 : i * 0.06 } }}
                exit={{ opacity: 0 }}
                onClick={() => ask(c)}
                className="rounded-full bg-white/[0.04] px-3 py-1.5 text-xs text-silver-100 ring-1 ring-tech/35 transition-colors hover:bg-tech/15"
              >
                {c}
              </motion.button>
            ))}
          </AnimatePresence>
        </div>
        <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); ask(input); }}>
          <label htmlFor="cp-input" className="sr-only">Ask the demo copilot</label>
          <input id="cp-input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Or type a question (demo answers only)" className="min-w-0 flex-1 rounded-full bg-abyss/70 px-4 py-2 text-sm text-silver-50 ring-1 ring-white/10 placeholder:text-mist focus:ring-tech/60 focus:outline-none" />
          <button type="submit" disabled={typing} className="grid size-9 shrink-0 place-items-center rounded-full text-abyss disabled:opacity-50" style={{ background: 'linear-gradient(135deg,#818cf8,#2dd4bf)' }} aria-label="Send">
            <Send className="size-4" aria-hidden />
          </button>
        </form>
      </div>
    </div>
  );
}
