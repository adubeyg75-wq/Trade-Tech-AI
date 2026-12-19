/**
 * Site-wide interaction layer (vanilla TS, loaded once from BaseLayout):
 *  - initSmoothScroll: Lenis smooth scroll driven by the GSAP ticker, wired to ScrollTrigger; anchor links.
 *  - initReveal:       reusable scroll-triggered reveal. Add data-reveal (optionally data-reveal-delay="0.1")
 *                      to any element; siblings revealed together are staggered.
 *  - initMagnetic:     data-magnetic elements lean toward the cursor (desktop only).
 *  - initTilt:         data-tilt elements tilt in 3D on hover (desktop only), data-tilt-max sets degrees.
 *  - initInView:     toggles .is-inview on [data-inview] elements while on screen (CSS illustrations).
 *  - initCursor:       custom cursor follower (fine pointer only), grows over interactive elements.
 *  - initCounters:     [data-count] count-up for non-performance figures only (M4).
 * Everything is skipped or made instant under prefers-reduced-motion. Only transform/opacity animate.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { isFinePointer, prefersReducedMotion } from '../lib/motion';

gsap.registerPlugin(ScrollTrigger);

let lenis: Lenis | null = null;

export function initSmoothScroll() {
  if (prefersReducedMotion()) return null;
  lenis = new Lenis({ lerp: 0.11, anchors: { offset: -88 }, stopInertiaOnNavigate: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis?.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
  // Pause smooth scroll while the mobile menu or preloader holds the page.
  const mo = new MutationObserver(() => {
    const locked = document.documentElement.classList.contains('menu-open') || document.documentElement.classList.contains('is-preloading');
    if (locked) lenis?.stop();
    else lenis?.start();
  });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  return lenis;
}

export function initReveal(root: ParentNode = document) {
  const els = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]:not([data-revealed])'));
  if (!els.length) return;
  if (prefersReducedMotion()) {
    els.forEach((el) => {
      el.dataset.revealed = '';
      gsap.set(el, { clearProps: 'all', opacity: 1 });
    });
    return;
  }
  ScrollTrigger.batch(els, {
    start: 'top 88%',
    once: true,
    onEnter: (batch) => {
      gsap.to(batch, {
        opacity: 1,
        y: 0,
        duration: 1,
        ease: 'expo.out',
        stagger: 0.09,
        delay: (_i: number, el: Element) => Number((el as HTMLElement).dataset.revealDelay ?? 0),
        onComplete() {
          (batch as HTMLElement[]).forEach((el) => (el.dataset.revealed = ''));
        },
      });
    },
  });
}

export function initMagnetic(root: ParentNode = document) {
  if (prefersReducedMotion() || !isFinePointer()) return;
  root.querySelectorAll<HTMLElement>('[data-magnetic]').forEach((el) => {
    if (el.dataset.magneticBound) return;
    el.dataset.magneticBound = '1';
    const strength = Number(el.dataset.magnetic || 0.35) || 0.35;
    const xTo = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'elastic.out(1, 0.45)' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'elastic.out(1, 0.45)' });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      xTo((e.clientX - (r.left + r.width / 2)) * strength);
      yTo((e.clientY - (r.top + r.height / 2)) * strength);
    });
    el.addEventListener('pointerleave', () => {
      xTo(0);
      yTo(0);
    });
  });
}

export function initTilt(root: ParentNode = document) {
  if (prefersReducedMotion() || !isFinePointer()) return;
  root.querySelectorAll<HTMLElement>('[data-tilt]').forEach((el) => {
    if (el.dataset.tiltBound) return;
    el.dataset.tiltBound = '1';
    const max = Number(el.dataset.tiltMax || 10);
    gsap.set(el, { transformPerspective: 700, transformStyle: 'preserve-3d' });
    const rx = gsap.quickTo(el, 'rotationX', { duration: 0.5, ease: 'power3.out' });
    const ry = gsap.quickTo(el, 'rotationY', { duration: 0.5, ease: 'power3.out' });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      ry(px * max * 2);
      rx(-py * max * 2);
      el.style.setProperty('--tilt-x', `${(px + 0.5) * 100}%`);
      el.style.setProperty('--tilt-y', `${(py + 0.5) * 100}%`);
    });
    el.addEventListener('pointerleave', () => {
      rx(0);
      ry(0);
    });
  });
}

export function initCursor() {
  if (prefersReducedMotion() || !isFinePointer()) return;
  const dot = document.createElement('div');
  const ring = document.createElement('div');
  dot.className = 'cursor-dot';
  ring.className = 'cursor-ring';
  dot.setAttribute('aria-hidden', 'true');
  ring.setAttribute('aria-hidden', 'true');
  document.body.append(ring, dot);
  document.documentElement.classList.add('has-custom-cursor');

  gsap.set([dot, ring], { xPercent: -50, yPercent: -50, opacity: 0 });
  const dx = gsap.quickTo(dot, 'x', { duration: 0.08, ease: 'power3' });
  const dy = gsap.quickTo(dot, 'y', { duration: 0.08, ease: 'power3' });
  const rx = gsap.quickTo(ring, 'x', { duration: 0.45, ease: 'power3' });
  const ry = gsap.quickTo(ring, 'y', { duration: 0.45, ease: 'power3' });
  let shown = false;

  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      if (!shown) {
        shown = true;
        gsap.set([dot, ring], { x: e.clientX, y: e.clientY });
        gsap.to([dot, ring], { opacity: 1, duration: 0.3 });
      }
      dx(e.clientX);
      dy(e.clientY);
      rx(e.clientX);
      ry(e.clientY);
      const interactive = (e.target as Element | null)?.closest('a, button, [data-tilt], [role="button"], input, textarea, select');
      ring.classList.toggle('is-active', !!interactive);
      dot.classList.toggle('is-active', !!interactive);
    },
    { passive: true },
  );
  document.addEventListener('pointerleave', () => {
    shown = false;
    gsap.to([dot, ring], { opacity: 0, duration: 0.2 });
  });
  window.addEventListener('pointerdown', () => ring.classList.add('is-down'));
  window.addEventListener('pointerup', () => ring.classList.remove('is-down'));
}

/**
 * initInView: toggles .is-inview on [data-inview] elements while they are on screen, so CSS-only
 * illustrations can start (and pause their loops) based on visibility. Under reduced motion the class is
 * set once so end states show without animating (the CSS also gates animations on motion preference).
 */
