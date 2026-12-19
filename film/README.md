# Signal Engine film
1. Serve this folder (needs `three/` next to index.html: copy node_modules/three).
2. `node render.mjs` renders 240 JPG frames with headless Chromium (Playwright).
3. Encode: `ffmpeg -framerate 30 -i frames/f%04d.jpg -an -c:v libx264 -g 1 -crf 28 -pix_fmt yuv420p -movflags +faststart signal-engine.mp4` (desktop, 1280x720, about 4.9 MB). Phone file: add `-vf scale=854:480:flags=lanczos` and name it `signal-engine-mobile.mp4` (about 2.2 MB). No WebM is used.
   `-g 1` (every frame a keyframe) is what makes reverse scrubbing smooth.
