<p align="center"><img src="assets/cover.svg" width="100%" alt="Kineframe movement atlas"></p>

# Kineframe

An open-source, interactive movement atlas. Select a muscle group, filter by available equipment, and compare simplified movement schematics in sync.

[Live demo](https://kineframe.vercel.app) · [Source](https://github.com/trishsai/kineframe)

<img src="assets/screenshot.png" alt="Kineframe anatomy atlas interface" width="100%">

## Features

- Front and back selectable muscle-group diagrams with keyboard alternatives.
- Equipment filtering across a small, curated movement catalog.
- Synchronized movement previews with pause and a scrubber.
- Responsive layout and reduced-motion support.

## Run locally

```sh
python3 -m http.server 8000
```

Open http://localhost:8000. No build step or API key is required.

```sh
npm test
```

## Project structure

| Path | Purpose |
| --- | --- |
| `src/data.js` | Region descriptions, movement metadata and schematic poses |
| `src/app.js` | Interactive atlas and pose rendering |
| `style.css` | Responsive visual system |
| `assets/` | Original project artwork |

## Scope and sources

The diagrams are original, simplified illustrations. They do not show precise anatomical geometry, assess exercise technique, or prescribe training. Movement poses are illustrative and are not validated biomechanics. The starter catalog is intentionally small.

Background references include [OpenStax Anatomy and Physiology](https://openstax.org/details/books/anatomy-and-physiology-2e) and the [ExRx exercise directory](https://exrx.net/Lists/Directory). No third-party exercise images are included. Contributions should cite sources and document asset licenses.

## Contribute

Open an issue with a proposed movement, source and the intended equipment classification. Run the tests before submitting a pull request.

## License

[MIT](LICENSE) © 2026 Trishanth Ghattamaneni.
