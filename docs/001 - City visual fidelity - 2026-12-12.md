# City visual fidelity

Work started on local dev at d0c133b2cfa. Market City and Crypto City use separate scenes with duplicated tower, mountain and traffic rendering. The visual pass covers both. The remote HEAD currently points to main. No remote or release changes are part of this work.

## Constraints and comparison

- Preserve market and trade inputs, layout, building height and footprint limits, camera, hit areas, logos, glow signals, route interpolation, reveal timing and per-asset palettes.
- Compare the same 150-coin snapshot and camera positions before and after the change. Check render calls, primitives, frame intervals and the cost of the scene submission. Keep instrumentation outside the shipped app.
- Check wide and low views, focus and flyover, a second palette, reduced motion and a small viewport. Run focused geometry tests followed by the full unit suite and production build.

## Environment and buildings

Both scenes now share a vertex-coloured sky and three continuous mountain ranges. The lighting is baked into the facets when the geometry is created. The lower slopes carry clusters of conifers. The terrain follows the existing ring limits, height scaling, staggered entrance and slow drift. Its scale now follows the smoothed city metrics directly instead of rebuilding instance transforms on a timer.

Six new variations pair with the six existing tower shapes. The sequence selects a stable shape and orientation within the original bounding dimensions. The existing instanced tower material draws window bays with four proportions, room lighting and recessed roof panels. Floor counts use full segment heights during the entrance. The pattern fades below readable screen sizes. The secondary diagonal wires are quieter to keep the outer edges readable.

## Street detail and rendering cost

- Both modes use the same car mesh at two levels of detail. Road endpoints, speed, phase, heading, birth delay and the 4,096-car limit stay with the original traffic model. Body, windows and lamps use vertex colours. Only nearby cars draw wheel detail. Wide shots showed that distant cars lost the original point of light when their roof fell below a pixel. The final pass enlarges the distant silhouette gradually and carries the light cones through both levels. Cars can still overlap along the original routes.
- Each park looks for a clear walk among its existing trees. Small lamps, paths and nearby walkers share one instanced draw. If the lot is too crowded it stays planted without a walk. Reduced motion keeps the figures still. No pedestrian data is used for metrics, picking or collision.
- The first comparison reduced geometry but spent more CPU time in submission. The revised renderer skips depth sorting only for additive layers that do not write depth, and only mounts special market effects on eligible buildings. Other transparent surfaces retain their existing sorting.
- The original Crypto City bands extended past narrow tiers. The new bands wrap the occupied width at their original elevations. Antennas and cap lights follow the rooftop offsets. Small lanterns and spires now take their minimum height out of the tier below so the roof ends exactly at the input height.

## Checks

From the repository root, run `node --test tests/cityVisuals.test.mjs` for the rendering checks. Run `npm test && npm run build` for the full suite, TypeScript check and Vite build. There is no separate lint or format command in this checkout.

All five rendering tests and all 13 tests in the full suite passed. The production build and `git diff --check` passed. Vite still warns about the shared 866 kB minified chunk. No dependency, setup or startup change is required.

Checked the Market City flyover in a local production preview, zoom and hover interaction, BTC and ETH scenes, a small viewport and reduced motion. The before and after images use the same snapshot at 1600 × 900 with the HTML interface hidden. The detail views use inspection cameras. The app camera limits are unchanged.

## Local performance comparison

The comparison used temporary production builds of dev and the updated scene, the checked-in 150-coin snapshot `ccd7eac1`, high quality and a 1280 × 720 drawing buffer in the desktop app browser. The probe sampled 150 frames at each position, starting after 18.5 seconds and allowing 1.2 seconds to settle between views. Camera positions and targets were (48,35,68) to (0,6,0), (16,8,24) to (0,6,0) and (5,1.3,9) to (0,0.5,0).

Each cell shows the original followed by the updated scene. Counts are from the last frame of each sample. CPU time covers the scene matrix update, instance processing and render submission. It excludes earlier animation callbacks, application work and GPU completion. Frame intervals cover the entire loop.

| Camera | Draw calls | Triangles | Line segments | Mean CPU (ms) | Mean frame interval (ms) | 95th percentile interval (ms) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Skyline | 124 → 116 | 167,962 → 141,030 | 185,292 → 53,892 | 5.78 → 4.86 | 16.80 → 16.79 | 19.4 → 17.9 |
| District | 119 → 111 | 153,270 → 126,062 | 176,904 → 45,072 | 5.59 → 4.19 | 16.68 → 16.68 | 18.9 → 18.1 |
| Street | 116 → 107 | 145,098 → 117,698 | 174,276 → 42,228 | 4.62 → 4.88 | 16.67 → 16.68 | 20.6 → 18.6 |

The updated scene also submitted 1,100 star points per frame. The first run stayed near 60 frames per second in all three views. Street-level submission took 0.26 ms longer on average in that run. Frame intervals include display pacing and cannot establish equivalent performance on every GPU or in a long-running live Crypto City session.

A second run of the updated scene recorded 16.81, 16.69 and 16.68 ms mean frame intervals in the same order. The corresponding 95th percentiles were 18.1, 17.8 and 18.3 ms. CPU submission averaged 4.09, 3.68 and 4.68 ms. Street-level submission was again slightly higher than the original sample, this time by 0.06 ms. The two street samples used 107 and 108 draw calls as the vehicles moved between detail levels.
