# City selector and automatic orbit

Restored the shared city selector and menu from the pre-audit commit `d5c2c96afb3` on local `dev`. This removes the coloured inset lines on the button and choices. The direct link fix, other panels and 1 px frames stay in place.

## Automatic orbit

Dawid’s third reference shows a lower viewpoint with a built-up BTC city occupying roughly 60% of the width. In both modes the camera now moves 18% closer horizontally and sits 22% lower for a developed city on a wide screen. Lowering its target by 32% keeps the foreground streets in frame. The adjustment fades out between a 3∶2 viewport and a square one, and when the tallest tower dominates a small footprint. Portrait keeps the previous framing.

Initial entry, R, the reset control and the end of each flyover share this calculation. Manual zoom, focus, orbit speed and the 50° field of view are unchanged.

## Verification

- Compared the entire selector directory against `d5c2c96afb3` with Git and confirmed an exact match. Switched between BTC and Market in the in-app browser and inspected the open menu.
- Projected the corners of the tower segments at 120 headings per layout for 13 simulated BTC layouts and a 150-asset Market snapshot. At a viewport ratio of 1.58, the median footprint of 100 BTC towers grew from 47% to 60% of the width and from 54% to 66% of the height. Market grew from 55% to 70% of the width and from 49% to 62% of the height. These extents exclude overlays, beams and badges.
- Used a temporary local preview with controlled data. Checked BTC at 1580 × 1000, both modes at 1280 × 720 and BTC at 390 × 844. R returned to the new orbit after a drag in BTC and a wheel zoom in Market. At 720 px high the panels can cover some outer buildings as the city rotates. The portrait check used a simulated viewport.
- Sampled 12 Market and 84 Crypto flyover paths at 60 samples per second with the new starting orbit. All cleared the towers. Regression tests cover the projected desktop skyline, tall early blocks and the return to orbit on narrow screens.
- All 11 focused tests and all 46 project tests passed. The TypeScript and production build passed with the existing Vite chunk size warning. `git diff --check` passed.