export function initInView(root: ParentNode = document) {
  const els = Array.from(root.querySelectorAll<HTMLElement>('[data-inview]'));
  if (!els.length) return;
  if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
    els.forEach((el) => el.classList.add('is-inview'));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => (e.target as HTMLElement).classList.toggle('is-inview', e.isIntersecting)),
    { rootMargin: '0px 0px -12% 0px' },
  );
  els.forEach((el) => io.observe(el));
}

/**
 * initCounters (M4): [data-count="5"] counts up from 0 when scrolled into view. ONLY for plain, non-performance
 * figures (how many steps, services or pillars there are) — never returns, prices or results.
 * The server-rendered HTML already shows the final number, so nothing is wrong without JS or with reduced motion.
 */
export function initCounters(root: ParentNode = document) {
  if (prefersReducedMotion()) return;
  root.querySelectorAll<HTMLElement>('[data-count]').forEach((el) => {
    const target = Number(el.dataset.count);
    if (!Number.isFinite(target)) return;
    const obj = { v: 0 };
    el.textContent = '0';
    ScrollTrigger.create({
      trigger: el,
      start: 'top 92%',
      once: true,
      onEnter: () =>
        gsap.to(obj, {
          v: target,
          duration: 1.4,
          ease: 'power3.out',
          onUpdate: () => (el.textContent = String(Math.round(obj.v))),
        }),
    });
  });
}

/** Initialise everything that is safe to run as soon as the DOM is parsed. */
export function initInteractions() {
  initSmoothScroll();
  initReveal();
  initInView();
  initCounters();
  initMagnetic();
  initTilt();
  initCursor();
  document.documentElement.classList.add('interactions-ready');
  // Fonts change line heights; re-measure trigger positions once they're in.
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
}

export { gsap, ScrollTrigger };
