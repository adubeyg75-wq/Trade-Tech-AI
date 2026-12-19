import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bell, Check, Database, Filter, Play, Radio, RotateCcw, Sparkles, UserCheck, X } from 'lucide-react';
import { Switch, usePrefersReducedMotion } from '../ui/primitives';

/**
 * Interactive workflow builder demo: Trigger → Filter → (Human approval) → AI → Action → Log.
 * "Run" sends a data packet through the nodes; the optional approval step pauses for Approve / Reject.
 * Scenario toggle shows a failing risk check. Everything is scripted locally: no AI call, nothing is sent.
 */
type StepId = 'trigger' | 'filter' | 'approve' | 'ai' | 'action' | 'log';
const META: Record<StepId, { kind: string; title: string; Icon: typeof Radio }> = {
  trigger: { kind: 'Trigger', title: 'New signal', Icon: Radio },
  filter: { kind: 'Filter', title: 'Risk OK?', Icon: Filter },
  approve: { kind: 'Human', title: 'Approval', Icon: UserCheck },
  ai: { kind: 'AI', title: 'Summarise', Icon: Sparkles },
  action: { kind: 'Action', title: 'Send alert', Icon: Bell },
  log: { kind: 'Log', title: 'Save record', Icon: Database },
};
type Status = 'idle' | 'active' | 'done' | 'fail' | 'wait' | 'skip';
interface Line { id: number; text: string; tone: 'ok' | 'warn' | 'fail' | 'info' }

