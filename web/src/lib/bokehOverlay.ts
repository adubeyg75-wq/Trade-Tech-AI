/**
 * Live 3D light particles drawn over the scroll-scrubbed film (no WebGL library needed).
 * Each light has a 3D position; we project it with a simple perspective camera every frame.
 * - Cursor: the camera leans toward the mouse (near lights move more = depth parallax);
 *   lights near the cursor are pushed away, grow and glow.
 * - Scroll: lights swirl and rise with the film's camera, and burst a little on fast scrolls.
 * - Phones: fewer lights and a slow automatic drift instead of the cursor.
 */
export type BokehHandle = {
  setProgress: (p: number) => void;
  setVelocity: (v: number) => void;
  setActive: (on: boolean) => void;
  destroy: () => void;
};

type Light = { x: number; y: number; z: number; r: number; c: string; ox: number; oy: number };

const COLORS = ['45,212,191', '129,140,248', '244,194,61', '92,182,255', '235,238,245'];

export function initBokehOverlay(canvas: HTMLCanvasElement, host: HTMLElement, reduce: boolean): BokehHandle | null {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const mobile = window.matchMedia('(max-width: 768px)').matches;
  const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2);
  const N = mobile ? 110 : 240;

  const lights: Light[] = Array.from({ length: N }, () => {
    const a = Math.random() * Math.PI * 2;
    const rad = 1.5 + Math.random() * 8;
    const pick = Math.random();
    return {
      x: Math.cos(a) * rad, y: -4 + Math.random() * 8, z: Math.sin(a) * rad,
      r: Math.random(), c: COLORS[pick < 0.4 ? 0 : pick < 0.7 ? 1 : pick < 0.85 ? 2 : pick < 0.93 ? 3 : 4], ox: 0, oy: 0,
    };
  });

  // Pre-render one soft sprite per colour (fast drawImage instead of gradients per light).
  const sprites = new Map<string, HTMLCanvasElement>();
  for (const c of COLORS) {
    const s = document.createElement('canvas');
    s.width = s.height = 64;
    const g = s.getContext('2d')!;
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, `rgba(${c},0.95)`);
    gr.addColorStop(0.35, `rgba(${c},0.55)`);
    gr.addColorStop(0.8, `rgba(${c},0.12)`);
    gr.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    sprites.set(c, s);
  }

  let w = 1, h = 1;
  const setSize = () => {
    const r = host.getBoundingClientRect();
    w = Math.max(1, r.width); h = Math.max(1, r.height);
    canvas.width = Math.floor(w * dpr); canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  setSize();
  const ro = new ResizeObserver(setSize);
  ro.observe(host);

  let mx = -9999, my = -9999, mouseOn = 0, mouseAmt = 0;
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    const r = host.getBoundingClientRect();
    mx = e.clientX - r.left; my = e.clientY - r.top; mouseOn = 1;
  };
  const onLeave = () => { mouseOn = 0; };
  host.addEventListener('pointermove', onMove, { passive: true });
  host.addEventListener('pointerleave', onLeave);

  let scrollT = 0, scroll = 0, vel = 0, burst = 0, active = true, raf = 0, time = 0, last = performance.now();
  let leanX = 0, leanY = 0;

  const draw = () => {
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    const f = Math.min(w, h) * 1.1; // focal length in px
    const camZ = 9;
    const ang = scroll * 2.2;
    const cs = Math.cos(ang), sn = Math.sin(ang);
    for (const L of lights) {
      // float + scroll swirl + rise + burst
      let x = L.x + Math.cos(time * 0.35 + L.r * 20) * 0.25;
      let y = L.y + Math.sin(time * 0.5 + L.r * 30) * 0.3 + scroll * 3 * (L.r - 0.35);
      let z = L.z;
      const rx = x * cs - z * sn, rz = x * sn + z * cs;
      x = rx; z = rz;
      const len = Math.hypot(x, y, z) || 1;
      x += (x / len) * burst * (0.6 + L.r); y += (y / len) * burst * (0.6 + L.r); z += (z / len) * burst * (0.6 + L.r);
      const depth = camZ - z;
      if (depth < 0.5) continue;
      // camera lean (parallax): near lights shift more
      const px = w / 2 + ((x - leanX * 1.4) / depth) * f;
      const py = h / 2 - ((y - leanY * 0.9) / depth) * f;
      // cursor push and glow
      const dx = px - mx, dy = py - my;
      const dist = Math.hypot(dx, dy);
      const reach = Math.min(w, h) * 0.22;
      const hot = mouseAmt * Math.max(0, 1 - dist / reach);
      const tx = dist > 0 ? (dx / dist) * hot * reach * 0.45 : 0;
      const ty = dist > 0 ? (dy / dist) * hot * reach * 0.45 : 0;
      L.ox += (tx - L.ox) * 0.12; L.oy += (ty - L.oy) * 0.12;
      const blur = Math.min(1, Math.abs(depth - 9) / depth * 2);
      const size = (4 + 14 * L.r * L.r + blur * 26) * (9 / depth) * (1 + hot * 1.3);
      const alpha = (0.75 - 0.45 * blur) * (0.3 + 0.6 * L.r) * (0.75 + 0.25 * Math.sin(time * 1.7 + L.r * 50)) * (1 + hot * 1.6);
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.drawImage(sprites.get(L.c)!, px + L.ox - size / 2, py + L.oy - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  };

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!active) return;
    time += dt;
    scroll += (scrollT - scroll) * 0.08;
    burst += (Math.min(1, Math.abs(vel) / 3000) - burst) * 0.1;
    vel *= 0.9;
    mouseAmt += (mouseOn - mouseAmt) * 0.1;
    const tx = mouseOn ? (mx / w) * 2 - 1 : Math.sin(time * 0.2) * 0.3;
    const ty = mouseOn ? -((my / h) * 2 - 1) : Math.cos(time * 0.15) * 0.2;
    leanX += (tx - leanX) * 0.05; leanY += (ty - leanY) * 0.05;
    draw();
  };
  if (reduce) draw();
  else raf = requestAnimationFrame(frame);

  return {
    setProgress: (p) => { scrollT = p; if (reduce) { scroll = p; draw(); } },
    setVelocity: (v) => { vel = v; },
    setActive: (on) => { active = on; },
    destroy: () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerleave', onLeave);
    },
  };
}
