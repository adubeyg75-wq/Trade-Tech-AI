# Changelog

## Navbar goes to pages again (2026-12-19)

### Fixed
- On the home page, the navbar, mobile menu, footer links and "Book a demo" pointed to #trade, #tech, #ai, #pricing, #about and #contact, which do not exist on the home page, so the site felt like one page. They now open the Trade, Tech, AI, Pricing, About and Contact pages on every page (`navHref` in `web/src/lib/site.ts`).

## Faster Signal Engine film (2026-12-19)

### Changed
- Signal Engine video is lighter: desktop file 7.1 MB → 4.9 MB (same 1280x720, every frame still a keyframe, so scrubbing stays smooth).
- New phone file `web/public/video/signal-engine-mobile.mp4` (854x480, 2.2 MB). Screens 767 px wide or less, and Data Saver, get it.
- The film now starts downloading as soon as the page has loaded, instead of waiting until the visitor scrolls near it.
- The video used to be downloaded twice (once by the video tag, once by the script). It now downloads once.
- Removed the unused 14.8 MB `signal-engine.webm`. No visual or animation changes.

## M2 — Pillars, infographics, interactive demos (2026-12-16)

### Added
- **Trade (teal):** strategy builder demo (type or pick a plain-language strategy, it types out and animates into rule blocks: trend filter, RSI trigger, position sizing, stop, guardrail; drag-to-reorder with Motion `Reorder`, per-block on/off switches, live pseudo-code preview); backtest simulator (RSI threshold, MA length and risk % sliders plus three seeded simulated series; price + moving average + trade markers, equity curve redraw, animated tickers for trades, win rate and max drawdown; disclaimer + toy-model note); risk control panel (two rotary dials, animated gauge for simulated loss used vs limit, simulated kill switch that visibly halts the demo, automatic pause when the limit is reached, activity log); strategy templates carousel (Trend, Mean reversion, Grid, DCA, Breakout, each with an animated SVG); pipeline infographic Connect → Describe → Backtest → Paper trade → Live with limits, pinned and scroll-scrubbed with GSAP ScrollTrigger on desktop (inside `gsap.matchMedia`), stacked on mobile; shows trade-only API permissions with withdrawals disabled.
- **Tech (indigo):** services grid (six services, line icons redraw and "typical parts" chips slide up on hover/focus; always visible on touch); delivery process Discover → Design → Build → Launch → Improve with a connecting path drawn on scroll (wave on desktop, vertical line on mobile) and nodes lighting up; interactive tech-ecosystem graph (nine technologies orbiting a hub; hover/focus lights connections and shows a description; drag or arrow keys to move nodes; reset layout; orbit pauses while the pointer is inside).
- **AI (indigo→teal):** four capability cards with looping CSS illustrations; workflow builder (Trigger: New signal → Filter: Risk OK? → optional Human approval → AI: Summarise → Action: Send alert → Log: Save record; Run sends a packet through the nodes, approval pauses for Approve/Reject, a "make risk check fail" toggle shows the guardrail path, run log); scripted copilot chat (typing indicator, word-by-word typing, quick-reply chips, free-text input with keyword matching, sample summary card with disclaimer and drawdown illustration; clearly labelled as not a real AI).
- **How it fits (`#how-it-works`):** "Three pillars, one system" interactive Venn (pick a pillar or overlap; examples from the brand overview); principles cards with animated illustrations (no statistics: emotion line → rules steps, digit reels landing on a "Simulated" stamp, blocks stacking with a version tag); trust & control strip (human approval, guardrails, activity logs, simulated vs real) with an example log marquee.
- `lib/sim.ts` (seeded PRNG, simulated prices, SMA/RSI, toy backtest), `lib/strategyParser.ts`, `components/ui/primitives.tsx` (Switch, Slider, SimBadge, SimNote, AnimatedNumber, useOnScreen, useHydrated, usePrefersReducedMotion).
- `initInView()` in `scripts/interactions.ts` (`data-inview` → `.is-inview`), `.tta-range` slider styles, `.subhead`.

### Changed
- Trade, Tech, AI and How it works placeholder content replaced by the full sections. The old six-step Trade list and five-step journey cards are now the pinned pipeline infographic.
- Nav label "How it works" → "How it fits" (anchor `#how-it-works` unchanged).
- About: principles moved to "How it fits"; About now has a short company paragraph plus the founder card (bio still pending, no photo).

### Notes
- Every island hydrates with `client:visible` (300px margin). Islands are 3–8 KB gzipped each on top of shared React + Motion.
- Server-rendered HTML shows each demo in its finished state; entrance animations only run after hydration.


## M1 — Foundation + Hero (2026-12-16)

### Added
- npm-workspaces monorepo: `web/` (Astro 7 + React 19 islands + TypeScript strict + Tailwind CSS 4 + GSAP 3.15 / ScrollTrigger / SplitText + Motion 15 + Lenis + Lucide + @fontsource) and `api/` (Hono 5 + TypeScript, `/health` only).
- Root scripts: `dev` (web + api together), `build`, `preview`, `typecheck`, `lint`, `screenshots`.
- Design tokens in Tailwind v4 `@theme`: navy base, logo gold (primary), logo blue (data), logo silver (headline ink), pillar teal / indigo / indigo-to-teal; fluid type scale; spacing; buttons; glass cards; section wrapper.
- Logo component built 1:1 from the client SVG, with intro animation (T draws in silver, gold swoosh sweeps, A rises, four blue bars grow one by one) and a hover shimmer. SVG + PNG favicons and apple-touch icon from the logo.
- Preloader using the logo animation: once per session, skippable (button, click, Esc/Enter/Space), capped at ~3.6 s, skipped under reduced motion.
- Sticky glass navbar with risk banner, active-section pill, gold scroll-progress line, "Book a demo" CTA and animated mobile menu (scrim, Esc to close, scroll lock).
- Hero: "Trade with algorithms. Build with AI." with split-text word reveal (silver line + gold line, matching the logo's T and A); interactive canvas background (live simulated candlestick stream with gold moving average + cursor-reactive node network + cursor/scroll parallax); magnetic CTAs; three pillar chips with 3D hover tilt; live simulated mini-chart card with the required disclaimer.
- Custom cursor follower (mouse only), Lenis smooth scroll wired to ScrollTrigger, reusable `data-reveal` scroll-reveal utility.
- Placeholder sections for Trade, Tech, AI, How it works, Pricing (Starter / Pro / Enterprise, "Pricing coming soon"), About (principles + founder monogram, bio pending) and Contact, using facts from the brand overview only.
- Footer with logo, pillar links, draft legal link placeholders and the full draft risk statement.
- README and screenshot script.

## 2026-12-18 · Multi-page mockup + Signal Engine film
- Site split into pages: Home, Trade, Tech, AI, Pricing, About, Contact, plus draft Risk disclosure, Privacy and Terms.
- Home: hero, Signal Engine scroll film, pillar cards, sample stats band, How it fits, call to action.
- Signal Engine: original 3D film (glass candles, price line, AI core, gold risk shield), 240 frames, every frame a keyframe, MP4 + WebM. Only moves when you scroll. Live light particles on top react to the cursor and scroll (`web/src/lib/bokehOverlay.ts`, no extra library).
- Film source in `film/` (Three.js scene + Playwright frame renderer). Re-render, then encode with ffmpeg `-g 1`.
- Small mockup data invented (sample projects, stats, plan features, journey). All marked TODO-CONFIRM.
- Nav links now go to pages; "How it fits" lives on Home.
