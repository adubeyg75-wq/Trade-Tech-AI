/**
 * Trade Tech AI logo, built 1:1 from brief/ta-logo.svg.
 * Shapes, coordinates and gradient stops are copied unchanged from the client file.
 * Extra layers are animation helpers only (a stroke outline for the T draw-in, a clip for the
 * swoosh sweep, and a masked shimmer band); at rest the logo renders exactly like the source SVG.
 *
 * Renders as static HTML from Astro (no client JS needed). Animation lives in lib/logoAnimation.ts
 * and targets the data-logo-* attributes.
 */
interface LogoProps {
  /** Unique per instance on a page, so gradient/mask ids don't collide. */
  idPrefix: string;
  className?: string;
  /** Accessible name. Pass null when a visible wordmark sits next to the mark. */
  title?: string | null;
  /** Hidden until animated (used by the preloader so there is no flash of the final logo). */
  startHidden?: boolean;
  shimmer?: boolean;
}

const T_TOP = '332,115 655,115 620,172 312,172';
const T_STEM = '440,172 518,172 472,300 394,300';
const SWOOSH = 'M288,331 C520,306 772,226 902,94 L921,104 C786,246 545,322 288,331 Z';
const ARROW = '950,58 892,76 928,112';
const A_SHAPE = '668,115 732,115 882,325 810,325 698,182 612,325 540,325';
const BARS = [
  { x: 660, y: 305, h: 20 },
  { x: 684, y: 289, h: 36 },
  { x: 708, y: 271, h: 54 },
  { x: 732, y: 253, h: 72 },
];

export default function Logo({ idPrefix, className, title = 'Trade Tech AI', startHidden = false, shimmer = true }: LogoProps) {
  const id = (s: string) => `${idPrefix}-${s}`;
  const url = (s: string) => `url(#${id(s)})`;
  const hidden = startHidden ? { opacity: 0 } : undefined;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="280 50 680 290"
      className={['ta-logo', shimmer ? 'ta-logo--shimmer' : '', className].filter(Boolean).join(' ')}
      role={title ? 'img' : undefined}
      aria-label={title ?? undefined}
      aria-hidden={title ? undefined : true}
      data-logo
      data-logo-hidden={startHidden ? 'true' : undefined}
    >
      {title ? <title>{title}</title> : null}
      <defs>
        <linearGradient id={id('silver')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.45" stopColor="#d4d8de" />
          <stop offset="0.55" stopColor="#9aa1ab" />
          <stop offset="1" stopColor="#eef0f3" />
        </linearGradient>
        <linearGradient id={id('gold')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff0a6" />
          <stop offset="0.45" stopColor="#f4c23d" />
          <stop offset="1" stopColor="#c3850f" />
        </linearGradient>
        <linearGradient id={id('blue')} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#1663d6" />
          <stop offset="1" stopColor="#5cb6ff" />
        </linearGradient>
        {/* Animation helper: sweeps the gold swoosh in from the left. */}
        <clipPath id={id('sweep')}>
          <rect data-logo-sweep x="280" y="50" width="680" height="290" />
        </clipPath>
        {shimmer ? (
          <>
            <linearGradient id={id('sheen')} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#fff" stopOpacity="0" />
              <stop offset="0.5" stopColor="#fff" stopOpacity="0.55" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
            <mask id={id('shape')} maskUnits="userSpaceOnUse" x="280" y="50" width="680" height="290">
              <polygon points={T_TOP} fill="#fff" />
              <polygon points={T_STEM} fill="#fff" />
              <path d={SWOOSH} fill="#fff" />
              <polygon points={ARROW} fill="#fff" />
              <polygon points={A_SHAPE} fill="#fff" />
            </mask>
          </>
        ) : null}
      </defs>

      <g style={hidden} data-logo-root>
        {/* T */}
        <g data-logo-t>
          <polygon points={T_TOP} fill={url('silver')} data-logo-t-fill />
          <polygon points={T_STEM} fill={url('silver')} data-logo-t-fill />
        </g>
        {/* T outline used only while drawing in; fully transparent at rest. */}
        <g data-logo-t-stroke fill="none" stroke="#eef0f3" strokeWidth="3" strokeLinejoin="round" opacity="0">
          <polygon points={T_TOP} />
          <polygon points={T_STEM} />
        </g>
        {/* swoosh */}
        <g clipPath={url('sweep')} data-logo-swoosh>
          <path d={SWOOSH} fill={url('gold')} />
          <polygon points={ARROW} fill={url('gold')} data-logo-arrow />
        </g>
        {/* A (no crossbar) */}
        <polygon points={A_SHAPE} fill={url('gold')} data-logo-a />
        {/* rising bars inside A */}
        {BARS.map((b) => (
          <rect key={b.x} x={b.x} y={b.y} width="16" height={b.h} fill={url('blue')} data-logo-bar />
        ))}
        {shimmer ? (
          <g mask={url('shape')} className="ta-logo__sheen-wrap" aria-hidden="true">
            <rect className="ta-logo__sheen" x="120" y="40" width="160" height="320" fill={url('sheen')} />
          </g>
        ) : null}
      </g>
    </svg>
  );
}
