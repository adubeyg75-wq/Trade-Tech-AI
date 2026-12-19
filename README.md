# Trade Tech AI — marketing website

This is the code for the Trade Tech AI website: a fast, animated one-page site that presents the three pillars of the business (**Trade**, **Tech** and **AI**), plus a small backend that will later handle demo bookings and contact forms.

> **Everything on the site is a placeholder until the client confirms it** — prices, features, founder bio, contact details and legal text. Look for `TODO-CONFIRM` in the code. All charts are simulated and carry the risk notice. Nothing promises returns.

## What's inside

| Folder | What it is |
| --- | --- |
| `web/` | The website. Astro (static pages) with React "islands" for interactive parts, TypeScript, Tailwind CSS, GSAP + ScrollTrigger, Motion, Lenis smooth scroll, Lucide icons, self-hosted fonts. |
| `api/` | The backend. Hono + TypeScript. Right now it only has a `/health` check; forms and the database arrive in milestone 3. |
| `scripts/` | `screenshots.mjs` — builds nothing, just opens the built site at desktop and mobile sizes and saves screenshots (needs Playwright, see below). |
| `brief/` | (not in the zip) The client brief, brand facts and logo used to build this. |

### Inside `web/src`

```
components/
  brand/Logo.tsx          The client logo, built 1:1 from ta-logo.svg (unchanged shapes and colours)
  layout/Navbar.tsx       Sticky glass navbar, risk banner, scroll progress, animated mobile menu
  layout/Preloader.astro  Logo intro animation shown once per visit (skippable)
  layout/Section.astro    Shared section wrapper (spacing, heading, pillar accent colour)
  layout/Footer.astro     Logo, links, draft legal links, full risk statement
  hero/Hero.astro         Hero: headline reveal, CTAs, pillar chips, canvas background
  hero/MiniChartCard.tsx  Small live "simulated" strategy chart with disclaimer
  trade/StrategyBuilder.tsx    Plain language → animated rule blocks (drag to reorder, switch on/off, pseudo-code preview)
  trade/BacktestSimulator.tsx  Sliders + seeded simulated prices → redrawn price/MA/trades chart, equity curve, stat tickers
  trade/RiskPanel.tsx          Rotary dials (loss limit, max position), gauge, simulated kill switch, activity log
  trade/TemplatesCarousel.astro  Trend / Mean reversion / Grid / DCA / Breakout cards with animated SVGs
  trade/Pipeline.astro         Connect → Describe → Backtest → Paper trade → Live with limits (pinned scroll on desktop)
  tech/ServicesGrid.astro      Six services, icons redraw + details slide up on hover/focus
  tech/DeliveryProcess.astro   Discover → Improve with a path drawn as you scroll
  tech/EcosystemGraph.tsx      Orbiting node graph: hover/focus lights links, drag (or arrow keys) to move nodes
  ai/CapabilityCards.astro     Four AI capability cards with looping CSS illustrations
  ai/WorkflowBuilder.tsx       Trigger → Filter → (Human approval) → AI → Action → Log, Run with a travelling packet
  ai/CopilotChat.tsx           Scripted copilot chat with typing animation and quick-reply chips (no real AI)
  fit/PillarsVenn.tsx          "Three pillars, one system" interactive Venn
  fit/Principles.astro         Rules over emotion / Show the numbers / Build to last, animated illustrations
  fit/TrustStrip.astro         Human approval, guardrails, activity logs, simulated vs real + example log marquee
  ui/primitives.tsx            Shared Switch, Slider, SimBadge, SimNote, AnimatedNumber, useOnScreen, useHydrated
  sections/Placeholder.astro  "Arrives in milestone N" marker (still used by Contact until M3)
lib/
  site.ts            All site copy that repeats: nav, pillars, CTA, disclaimers, risk statement
  heroScene.ts       Interactive canvas: simulated candlestick stream + cursor-reactive node network
  sim.ts             Seeded PRNG, simulated price series, SMA/RSI, toy "buy dips in an uptrend" backtest (M2 demos)
  strategyParser.ts  Keyword-based plain language → example rule blocks (no AI)
  logoAnimation.ts   Logo intro timeline (T draws in, swoosh sweeps, A rises, bars grow)
  motion.ts          Reduced-motion and pointer checks
scripts/interactions.ts  Smooth scroll, scroll-reveal utility, magnetic buttons, tilt, custom cursor
styles/global.css        Design tokens (colours, type scale, spacing) and shared styles
pages/index.astro        The page
```

## How to run it

