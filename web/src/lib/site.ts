/**
 * Site-wide content. Everything here is PLACEHOLDER until the client confirms it.
 * Source of facts: brief/brand-overview.txt. Do not add claims that are not in that file.
 */

export const SITE = {
  name: 'Trade Tech AI',
  tagline: 'Trade with algorithms. Build with AI.',
  description:
    'Trade Tech AI brings rules-based algorithmic trading tools, websites and software, and AI copilots and automation together in one technology-led business.',
  // TODO-CONFIRM: real contact email / channels (none supplied by client yet).
  contactEmail: 'hello@tradetechai.example',
  // TODO-CONFIRM: company legal name and year for the copyright line.
  legalName: 'Trade Tech AI',
} as const;

/**
 * Navigation. `href` is the in-page anchor used on the home page (smooth scroll + section spy);
 * `page` is where the same item goes from any other page (M4 deeper pages).
 */
export const NAV_LINKS = [
  { label: 'Trade', href: '#trade', page: '/trade/' },
  { label: 'Tech', href: '#tech', page: '/tech/' },
  { label: 'AI', href: '#ai', page: '/ai/' },
  
  { label: 'Pricing', href: '#pricing', page: '/pricing/' },
  { label: 'About', href: '#about', page: '/about/' },
  { label: 'Contact', href: '#contact', page: '/contact/' },
] as const;

export const CTA = { label: 'Book a demo', href: '#contact', page: '/contact/' } as const;

/** Base path ("/" locally, "/Trade-Tech-AI/" on GitHub Pages). */
export const BASE = import.meta.env.BASE_URL;

/** Prefix an internal absolute path with the site base. Leaves anchors, mailto:, and external URLs unchanged. */
export const withBase = (path: string) => {
  if (!path || path.startsWith('#') || /^[a-z]+:/i.test(path) || path.startsWith('//')) return path;
  const base = BASE.endsWith('/') ? BASE.slice(0, -1) : BASE;
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${base}${p}` || '/';
};

/** Nav items always go to their own page (multi-page site), with the GitHub Pages base path. */
export const navHref = (item: { href: string; page: string }, _isHome?: boolean) => withBase(item.page);

export type PillarKey = 'trade' | 'tech' | 'ai';

export const PILLARS: { key: PillarKey; name: string; line: string; href: string; page: string }[] = [
  { key: 'trade', name: 'Trade', line: 'Rules-based strategies, backtests, paper trading and risk controls', href: '#trade', page: '/trade/' },
  { key: 'tech', name: 'Tech', line: 'Websites, web apps, dashboards and API integrations', href: '#tech', page: '/tech/' },
  { key: 'ai', name: 'AI', line: 'Copilots, business agents, chatbots and workflow automation', href: '#ai', page: '/ai/' },
];

/** Required next to every performance-like chart or metric (PLAN.md content rules). */
export const SIM_DISCLAIMER =
  'Simulated data for illustration. Trading involves risk of loss. Past performance does not guarantee future results.';

/** Full risk statement for the footer. DRAFT — needs legal review (SEBI rules to check). */
export const RISK_STATEMENT = [
  SIM_DISCLAIMER,
  'Algorithmic and automated trading can lose money, including all of the capital you commit. Strategies that performed well on historical or simulated data may behave very differently in live markets because of slippage, fees, liquidity, outages and changing conditions.',
  'Nothing on this website is investment, financial, tax or legal advice, or a recommendation to buy or sell any instrument. Charts, metrics, dashboards, the kill switch and live trading shown here are simulated demonstrations, not records of real accounts or real results.',
  'Only trade with money you can afford to lose, test strategies in paper-trading mode first, set your own risk limits, and consider independent professional advice. Applicable regulations, including relevant SEBI rules in India, are being reviewed; no regulatory registration or approval is claimed.',
];

// TODO-CONFIRM: all legal pages are DRAFTS (M4) and need review by a qualified lawyer before launch.
export const LEGAL_LINKS = [
  { label: 'Risk disclosure', href: '/risk-disclosure/' },
  { label: 'Simulated data notice', href: '/risk-disclosure/#simulated-data' },
  { label: 'No investment advice', href: '/risk-disclosure/#no-advice' },
  { label: 'Privacy', href: '/privacy/' },
  { label: 'Terms', href: '/terms/' },
] as const;

/** Date shown on the legal drafts. Update when the text changes. */
export const LEGAL_DRAFT_DATE = '16 December 2026';

/**
 * TODO-CONFIRM: set to true ONLY after the founder's written consent to publish the photo.
 * Kept as a plain exported literal so the build drops the photo entirely while it is false.
 */
export const FOUNDER_PHOTO_CONSENT = false;

/**
 * Founder card. The cropped photo is kept in web/private/founder/ (outside the build) and is NOT shown until the
 * founder gives written consent. Switch with FOUNDER_PHOTO_CONSENT above.
 */
export const FOUNDER = {
  name: 'Sontosh Maharana',
  role: 'Founder, Trade Tech AI',
  initials: 'SM',
  photoConsent: FOUNDER_PHOTO_CONSENT,
  // TODO-CONFIRM: founder biography and any experience figure (nothing published until confirmed).
  bio: null as string | null,
} as const;
