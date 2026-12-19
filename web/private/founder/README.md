# Founder photo — DO NOT PUBLISH WITHOUT CONSENT

`founder.webp` is a 480×480 head-and-shoulders crop of the photo supplied on 15 Dec 2026.

It lives **outside `src/` and `public/` on purpose**, so it is never copied into the built site.
The founder card shows the "SM" monogram until consent is on record.

To switch the photo on (TODO-CONFIRM: only after the founder's written consent):
1. Move this file to `web/src/assets/founder/founder.webp`.
2. Set `FOUNDER_PHOTO_CONSENT = true` in `web/src/lib/site.ts`.
3. `npm run build`. Astro optimises it and the founder card shows it with alt text.
