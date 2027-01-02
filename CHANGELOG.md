# Changelog

No tagged releases yet; the live site is built from `main`.

## 2027-01-02: Faster first load

- Fonts are served by the site itself, and the atlas's modules and still picture are fetched up front.
- The 3D library and body are fetched after the still picture is up.
- A link straight to the exercise library no longer fetches the 3D map until the map is scrolled to.
- Opening a link straight to Studio, Programs or Train no longer makes the footer jump.

## 2026-12-22: 3D rebuild

- Replaced the 2D connected-joint figures with a skinned 3D human (MakeHuman CC0 data) posed by a custom solver.
- 30 exercises, including 13 cable movements and 3 machines, with equipment and cables attached to the hands.
- Studio with scrubbing, speed, camera presets, joint-angle and path overlays, and side-by-side comparison.
- Muscle atlas, search and filters, favorites and recently viewed.
- Workout builder, set logging, rest timer, history, weekly volume and progression hints, with JSON export and import.
- Training library with linked public approaches from three educators and original example routines.
- Mechanical tests for the movements and tests for storage and the catalog.

## 2026-12-21

- Initial open-source atlas with illustrated connected-joint figures.
