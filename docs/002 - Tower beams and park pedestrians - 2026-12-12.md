# Tower beams and park pedestrians

This local dev follow-up revises the first visual pass. The tallest-tower marker used a fixed height range of 12 to 52 world units, so its cap appeared against the sky when zooming out. The short record effect used a second fixed length. Both need an upper end beyond the viewport during orbit, zoom and flyover. Preserve the existing tower selection, asset colours, timing, focus response and depth testing.

The original park animation sends two people around one marked strip. Remove the strip, edge lines and lane-end lamps. Keep the existing trees and two walkers, give each independent destinations and speeds, and keep motion inside the park with clearance from trunks and the other walker. Preserve reduced motion and the single instanced pedestrian draw.

## Beam geometry

Both scenes now use the same tower markers. The camera projection and orientation define the top clipping plane each frame. The unit cylinders scale to cross it by their full radius. The steady column meets the halo and a temporary record flash extends downwards from the edge during its entrance. At steep angles the axis blends towards screen up so that a camera above the tower does not look straight down the cylinder. Normal views retain the world vertical. The beam uses the existing meshes and depth test.

A portrait check caught the halo floating above a new tower while it grew. The tallest tower now writes its animated roof height and the centre of its top tier into a shared position. Both marker effects read it after the tower animation and before rendering. Record events on other buildings retain their own anchors.

## Pedestrians

Each walker chooses fresh destinations within the rotated park and moves at an individual pace. A per-park generator uses its seed and creation time. New legs must stay away from trunks and the companion's remaining route. A walker facing a blocked area can wait briefly and try again. Turns are speed-limited, with arm and leg motion scaled by walking pace. Existing walkers persist when new parks are appended or the same lots are rebuilt. Paths, edge markings and their paired lamps have been removed. There are now at most 14 box instances per nearby park, down from 21.

## Verification

- All six rendering checks passed with `node --test tests/cityVisuals.test.mjs`. They include six camera setups, three stages of beam extension and four simulated minutes of walking on each of three seeds. The checks cover viewport clearance, final attachment, varied directions, speed, turning, lot boundaries and trunk and companion clearance.
- A separate two-minute simulation of 200 generated parks with 11 to 27 trunks produced 400 walkers. Each travelled more than eight scene units. The simulation tests movement under crowding, not every possible tree configuration.
- `npm test && npm run build` passed all 14 tests, TypeScript and Vite. The shared chunk warning remains. `git diff --check` passed. No changes to startup, dependencies or commands.
- Inspected BTC City with the mock feed at desktop width and 390 × 976. Checked orbit, zoom and cinematic flight. During a development hot reload the new marker briefly received the old props. A clean page load and the local production preview ran without that error.
- The same temporary Market City probe and 150-coin snapshot as in document 001 recorded mean frame intervals of 16.78, 16.67 and 16.68 ms for skyline, district and street, with 115, 110 and 107 draw calls. The 95th percentiles were 18.5, 18.1 and 18.1 ms. This was a local 1280 × 720 check at high quality.
- In a fixed-camera park view, captures seven seconds apart showed independent movement among the trees. The three reduced-motion frames had identical checksums. Close-up cameras, mock trades, video capture and profiling were confined to validation. A tree canopy can temporarily hide a passing walker.
