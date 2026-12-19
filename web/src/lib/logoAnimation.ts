import { gsap } from 'gsap';
import { prefersReducedMotion } from './motion';

/**
 * Logo intro: T draws in (silver outline, then fill), the gold swoosh sweeps in left-to-right,
 * the A rises, and the four blue bars grow one by one. Returns the timeline (or null when
 * reduced motion is on, in which case the logo is simply shown in its final state).
 */
export function playLogoIntro(svg: SVGSVGElement, opts: { speed?: number; delay?: number } = {}): gsap.core.Timeline | null {
  const { speed = 1, delay = 0 } = opts;
  const q = <T extends Element>(sel: string) => Array.from(svg.querySelectorAll<T>(sel));
  const root = svg.querySelector<SVGGElement>('[data-logo-root]');
  const tFill = q<SVGPolygonElement>('[data-logo-t-fill]');
  const tStroke = svg.querySelector<SVGGElement>('[data-logo-t-stroke]');
  const tStrokePolys = q<SVGPolygonElement>('[data-logo-t-stroke] polygon');
  const sweep = svg.querySelector<SVGRectElement>('[data-logo-sweep]');
  const arrow = svg.querySelector<SVGPolygonElement>('[data-logo-arrow]');
  const a = svg.querySelector<SVGPolygonElement>('[data-logo-a]');
  const bars = q<SVGRectElement>('[data-logo-bar]');

  if (!root) return null;
  if (prefersReducedMotion()) {
    gsap.set(root, { opacity: 1 });
    return null;
  }

  const lengths = tStrokePolys.map((p) => p.getTotalLength());
  const tl = gsap.timeline({ delay, defaults: { ease: 'expo.out' } });
  tl.timeScale(speed);

  tl.set(root, { opacity: 1 })
    .set(tFill, { opacity: 0 })
    .set(tStroke, { opacity: 1 })
    .set(tStrokePolys, { strokeDasharray: (i: number) => lengths[i], strokeDashoffset: (i: number) => lengths[i] })
    .set(sweep, { scaleX: 0, transformOrigin: '0% 50%' })
    .set(arrow, { opacity: 0, x: -24, y: 18 })
    .set(a, { opacity: 0, y: 70 })
    .set(bars, { scaleY: 0, transformOrigin: '50% 100%' });

  // 1. T draws in silver, then fills.
  tl.to(tStrokePolys, { strokeDashoffset: 0, duration: 0.7, ease: 'power2.inOut', stagger: 0.12 })
    .to(tFill, { opacity: 1, duration: 0.45, ease: 'power1.out' }, '-=0.2')
    .to(tStroke, { opacity: 0, duration: 0.4 }, '<0.1');
  // 2. Gold swoosh sweeps, arrowhead lands.
  tl.to(sweep, { scaleX: 1, duration: 0.8, ease: 'power3.inOut' }, '-=0.45')
    .to(arrow, { opacity: 1, x: 0, y: 0, duration: 0.5, ease: 'back.out(2)' }, '-=0.25');
  // 3. A rises.
  tl.to(a, { opacity: 1, y: 0, duration: 0.75 }, '-=0.7');
  // 4. Four blue bars grow one by one.
  tl.to(bars, { scaleY: 1, duration: 0.42, ease: 'back.out(2.2)', stagger: 0.11 }, '-=0.35');
  // Finish with one shimmer pass.
  tl.add(() => {
    svg.classList.add('is-shimmering');
    window.setTimeout(() => svg.classList.remove('is-shimmering'), 1200);
  });
  return tl;
}
