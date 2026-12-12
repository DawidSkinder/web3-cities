# Cinematic flyovers

Local work on `dev` for the shared flyover and its two scene integrations. No changes to the underlying market rankings, trades, city generation, building geometry or camera controls outside the feature.

## Observations

Ran both original flights at 1280 × 720 using the Market snapshot and a young BTC mock city. The first shot heads for a predetermined angle even if the viewer is across the city. Each section eases to a stop before moving again. Several passes put walls or large coin badges in front of the subject. Corner panels cover much of the lower scene. The old clearance function ignores the obstacles. Finishing the flight accelerates towards an independently moving orbit angle. Reduced motion shortens the same moves.

## Direction

Start from the actual view and use a continuous move, with a different rhythm for the broad market and a growing crypto district. Show the layout, come down to the buildings and traffic, let the strongest landmark carry a longer shot and pull out into the normal orbit. Keep the horizon steady, compose for the viewport and check paths against towers. Clear the frame during playback while keeping controls accessible. Validate on both sparse and mature cities, including reduced motion, restart, manual interruption and automatic return.

## Camera and interface

Both scenes use the same camera rig. A flight snapshots its landmarks and obstacles at departure. The planner tests headings against roof clearance and lines of sight. It raises the supporting sections of the path together where more clearance is needed. The player samples position and aim together on a cubic B-spline, using a continuous heading and a level horizon. The pullback follows live city dimensions. New blocks can lift future controls and a new height record can redirect the ascent up to the start of that move. Nothing rewrites the spline controls currently in view. The normal orbit inherits the final heading. A long render stall advances the flight by at most 80 ms.

Market City approaches the volume leader's district and rises beside the top gainer. The top-gainer marker stays visible while other coin markers fade so they do not obscure the streets. Crypto City uses the strongest other buy on the approach and the tallest building for the ascent. A separate reduced-motion arc keeps more distance. Corner panels fade while the city is moving, leaving exit and restart available. Escape, manual controls and clicking a tower can interrupt the camera.

## Longer route

The first revision lasted about 41–43 seconds and kept the low move outside the built area. Dawid liked the movement and asked for more time inside the city. Preserve the opening and ascent, spend the added time visiting a real park where the approach is open, crossing the centre and turning over a second district. The Market snapshot has parks mainly around the edge. Early Crypto layouts may have none. The route should follow the actual map without inserting greenery or waiting in an empty location.

## Playback and checks

Standard playback lasts 62–77 seconds depending on mode, available space and park access. The skyline establishes the layout, the approach lowers to the outer blocks, and an open park adds about nine seconds. The camera travels through the central area, turns above the other side, rises up the landmark and pulls away. The 20-second reduced-motion version follows a shallow, wide orbit. Exiting manually keeps the current pivot. Press R to return to automatic orbit.

- Ran `node --test tests/cinematic-flyover.test.mjs` with six passing tests. They cover subject choice, departure and restart, park and centre traversal, motion continuity, tower clearance, the reduced route and live record changes.
- Sampled the planned camera at 60 Hz across 12 starting angles for the 150-tower Market snapshot and seven BTC mock layouts of 10–70 towers. All 96 runs cleared the sampled buildings. Peak view rotation stayed below 12°/s in Market and 16°/s in BTC. These are trajectory checks, not frame-rate measurements. The camera cannot anticipate a new block that appears on a section it is already flying through.
- Watched both routes in the in-app browser. Captured the 1280 × 720 scene canvases with a fixed 30 Hz camera step in a temporary local build. Market used the checked-in snapshot and BTC used the mock feed. Market ran 76.8 seconds and BTC ran 71.3 seconds. Both recordings include the grove and centre crossing. The recordings exclude HTML controls. Camera time is fixed for capture while world events follow the feed clock. Both H.264 previews decoded completely.
- Checked the actual development UI at 1280 × 720 and 980 × 720. Verified restart, Escape, drag takeover, exit, panel restoration, ETH reduced motion and an ETH-to-Market switch. No browser errors during the control checks.
- `npm test && npm run build` passed all 26 tests, TypeScript and the production build. Vite still reports the shared scene bundle above its 500 kB warning threshold. `git diff --check` passed. No dependencies, deployment or operator startup changes.