You need **Node.js 22.12 or newer** (Astro 7 asks for 22.12+, Hono 5 for 22.12+).

```bash
npm install          # installs both web and api
npm run dev          # website on http://localhost:4321, API on http://localhost:8787/health
npm run build        # builds api (to api/dist) and the static website (to web/dist)
npm run preview      # serves the built website
npm run typecheck    # TypeScript checks for api and web (also available as npm run lint)
```

Add `?nopreload` to the URL to skip the intro animation while developing.

### Screenshots (optional)

```bash
npm i -D playwright && npx playwright install chromium   # one time
npm run build && npm run screenshots                     # saves to ./screenshots
```

## Design system in one paragraph

Deep navy base (`#05070d`–`#0b1220`); the logo's **gold** gradient is the one primary accent (buttons, highlights); the logo's **blue** is reserved for data and charts; the logo's **silver** is used for headline ink. Pillar colours: Trade = teal, Tech = indigo, AI = indigo-to-teal. Fonts: Unbounded (display, its wide letters echo the logo), Manrope (text), JetBrains Mono (numbers only). Tokens live in `web/src/styles/global.css` inside the `@theme` block — with Tailwind v4 that block *is* the Tailwind config, and every token becomes a class such as `bg-navy-900`, `text-gold-400` or `text-trade`.

### Reusable bits for later milestones

- `data-reveal` on any element → fades/slides in when scrolled into view (add `data-reveal-delay="0.2"` to delay).
- `data-inview` on any element → gets the class `is-inview` while on screen; CSS-only illustrations start (and pause) from it.
- `.tta-range` → styled range input (set `--pct` and `--tone`); use the `Slider` component in React.
- React islands below the fold use `client:visible={{ rootMargin: '300px' }}` so each loads only when you get near it.
- `data-magnetic` on a button → leans toward the cursor. `data-tilt` (+ `data-tilt-max="8"`) → 3D tilt on hover.
- `.btn .btn-primary / .btn-ghost / .btn-sm`, `.card`, `.glass`, `.glass-strong`, `.catchlight`, `.num`, `.disclaimer`, `.ink-gold / .ink-silver / .ink-ai`, `.container-x`.
- `<Section id title intro kicker accent="trade|tech|ai|gold|data">`.
- `SIM_DISCLAIMER` from `lib/site.ts` must sit next to any chart or metric that looks like performance.

### Motion and accessibility

Every animation respects `prefers-reduced-motion`: no preloader, no smooth scroll, no cursor, no reveal or split-text animation, and the canvas draws one still frame. In M2 demos, reduced motion means: no pinned scroll (the pipeline is a stacked list), charts and lines appear fully drawn, the ecosystem graph does not orbit, the marquee becomes a static list, and typing effects show the full text at once.

Demo controls are keyboard-accessible: rule blocks (Tab to the handle; Motion Reorder supports Space + arrow keys), switches use `role="switch"`, dials are `role="slider"` (arrows, Page Up/Down, Home/End), graph nodes move with arrow keys, the template carousel scrolls with arrow keys and has buttons. Server-rendered HTML shows every demo in its finished state, so nothing is hidden before JavaScript loads. The canvas and the mini chart pause when off-screen or when the tab is hidden. The custom cursor, magnetic buttons and tilt only run with a mouse. Animations use transform and opacity (the canvas draws to its own layer).

## Milestone status

| Milestone | Status |
| --- | --- |
| **M1 Foundation + Hero** — scaffold, design tokens, animated logo, preloader, navbar, hero with interactive canvas, cursor, risk banner, footer, section anchors | ✅ Done |
| **M2 Pillars, infographics, interactive demos** — strategy builder, backtest simulator, risk panel + kill switch, templates carousel, pinned pipeline, services grid, delivery path, ecosystem graph, AI cards, workflow builder, copilot chat, pillars Venn, principles, trust strip | ✅ Done |
| M3 Backend + database (Drizzle, SQLite locally / Cloudflare D1), forms, admin leads view | Next |
| M4 Extra pages, legal drafts, accessibility, performance, tests, deploy guide | Planned |

## About the demos (M2)

All demos run entirely in the browser. There are **no external APIs and no AI calls**:

- Prices are generated from a fixed seed (`lib/sim.ts`), so the same slider values always give the same result. The backtest is a toy model (no fees, slippage or real data) and every chart carries the simulated-data notice.
- The strategy builder matches keywords; the copilot replies are fixed scripts; the workflow run is a timed script. Each says so on screen.
- The kill switch and risk limits only stop the on-page demo.
