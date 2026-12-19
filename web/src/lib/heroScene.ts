/**
 * Hero background scene (canvas 2D, no dependencies).
 *  - A live-generating SIMULATED candlestick stream (random walk, not market data) scrolling right-to-left,
 *    with a gold moving-average line, laid along a gentle diagonal that echoes the logo swoosh.
 *  - A drifting node network; nodes near the cursor brighten, lean toward it and link to it in gold.
 *  - Parallax: the network and candle layers shift by different amounts with the cursor and with scroll.
 * Pauses when off-screen or when the tab is hidden; draws one static frame under reduced motion.
 */

type Candle = { o: number; h: number; l: number; c: number };
type Node = { x: number; y: number; vx: number; vy: number; r: number; tw: number };

const COLORS = {
  up: [92, 182, 255] as const, // logo blue (light)
  upDeep: [22, 99, 214] as const, // logo blue (deep)
  down: [154, 161, 171] as const, // logo silver (dim)
  gold: [244, 194, 61] as const,
  node: [212, 216, 222] as const,
};
const rgba = (c: readonly [number, number, number], a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

export interface HeroSceneOptions {
  reducedMotion: boolean;
}

export class HeroScene {
  private ctx: CanvasRenderingContext2D;
  private w = 0;
  private h = 0;
  private dpr = 1;
  private raf = 0;
  private running = false;
  private visible = true;
  private last = 0;

  private candles: Candle[] = [];
  private spacing = 14;
  private shift = 0; // px scrolled within the current candle period
  private period = 0.62; // seconds per new candle
  private price = 100;

  private nodes: Node[] = [];
  private pointer = { x: -9999, y: -9999, tx: -9999, ty: -9999, active: false };
  private par = { x: 0, y: 0, tx: 0, ty: 0 };
  private scrollY = 0;

  private io?: IntersectionObserver;
  private ro?: ResizeObserver;
  private cleanup: (() => void)[] = [];

  constructor(private canvas: HTMLCanvasElement, private opts: HeroSceneOptions) {
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) throw new Error('Canvas 2D not supported');
    this.ctx = ctx;
    this.resize();
    this.seed();
    this.bind();
    if (opts.reducedMotion) this.draw(0);
    else this.start();
  }

  /* ---------------- setup ---------------- */

  private resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = Math.max(1, Math.round(rect.width));
    this.h = Math.max(1, Math.round(rect.height));
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.spacing = this.w < 640 ? 11 : 15;
  }

  private seed() {
    const need = Math.ceil(this.w / this.spacing) + 4;
    this.candles = [];
    this.price = 100;
    for (let i = 0; i < need; i++) this.candles.push(this.nextCandle());

    const count = Math.round(Math.min(90, Math.max(28, (this.w * this.h) / 16000)));
    this.nodes = Array.from({ length: count }, () => ({
      x: Math.random() * this.w,
      y: Math.random() * this.h,
      vx: (Math.random() - 0.5) * 12,
      vy: (Math.random() - 0.5) * 12,
      r: Math.random() * 1.4 + 0.6,
      tw: Math.random() * Math.PI * 2,
    }));
  }

  /** Mean-reverting random walk: neutral, illustrative movement only. */
  private nextCandle(): Candle {
    const o = this.price;
    const pull = (100 - o) * 0.04;
    const c = o + pull + (Math.random() - 0.5) * 2.6;
    const h = Math.max(o, c) + Math.random() * 1.1;
    const l = Math.min(o, c) - Math.random() * 1.1;
    this.price = c;
    return { o, h, l, c };
  }

  private bind() {
    const onMove = (e: PointerEvent) => {
      const r = this.canvas.getBoundingClientRect();
      this.pointer.tx = e.clientX - r.left;
      this.pointer.ty = e.clientY - r.top;
      this.pointer.active = e.pointerType === 'mouse' || e.pointerType === 'pen';
      this.par.tx = (e.clientX / window.innerWidth - 0.5) * 2;
      this.par.ty = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    const onLeave = () => {
      this.pointer.active = false;
      this.par.tx = 0;
      this.par.ty = 0;
    };
    const onScroll = () => (this.scrollY = window.scrollY);
    const onVis = () => this.sync();

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVis);
    this.cleanup.push(
      () => window.removeEventListener('pointermove', onMove),
      () => document.removeEventListener('pointerleave', onLeave),
      () => window.removeEventListener('scroll', onScroll),
      () => document.removeEventListener('visibilitychange', onVis),
    );

    this.ro = new ResizeObserver(() => {
      this.resize();
      this.seed();
      if (this.opts.reducedMotion) this.draw(0);
    });
    this.ro.observe(this.canvas);

    this.io = new IntersectionObserver(([entry]) => {
      this.visible = !!entry?.isIntersecting;
      this.sync();
    });
    this.io.observe(this.canvas);
  }

  private sync() {
    if (this.opts.reducedMotion) return;
    const shouldRun = this.visible && document.visibilityState === 'visible';
    if (shouldRun && !this.running) this.start();
    else if (!shouldRun && this.running) this.stop();
  }

  private start() {
    this.running = true;
    this.last = performance.now();
    const loop = (t: number) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (t - this.last) / 1000);
      this.last = t;
      this.update(dt);
      this.draw(t / 1000);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  private stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  destroy() {
    this.stop();
    this.io?.disconnect();
    this.ro?.disconnect();
    this.cleanup.forEach((f) => f());
  }

  /* ---------------- simulation ---------------- */

  private update(dt: number) {
    // candles scroll continuously; a new one is born every `period` seconds
    this.shift += (this.spacing / this.period) * dt;
    while (this.shift >= this.spacing) {
      this.shift -= this.spacing;
      this.candles.shift();
      this.candles.push(this.nextCandle());
    }
    // live tick on the newest candle
    const live = this.candles[this.candles.length - 1];
    if (live) {
      live.c += (Math.random() - 0.5) * 0.35;
      live.h = Math.max(live.h, live.c);
      live.l = Math.min(live.l, live.c);
    }

    // ease pointer + parallax
    const k = 1 - Math.pow(0.001, dt);
    if (this.pointer.tx > -9000) {
      if (this.pointer.x < -9000) {
        this.pointer.x = this.pointer.tx;
        this.pointer.y = this.pointer.ty;
      }
      const pk = Math.min(1, k * 2.5);
      this.pointer.x += (this.pointer.tx - this.pointer.x) * pk;
      this.pointer.y += (this.pointer.ty - this.pointer.y) * pk;
    }
    this.par.x += (this.par.tx - this.par.x) * k * 0.6;
    this.par.y += (this.par.ty - this.par.y) * k * 0.6;

    // nodes drift, wrap, and lean toward the cursor
    const { x: px, y: py, active } = this.pointer;
    for (const n of this.nodes) {
      if (active) {
        const dx = px - n.x;
        const dy = py - n.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 160 * 160 && d2 > 1) {
          const f = (1 - Math.sqrt(d2) / 160) * 26;
          n.vx += (dx / Math.sqrt(d2)) * f * dt;
          n.vy += (dy / Math.sqrt(d2)) * f * dt;
        }
      }
      n.vx *= 0.985;
      n.vy *= 0.985;
      // keep a minimum drift so the field never freezes
      if (Math.abs(n.vx) < 2) n.vx += (Math.random() - 0.5) * 0.6;
      if (Math.abs(n.vy) < 2) n.vy += (Math.random() - 0.5) * 0.6;
      n.x += n.vx * dt;
      n.y += n.vy * dt;
      if (n.x < -20) n.x = this.w + 20;
      if (n.x > this.w + 20) n.x = -20;
      if (n.y < -20) n.y = this.h + 20;
      if (n.y > this.h + 20) n.y = -20;
    }
  }

  /* ---------------- render ---------------- */

  private draw(time: number) {
    const { ctx, w, h } = this;
    ctx.clearRect(0, 0, w, h);
    const scrollPar = Math.min(this.scrollY, h) * 0.15;

    // --- network (far layer, moves more with cursor) ---
    ctx.save();
    ctx.translate(this.par.x * -18, this.par.y * -12 - scrollPar * 0.6);
    const linkDist = w < 640 ? 90 : 130;
    const { x: px, y: py, active } = this.pointer;
    const pxs = px + this.par.x * 18;
    const pys = py + this.par.y * 12 + scrollPar * 0.6;
    for (let i = 0; i < this.nodes.length; i++) {
      const a = this.nodes[i]!;
      for (let j = i + 1; j < this.nodes.length; j++) {
        const b = this.nodes[j]!;
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const d = Math.hypot(dx, dy);
        if (d < linkDist) {
          ctx.strokeStyle = rgba(COLORS.node, (1 - d / linkDist) * 0.13);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
      let glow = 0;
      if (active) {
        const d = Math.hypot(a.x - pxs, a.y - pys);
        if (d < 170) {
          glow = 1 - d / 170;
          ctx.strokeStyle = rgba(COLORS.gold, glow * 0.45);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(pxs, pys);
          ctx.stroke();
        }
      }
      const twinkle = 0.35 + 0.25 * Math.sin(time * 1.6 + a.tw);
      ctx.fillStyle = glow > 0 ? rgba(COLORS.gold, Math.min(1, twinkle + glow)) : rgba(COLORS.node, twinkle);
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.r + glow * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // --- candles (near layer) ---
    ctx.save();
    ctx.translate(this.par.x * -8, this.par.y * -6 - scrollPar);
    let lo = Infinity;
    let hi = -Infinity;
    for (const c of this.candles) {
      if (c.l < lo) lo = c.l;
      if (c.h > hi) hi = c.h;
    }
    const range = Math.max(4, hi - lo);
    const bandTop = h * (w < 640 ? 0.58 : 0.42);
    const bandH = h * (w < 640 ? 0.26 : 0.34);
    const slope = h * 0.1; // diagonal lift toward the right, like the swoosh
    const yOf = (v: number, x: number) => bandTop + (1 - (v - lo) / range) * bandH + (1 - x / w) * slope;
    const bodyW = Math.max(3, this.spacing * 0.52);
    const n = this.candles.length;
    const maPts: [number, number][] = [];
    let maSum = 0;
    const maLen = 9;

    for (let i = 0; i < n; i++) {
      const c = this.candles[i]!;
      const x = i * this.spacing - this.shift;
      // fade candles in from the left so the headline stays readable
      const fadeStart = w < 1024 ? 0.05 : 0.3;
      const edge = Math.min(1, Math.max(0, (x - w * fadeStart) / (w * 0.4)));
      const alpha = 0.06 + edge * 0.84;
      const up = c.c >= c.o;
      const col = up ? COLORS.up : COLORS.down;
      ctx.strokeStyle = rgba(col, alpha * 0.8);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, yOf(c.h, x));
      ctx.lineTo(x, yOf(c.l, x));
      ctx.stroke();
      const yo = yOf(c.o, x);
      const yc = yOf(c.c, x);
      const top = Math.min(yo, yc);
      const bh = Math.max(1.5, Math.abs(yc - yo));
      if (up) {
        const g = ctx.createLinearGradient(0, top + bh, 0, top);
        g.addColorStop(0, rgba(COLORS.upDeep, alpha));
        g.addColorStop(1, rgba(COLORS.up, alpha));
        ctx.fillStyle = g;
        ctx.fillRect(x - bodyW / 2, top, bodyW, bh);
      } else {
        ctx.fillStyle = rgba(col, alpha * 0.35);
        ctx.fillRect(x - bodyW / 2, top, bodyW, bh);
        ctx.strokeRect(x - bodyW / 2 + 0.5, top + 0.5, bodyW - 1, Math.max(0.5, bh - 1));
      }
      maSum += c.c;
      if (i >= maLen) maSum -= this.candles[i - maLen]!.c;
      if (i >= maLen - 1) maPts.push([x, yOf(maSum / maLen, x)]);
    }

    // moving average in gold
    if (maPts.length > 2) {
      const grad = ctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, rgba(COLORS.gold, 0));
      grad.addColorStop(0.45, rgba(COLORS.gold, 0.55));
      grad.addColorStop(1, rgba(COLORS.gold, 0.95));
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      maPts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    }

    // live price marker on the newest candle
    const live = this.candles[n - 1];
    if (live) {
      const x = (n - 1) * this.spacing - this.shift;
      const y = yOf(live.c, x);
      ctx.setLineDash([3, 5]);
      ctx.strokeStyle = rgba(COLORS.gold, 0.35);
      ctx.beginPath();
      ctx.moveTo(w * 0.45, y);
      ctx.lineTo(w, y);
      ctx.stroke();
      ctx.setLineDash([]);
      const pulse = 3 + Math.sin(time * 4) * 1.2;
      ctx.fillStyle = rgba(COLORS.gold, 0.25);
      ctx.beginPath();
      ctx.arc(Math.min(x, w - 6), y, pulse + 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgba(COLORS.gold, 1);
      ctx.beginPath();
      ctx.arc(Math.min(x, w - 6), y, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
