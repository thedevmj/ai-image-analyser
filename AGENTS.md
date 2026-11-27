# AGENTS.md

## Project

Static browser app for real-time camera object detection using ml5.js COCO-SSD. There is no build step. Camera access requires a secure context, so serve from `localhost` or HTTPS.

## Layout

- `index.html` — UI plus CDN scripts (ml5.js, Materialize CSS)
- `video.js` — camera lifecycle, detection loop, drawing, snapshot
- `utils.js` — pure helpers shared with tests
- `style.css` — layout and responsive canvas sizing
- `tests/utils.test.js` — `node:test` unit tests
- `README.md` — setup and usage docs for this repo

## Commands

- Serve: `npx serve .`, then open `http://localhost:3000`
- Test: `node --test tests/*.test.js`
- No lint or typecheck configuration exists yet.

## Changes made

- Removed the inherited `CNAME` and original author's demo/preview links; README rewritten for this repo.
- Created fresh git history with a single root commit on `main`.
- Initialized FPS from the slider and renamed the interval variable.
- Replaced infinite camera retry with explicit error states and a retry button.
- Guarded detection against overlapping async calls and captured frames offscreen so delayed results never land on newer video frames.
- Added error handling for detection failures and per-frame logging removal.
- Sized the canvas from video dimensions with a cap instead of `window.screen`.
- Added confidence threshold, live status messages, snapshot download, and camera cleanup on unload.
- Moved inline model setup into `video.js` and extracted pure helpers into `utils.js`.
- Rebuilt the UI as a dark instrument panel: dominant live viewport, control rail, live detections list, confidence meters, HUD readouts, and explicit loading/error/ready states.
- Removed the Materialize dependency; styling is now local CSS with purpose-named tokens (`--accent` for controls, `--detect` for detection overlays).

## Conventions

- Plain browser JavaScript in strict mode; no framework or bundler.
- Pure logic belongs in `utils.js` so it can be tested with `node:test`.
- No per-frame console logging.
- Keep accessibility attributes on controls and status text.

## Remaining ideas

- Self-host CDN assets or add Subresource Integrity hashes.
- Add GitHub Pages deployment and a screenshot of this repo's UI.
- Add lint configuration and broader browser/accessibility testing.
