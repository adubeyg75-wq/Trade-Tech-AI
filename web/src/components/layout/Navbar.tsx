import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring } from 'motion/react';
import { Menu, X, ShieldAlert } from 'lucide-react';
import Logo from '../brand/Logo';
import { CTA, NAV_LINKS, navHref, withBase } from '../../lib/site';

const BANNER_H = 34; // px — risk banner height; header slides up by this once the page is scrolled

/**
 * `path` is the current page path. On the home page ('/') links are in-page anchors with a section spy;
 * on every other page they go to the deeper pages (M4) and the current page is marked aria-current="page".
 */
export default function Navbar({ path = '/' }: { path?: string }) {
  const isHome = path === '/';
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 30, mass: 0.3 });
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string>(() => (isHome ? '' : (NAV_LINKS.find((l) => l.page === path)?.href.slice(1) ?? '')));
  const menuBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Highlight the section currently in view (home page only).
  useEffect(() => {
    if (!isHome) return;
    const ids = ['hero', ...NAV_LINKS.map((l) => l.href.slice(1))];
    const els = ids.map((id) => document.getElementById(id)).filter((e): e is HTMLElement => !!e);
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id === 'hero' ? '' : e.target.id);
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [isHome]);

  // Mobile menu: lock scroll, close on Escape, return focus.
  useEffect(() => {
    if (!open) return;
    document.documentElement.classList.add('menu-open');
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => {
      document.documentElement.classList.remove('menu-open');
      window.removeEventListener('keydown', onKey);
      menuBtn.current?.focus();
    };
  }, [open]);

  return (
    <header
      className="site-header fixed inset-x-0 top-0 z-50 transition-transform duration-500 ease-[var(--ease-out-expo)]"
      style={{ transform: scrolled ? `translate3d(0, -${BANNER_H}px, 0)` : 'translate3d(0,0,0)' }}
    >
      {/* Risk banner (always visible at the top of the page) */}
      <div className="flex items-center justify-center gap-2 border-b border-line bg-navy-950/95 px-4 text-[0.72rem] text-silver-400 sm:text-xs" style={{ height: BANNER_H }}>
        <ShieldAlert aria-hidden className="size-3.5 shrink-0 text-gold-400" />
        <p className="truncate">
          <span className="sm:hidden">Figures are simulated. Trading carries risk.</span>
          <span className="hidden sm:inline">All charts and figures on this site are simulated. Trading involves risk of loss.</span>{' '}
          <a href="#risk" className="text-silver-100 underline decoration-gold-400/60 underline-offset-2 hover:text-gold-300">
            <span className="sm:hidden">Details</span>
            <span className="hidden sm:inline">Read the risk statement</span>
          </a>
        </p>
      </div>

      <div className="container-x pt-3">
        <nav
          aria-label="Primary"
          className={[
            'relative flex h-14 items-center justify-between gap-4 rounded-full pl-4 pr-2 transition-[background-color,box-shadow] duration-500',
            scrolled || open ? 'glass-strong shadow-[0_20px_50px_-20px_rgb(0_0_0/0.9)]' : 'border border-transparent',
          ].join(' ')}
        >
          <a href={isHome ? '#top' : withBase('/')} className="group flex items-center gap-2.5" aria-label={isHome ? 'Trade Tech AI, back to top' : 'Trade Tech AI home'}>
            <Logo idPrefix="nav" className="h-7 w-auto" title={null} />
            <span className="font-display text-[0.95rem] font-semibold tracking-tight text-silver-50">
              Trade Tech <span className="ink-gold">AI</span>
            </span>
          </a>

          <ul className="hidden items-center gap-1 lg:flex">
            {NAV_LINKS.map((l) => {
              const isActive = active === l.href.slice(1);
              return (
                <li key={l.href}>
                  <a
                    href={navHref(l, isHome)}
                    aria-current={isActive ? (isHome ? 'location' : 'page') : undefined}
                    className={[
                      'relative rounded-full px-3.5 py-2 text-sm font-medium transition-colors',
                      isActive ? 'text-silver-50' : 'text-silver-400 hover:text-silver-50',
                    ].join(' ')}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="nav-pill"
                        className="absolute inset-0 -z-10 rounded-full bg-white/[0.07] shadow-[inset_0_0_0_1px_rgb(212_216_222/0.14)]"
                        transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 32 }}
                      />
                    )}
                    {l.label}
                  </a>
                </li>
              );
            })}
          </ul>

          <div className="flex items-center gap-2">
            <a href={navHref(CTA, isHome)} className="btn btn-primary btn-sm hidden sm:inline-flex" data-magnetic>
              {CTA.label}
            </a>
            <button
              ref={menuBtn}
              type="button"
              className="grid size-10 place-items-center rounded-full text-silver-100 hover:bg-white/5 lg:hidden"
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? 'Close menu' : 'Open menu'}
              onClick={() => setOpen((o) => !o)}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={open ? 'x' : 'm'}
                  initial={reduce ? false : { rotate: -90, opacity: 0 }}
                  animate={{ rotate: 0, opacity: 1 }}
                  exit={reduce ? { opacity: 0 } : { rotate: 90, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  {open ? <X className="size-5" /> : <Menu className="size-5" />}
                </motion.span>
              </AnimatePresence>
            </button>
          </div>

          {/* scroll progress */}
          <motion.span
            aria-hidden
            className="pointer-events-none absolute inset-x-6 -bottom-px h-px origin-left"
            style={{ scaleX: progress, background: 'var(--gold-gradient)' }}
          />
        </nav>

        <AnimatePresence>
          {open && (
            <motion.div
              key="scrim"
              aria-hidden
              onClick={() => setOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-x-0 top-0 -z-10 h-[110dvh] bg-abyss/70 backdrop-blur-sm lg:hidden"
            />
          )}
          {open && (
            <motion.div
              id="mobile-menu"
              key="menu"
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="mt-2 origin-top overflow-hidden rounded-3xl border border-white/10 bg-navy-900/[0.97] p-3 shadow-[0_30px_80px_-20px_rgb(0_0_0/0.9)] lg:hidden"
            >
              <ul>
                {NAV_LINKS.map((l, i) => (
                  <motion.li
                    key={l.href}
                    initial={reduce ? false : { opacity: 0, x: -14 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: reduce ? 0 : 0.04 * i + 0.05, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <a
                      href={navHref(l, isHome)}
                      aria-current={!isHome && l.page === path ? 'page' : undefined}
                      onClick={() => setOpen(false)}
                      className="flex items-center justify-between rounded-2xl px-4 py-3.5 font-display text-lg text-silver-100 hover:bg-white/5"
                    >
                      {l.label}
                      <span aria-hidden className="h-px w-6 bg-silver-400/40" />
                    </a>
                  </motion.li>
                ))}
              </ul>
              <a href={navHref(CTA, isHome)} onClick={() => setOpen(false)} className="btn btn-primary mt-2 w-full">
                {CTA.label}
              </a>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
