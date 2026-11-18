<p align="center"><img src="assets/cover.svg" width="100%" alt="Kineframe · Movement atlas"></p>

<h1 align="center">Kineframe</h1>

<p align="center">
  A 3D movement atlas and local-first training log.<br>
  Explore the muscles, inspect the motion, and track the work.
</p>

<p align="center">
  <a href="https://kineframe.vercel.app">Live atlas</a> ·
  <a href="#run-locally">Run locally</a> ·
  <a href="DESIGN.md">Design notes</a> ·
  <a href="ATTRIBUTION.md">Attribution</a> ·
  <a href="LICENSE">MIT license</a>
</p>

<p align="center"><img src="assets/screenshot.png" width="100%" alt="Kineframe's mint and teal atlas with an interactive 3D muscle map and chest exercises"></p>

## Explore

| View | Experience |
| --- | --- |
| **Atlas** | Explore 18 muscles across 9 regions, search 30 exercises, and filter by equipment. |
| **Studio** | Scrub an authored movement, change speed and camera, inspect paths and joint angles, or compare two exercises. |
| **Programs** | Browse original example routines and linked public approaches from three educators. |
| **Train** | Build sessions, log sets, use the rest timer, and review volume and progression. |

## Under the hood

- **Contact-aware animation** uses a two-bone inverse-kinematics solver, shoulder motion, twist bones and grip targets. Authored phases use minimum-jerk easing.
- **WebGL rendering** combines a skinned model, equipment geometry, muscle highlighting and a spring-damped camera. Still images provide a fallback when WebGL is unavailable.
- **Local-first storage** keeps training data in the browser, with validated JSON import and export.
- **Accessible controls** include keyboard camera controls, text-based muscle selection and reduced-motion support.

## Run locally

```sh
python3 -I tools/serve.py 8000
npm test
```

Open `http://localhost:8000`. No build step or API key is required. Add `?nogl` to test the still-image fallback.

## Project map

| Path | Purpose |
| --- | --- |
| `src/data.js`, `src/motions.js` | Exercise catalog and authored movement phases |
| `src/rig.js`, `src/math.js` | Pose solving and math helpers |
| `src/viewer.js`, `src/equipment.js` | WebGL scene and equipment geometry |
| `src/explore.js`, `src/studio.js` | Atlas and movement inspection |
| `src/programs.js`, `src/train.js`, `src/store.js` | Programs, training log and persistence |
| `assets/`, `tools/` | Model, stills and generation tools |
| `test/` | Catalog, motion and storage tests |

## Development

Run `npm test` and `for f in src/*.js; do node --check "$f"; done` before submitting changes. Add new exercises to the catalog and movement definitions, regenerate their stills, and document references. See [DESIGN.md](DESIGN.md) for interface conventions and [ATTRIBUTION.md](ATTRIBUTION.md) for asset sources and regeneration details.

## Scope and licensing

Demonstrations are educational illustrations and have not been reviewed by a qualified coach, physiotherapist or biomechanist. Mechanical tests check contact and continuity, and cannot assess technique. Creator references are linked for context without implying endorsement.

Code is available under the [MIT license](LICENSE). Third-party assets retain their respective licenses. See [ATTRIBUTION.md](ATTRIBUTION.md).