export default function WorkflowBuilder() {
  const reduce = usePrefersReducedMotion();
  const [approval, setApproval] = useState(true);
  const [riskFail, setRiskFail] = useState(false);
  const [status, setStatus] = useState<Partial<Record<StepId, Status>>>({});
  const [running, setRunning] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [packetAt, setPacketAt] = useState<number>(-1); // index of connector the packet is travelling
  const [log, setLog] = useState<Line[]>([]);
  const timers = useRef<number[]>([]);
  const lineId = useRef(0);
  const resume = useRef<((ok: boolean) => void) | null>(null);

  const steps: StepId[] = ['trigger', 'filter', ...(approval ? (['approve'] as StepId[]) : []), 'ai', 'action', 'log'];
  const STEP_MS = reduce ? 250 : 900;

  const wait = (ms: number) => new Promise<void>((r) => timers.current.push(window.setTimeout(r, ms)));
  const say = (text: string, tone: Line['tone'] = 'ok') => {
    lineId.current += 1;
    const id = lineId.current;
    setLog((l) => [...l, { id, text, tone }].slice(-7));
  };
  const set = (id: StepId, s: Status) => setStatus((st) => ({ ...st, [id]: s }));

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const reset = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    resume.current = null;
    setStatus({});
    setRunning(false);
    setWaiting(false);
    setPacketAt(-1);
    setLog([]);
  };

  const run = async () => {
    reset();
    setRunning(true);
    const seq = steps;
    const travel = async (i: number) => {
      setPacketAt(i);
      await wait(STEP_MS * 0.7);
      setPacketAt(-1);
    };
    for (let i = 0; i < seq.length; i++) {
      const id = seq[i]!;
      set(id, 'active');
      await wait(STEP_MS * 0.6);
      if (id === 'trigger') say('Signal received: demo strategy entry condition met (simulated)', 'info');
      if (id === 'filter') {
        if (riskFail) {
          set(id, 'fail');
          say('Risk check failed: position would exceed the 1% example limit. Flow stopped.', 'fail');
          seq.slice(i + 1).forEach((s) => set(s, 'skip'));
          await wait(STEP_MS * 0.4);
          set('log', 'done');
          say('Record saved: blocked by guardrail (demo)', 'warn');
          setRunning(false);
          return;
        }
        say('Risk check passed: size within the example limit', 'ok');
      }
      if (id === 'approve') {
        set(id, 'wait');
        setWaiting(true);
        say('Waiting for a person to approve…', 'warn');
        const ok = await new Promise<boolean>((r) => (resume.current = r));
        setWaiting(false);
        resume.current = null;
        if (!ok) {
          set(id, 'fail');
          say('Rejected by reviewer. No alert sent.', 'fail');
          seq.slice(i + 1, -1).forEach((s) => set(s, 'skip'));
          await wait(STEP_MS * 0.4);
          set('log', 'done');
          say('Record saved: rejected by human (demo)', 'warn');
          setRunning(false);
          return;
        }
        say('Approved by reviewer', 'ok');
      }
      if (id === 'ai') say('Summary drafted: “Entry signal on demo pair, risk within limits, paper mode.” (scripted)', 'info');
      if (id === 'action') say('Alert prepared for the team channel (demo: nothing is actually sent)', 'ok');
      if (id === 'log') say(`Record #${1000 + lineId.current} saved to the activity log (demo)`, 'ok');
      set(id, 'done');
      if (i < seq.length - 1) await travel(i);
    }
    setRunning(false);
  };

  const ring: Record<Status, string> = {
    idle: 'ring-white/10 bg-navy-800/70',
    active: 'ring-tech bg-tech/15 shadow-[0_0_30px_rgb(129_140_248/0.45)]',
    done: 'ring-trade/60 bg-trade/10',
    fail: 'ring-down/70 bg-down/10',
    wait: 'ring-gold-400/80 bg-gold-400/10 shadow-[0_0_30px_rgb(244_194_61/0.35)]',
    skip: 'ring-white/5 bg-navy-900/60 opacity-40',
  };

  return (
    <div className="card p-0">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
        <div>
          <p className="text-sm font-semibold text-silver-50">Workflow builder <span className="ml-1 rounded-full bg-white/5 px-2 py-0.5 text-[0.65rem] font-semibold text-silver-200 ring-1 ring-white/10">Demo</span></p>
          <p className="mt-0.5 text-xs text-mist">Scripted run in your browser. No AI call, no messages sent.</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <Switch label="Human approval step" checked={approval} onChange={(v) => { reset(); setApproval(v); }} tone="ai" />
          <Switch label="Make risk check fail" checked={riskFail} onChange={(v) => { reset(); setRiskFail(v); }} tone="danger" />
        </div>
      </div>

      <div className="p-5 sm:p-6">
        {/* Nodes */}
        <ol className="flex flex-col items-stretch gap-0 lg:flex-row lg:items-center" aria-label="Workflow steps">
          <AnimatePresence initial={false}>
            {steps.map((id, i) => {
              const m = META[id];
              const st = status[id] ?? 'idle';
              return (
                <motion.li
                  key={id}
                  layout={!reduce}
                  initial={reduce ? false : { opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 34 }}
                  className="flex flex-col items-stretch lg:flex-1 lg:flex-row lg:items-center"
                >
                  <div className={`relative flex items-center gap-3 rounded-2xl p-3 ring-1 transition-all duration-300 lg:w-full lg:flex-col lg:p-4 lg:text-center ${ring[st]}`} aria-current={st === 'active' ? 'step' : undefined}>
                    <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${id === 'approve' ? 'bg-gold-400/15 text-gold-300' : id === 'ai' ? 'text-silver-50' : 'bg-tech/15 text-tech'}`} style={id === 'ai' ? { background: 'linear-gradient(135deg,#818cf8,#2dd4bf)' } : undefined}>
                      <m.Icon className="size-5" aria-hidden />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[0.65rem] font-semibold text-mist">{m.kind}</span>
                      <span className="block text-sm font-semibold text-silver-50">{m.title}</span>
                    </span>
                    <span className="ml-auto lg:absolute lg:top-2 lg:right-2 lg:ml-0">
                      {st === 'done' && <Check className="size-4 text-trade" aria-label="done" />}
                      {st === 'fail' && <X className="size-4 text-down" aria-label="stopped" />}
                      {st === 'wait' && <span className="block size-2 animate-pulse rounded-full bg-gold-400" aria-label="waiting" />}
                    </span>
                  </div>
                  {i < steps.length - 1 && (
                    <div className="relative mx-auto h-8 w-0.5 bg-white/10 lg:mx-0 lg:h-0.5 lg:w-auto lg:min-w-6 lg:flex-1" aria-hidden>
                      <div className={`absolute inset-0 origin-top bg-gradient-to-b from-tech to-trade transition-transform duration-500 lg:origin-left lg:bg-gradient-to-r ${status[steps[i + 1]!] && status[steps[i + 1]!] !== 'skip' ? 'scale-100' : 'scale-0'}`} />
                      {packetAt === i && !reduce && (
                        <>
                          <motion.span className="absolute inset-0 hidden lg:block" initial={{ x: '0%' }} animate={{ x: '100%' }} transition={{ duration: (STEP_MS * 0.7) / 1000, ease: 'easeInOut' }}>
                            <span className="absolute -top-[5px] -left-1.5 size-3 rounded-full bg-gold-300 shadow-[0_0_14px_#f4c23d]" />
                          </motion.span>
                          <motion.span className="absolute inset-0 lg:hidden" initial={{ y: '0%' }} animate={{ y: '100%' }} transition={{ duration: (STEP_MS * 0.7) / 1000, ease: 'easeInOut' }}>
                            <span className="absolute -top-1.5 -left-[5px] size-3 rounded-full bg-gold-300 shadow-[0_0_14px_#f4c23d]" />
                          </motion.span>
                        </>
                      )}
                    </div>
                  )}
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ol>

        {/* Controls */}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button type="button" onClick={run} disabled={running} className="btn btn-primary btn-sm disabled:opacity-60">
            <Play className="size-4" aria-hidden /> {running ? 'Running…' : 'Run'}
          </button>
          <button type="button" onClick={reset} className="btn btn-ghost btn-sm">
            <RotateCcw className="size-3.5" aria-hidden /> Reset
          </button>
          <AnimatePresence>
            {waiting && (
              <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="flex flex-wrap items-center gap-2 rounded-full bg-gold-400/10 py-1 pr-1 pl-3 ring-1 ring-gold-400/40">
                <span className="text-xs font-semibold text-gold-100">Approve this alert?</span>
                <button type="button" className="rounded-full bg-trade px-3 py-1 text-xs font-semibold text-abyss" onClick={() => resume.current?.(true)}>Approve</button>
                <button type="button" className="rounded-full bg-down px-3 py-1 text-xs font-semibold text-abyss" onClick={() => resume.current?.(false)}>Reject</button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Run log */}
        <div className="mt-5 rounded-2xl bg-abyss/70 p-4 ring-1 ring-white/5">
          <p className="text-[0.68rem] font-semibold text-mist">Run log (demo)</p>
          <ol className="num mt-2 min-h-[7.5rem] space-y-1 text-[0.75rem] leading-relaxed" aria-live="polite">
            {!log.length && <li className="text-mist">Press Run to send a simulated signal through the workflow.</li>}
            <AnimatePresence initial={false}>
              {log.map((l) => (
                <motion.li key={l.id} initial={reduce ? false : { opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} className={l.tone === 'fail' ? 'text-down' : l.tone === 'warn' ? 'text-gold-300' : l.tone === 'info' ? 'text-data-300' : 'text-silver-200'}>
                  › {l.text}
                </motion.li>
              ))}
            </AnimatePresence>
          </ol>
        </div>
      </div>
    </div>
  );
}
