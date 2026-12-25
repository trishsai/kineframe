# Contributing to Kineframe

Thanks for helping. Kineframe is a static site (plain ES modules, no build step) and a small authored movement library.

## Setup

```sh
python3 -I tools/serve.py 8000   # then open http://localhost:8000
npm test
for f in src/*.js; do node --check "$f"; done
```

Node 20 or newer is enough. `?nogl` in the URL forces the still-image fallback.

## Before you open a pull request

- Run both commands above. CI runs the same ones.
- Keep the visual identity in [DESIGN.md](DESIGN.md): reuse the tokens in `style.css`, keep keyboard focus visible, and respect reduced motion.
- Check a phone width (about 390 px) and a desktop width.

## Adding or correcting an exercise

1. Add a row to `src/data.js` and a movement with the same id to `src/motions.js`.
2. Cite where you checked the technique, or say in `note` that no reference was found. Do not copy text from other sites.
3. Render the two still images: run the dev server, open `/tools/render.html` and call `posters(560, 420)` in the console, then copy the new `.webp` files into `assets/posters/`.
4. Run `npm test`. It checks limb lengths, reach, planted feet, grip and cable contact, smooth looping, and that every exercise has a reference or note and both images.

Corrections to technique are welcome, ideally from a qualified coach, with a source.

## Assets and licences

Only add assets you may redistribute, and record them in [ATTRIBUTION.md](ATTRIBUTION.md). Do not add paid programs or third-party exercise videos.

## Reporting a problem

Open an issue with the browser, device and steps. For security problems see [SECURITY.md](SECURITY.md).
