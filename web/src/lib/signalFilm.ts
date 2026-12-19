import { gsap, ScrollTrigger } from '../scripts/interactions';
import { prefersReducedMotion } from './motion';
import type { BokehHandle } from './bokehOverlay';

/**
 * Signal Engine: scroll-scrubbed 3D film on the home page.
 * - The video never plays by itself; scroll position sets the frame, forwards and backwards.
 * - The file is fetched whole into memory (blob URL) so seeking is instant; every frame is a keyframe.
 * - Phones get a lighter 480p file; download starts once the page has loaded, not when the section arrives.
 * - The video element never downloads by itself (preload none, no source), so the file is fetched only once.
 * - Live 3D light particles sit on top and react to the cursor and scroll (lib/bokehOverlay.ts).
 */
export function initSignalFilm(): void {
  const section = document.querySelector<HTMLElement>('[data-film]');
  if (!section) return;
  const video = section.querySelector<HTMLVideoElement>('[data-film-video]');
  const caps = Array.from(section.querySelectorAll<HTMLElement>('[data-film-cap]'));
  const fills = Array.from(section.querySelectorAll<HTMLElement>('[data-film-fill]'));
  const sticky = section.querySelector<HTMLElement>('[data-film-sticky]');
  const canvas = section.querySelector<HTMLCanvasElement>('[data-film-bokeh]');
  const reduce = prefersReducedMotion();
  const n = caps.length;
  let bokeh: BokehHandle | null = null;
  let current = 0, target = 0, shown = 0, ready = false, progress = 0, active = false, loaded = false;

  const showCap = (i: number) => {
    if (i === current) return;
    const prev = caps[current], next = caps[i], dir = i > current ? 1 : -1;
    current = i;
    caps.forEach((c, k) => c.setAttribute('aria-hidden', k === i ? 'false' : 'true'));
    if (reduce) { caps.forEach((c, k) => (c.style.opacity = k === i ? '1' : '0')); return; }
    gsap.to(prev, { autoAlpha: 0, y: -40 * dir, filter: 'blur(8px)', duration: 0.5, ease: 'power3.in', overwrite: true });
    gsap.fromTo(next, { autoAlpha: 0, y: 50 * dir, filter: 'blur(10px)' }, { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 0.9, ease: 'expo.out', delay: 0.25, overwrite: true });
    gsap.fromTo(next.children, { y: 24 * dir, autoAlpha: 0 }, { y: 0, autoAlpha: 1, stagger: 0.08, duration: 0.8, ease: 'expo.out', delay: 0.3 });
  };
  const update = (p: number) => {
    if (video && ready && video.duration) target = p * (video.duration - 0.05);
    showCap(Math.min(n - 1, Math.floor(p * n + 0.0001)));
    fills.forEach((f, i) => (f.style.transform = `scaleX(${Math.max(0, Math.min(1, p * n - i))})`));
  };

  ScrollTrigger.create({
    trigger: section, start: 'top top', end: 'bottom bottom',
    onUpdate: (self) => { progress = self.progress; update(progress); bokeh?.setProgress(progress); bokeh?.setVelocity(self.getVelocity()); },
  });
  if (!video) return;
  video.pause();

  const tick = () => {
    if (!active || !ready) return;
    const diff = target - shown;
    if (Math.abs(diff) > 0.001) { shown += reduce ? diff : diff * 0.12; if (!video.seeking) video.currentTime = shown; }
  };
  const pickSrc = () => {
    const small = window.matchMedia('(max-width: 767px)').matches || (navigator as any).connection?.saveData;
    return (small ? video.dataset.srcMobile : video.dataset.srcDesktop) || video.dataset.srcDesktop || '';
  };
  let loadStarted = false;
  const load = async () => {
    if (loadStarted) return;
    loadStarted = true;
    const src = pickSrc();
    if (!src) return;
    try { const res = await fetch(src); if (!res.ok) throw new Error(String(res.status)); video.src = URL.createObjectURL(await res.blob()); }
    catch { video.preload = 'auto'; video.src = src; }
    const onReady = () => { ready = true; video.pause(); update(progress); shown = target; video.currentTime = shown; };
    if (video.readyState >= 1) onReady(); else video.addEventListener('loadedmetadata', onReady, { once: true });
  };
  // Start the download early: right after the page finishes loading (idle), or as soon as the section nears, whichever is first.
  const early = () => { const ric = (window as any).requestIdleCallback; if (ric) ric(() => void load(), { timeout: 1500 }); else setTimeout(() => void load(), 300); };
  if (document.readyState === 'complete') early(); else window.addEventListener('load', early, { once: true });
  const io = new IntersectionObserver((entries) => {
    active = entries[0].isIntersecting;
    bokeh?.setActive(active);
    if (active && !loaded) {
      loaded = true;
      void load();
      if (canvas && sticky) import('./bokehOverlay').then(({ initBokehOverlay }) => { bokeh = initBokehOverlay(canvas, sticky, reduce); bokeh?.setProgress(progress); }).catch(() => {});
    }
  }, { rootMargin: '120% 0px 120% 0px' });
  io.observe(section);
  gsap.ticker.add(tick);
}
