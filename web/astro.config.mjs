// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

const site = process.env.SITE_URL || 'https://tradetechai.example';
const base = process.env.BASE_PATH || undefined;

// https://docs.astro.build/en/reference/configuration-reference/
export default defineConfig({
  // TODO-CONFIRM: production domain (used for canonical URLs / sitemap later).
  site,
  base,
  output: 'static',
  // Astro 7 defaults to JSX-style whitespace stripping; keep HTML-aware spacing for copy.
  compressHTML: true,
  integrations: [react()],
  vite: {
    plugins: [tailwindcss()],
    build: {
      // Keep -webkit-backdrop-filter etc. for Safari (Vite 8 / Lightning CSS strips prefixes otherwise).
      cssTarget: ['chrome111', 'edge111', 'firefox114', 'safari16.4', 'ios16.4'],
    },
  },
  devToolbar: { enabled: false },
});
