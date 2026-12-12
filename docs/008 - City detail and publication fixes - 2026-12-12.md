# City detail and publication fixes

Working on local `dev` from `d5c2c96afb3`. Follow audit 006 and keep the shared selector and 1 px panel outlines from 007. Preserve the feeds, tower values and envelopes, rank and district membership, picking, routes, camera timing and quality settings.

## Comparison plan

Use the same 150-asset Market snapshot and camera poses as note 001. Compare the baseline against the updated production build using the same viewport and quality. Review Crypto startup and continuing growth with controlled trades, check both flights, all six palettes, responsive overlays and the share image. Keep the probes in disposable copies outside the app.

## Data and interface

- Recent completed three-second windows still drive the one-minute buy total. Require 40 adjacent windows from a continuous feed session before comparing minutes. Distinguish an empty previous minute, a true change over 999%, connection loss and simulated data. The city value and largest block now follow the tower revision, including the first tower.
- Preserve tiny positive quotes, label Market snapshots by time, and match the small skyline to actual tower IDs. Shorter descriptions explain the height and interval encodings. Compact panels keep the selector and 1 px frames. The notice stays near the lower controls.
- The initial 13 focused metrics and card tests passed.

## Architecture

The core material carries the city, district motif, ground contact and rise progress in a fourth instance component. The façade uses the final floor grid. Existing growth timing drives the drawing, glazing and room lights. Reduced motion bypasses the light sequence. Entrances belong to ground segments, with paired fins, lintels or a recessed top band repeated in the hover drawing. Footprint pixels determine the line hierarchy. The hover leader reads the same animated roof coordinates as the beacon after tower transforms.

## Rendering checks and adjustments

- Market discs compete by the existing gainers order with manual and flight priority. Project after clearance. Use the actual pixel radius, cached panel bounds and an extra 6 px to reopen a hidden disc. Keep text level and fit the full ticker. A blocked face fades away, leaving the modelled roof detail. Candidate lists are per scene and the old pairwise lot comparison is gone.
- The in-app browser caught a layout hook outside the canvas and a reserved GLSL identifier. Moved the pass inside the scene and corrected the shader before measuring the candidate. A low street comparison then exposed a pre-existing height error. The 8100-series seeds had placed roads over 3.6 units above the deck, with their cars at another height. Limit depth offsets to six small steps. The car follows the road elevation with its route, phase and speed unchanged.
- Entrances vary in width and the secondary faces are dimmer after reviewing the street shot. The ground material shows short arcs at the Market layout tiers or a small mark at the first Crypto tower. Dark-centred road strips end at their lots. Paint and windscreen tints use the existing vehicle phase.
- The grove floor replaces the additive tree glow draw. Tree tips and faces have baked colours. The mid-range geometry extends into the valley, with conifers following sheltered folds. Coat tones and feather shading vary without adding walkers, birds or animation loops.

## Interface and data verification

- Tested in the in-app browser with a local production copy of the app. Used the checked-in 150-asset Market snapshot `ccd7eac1` from 22 October 2026 at 08:58 UTC and the built-in Crypto mock stream. No external feed was needed for these comparisons.
- Scanned all 150 quotes through the actual card formatter. Every positive price remained positive. PEPE, BONK and SHIB showed 0.00000441, 0.00000304 and 0.00000499 USDT respectively. Market breadth was 18 up and 128 down. The other four were neutral. Tests include all-positive and all-negative samples, the top nine ordered by quote volume and a hover outside those nine.
- Checked BTC startup, switching cities, all six assets and reduced motion. In first-block checks the total and largest block matched the first visible tower, including $21.67K in BNB and $33.30K in XRP. Flow is a separate rolling sum. BTC progressed from gathering data to a 51% decrease during a growing session. At one and two minutes the renderer reported 294 and 493 geometries and two textures on the initial implementation. The city grew throughout. These counts do not measure heap usage.
- A separate offline run used the actual engine and aggregator with a controlled socket, clock and empty REST backfill. No startup trades triggered the automatic simulated feed. In a separate stream of one $6,000 buy per second the panel gathered history, reached $360K and Flat, showed reconnection on a forced close, then gathered two new complete minutes before showing Flat again. Feed transport, grace period, fallback policy and trade aggregation are unchanged.
- Verified button centres with mouse and keyboard help open separately at widths 641, 644, 720, 768 and 860 px at 720 px high. The first 844 × 390 check caught keyboard help over the information button. Limited help height and retested. At 844 × 390 the four panel rectangles now occupy about 40% of the screen, down from about 65% in audit 006. Checked expanded information, 390 × 844 first visit and dismissal, the 320 × 568 menu and scrolling to LUNC at 320 × 352.
- Ran the Market and growing BTC flights to completion at normal speed, about 76.8 and 71.3 seconds respectively. Reviewed return to the controls, close passes and roof attachment. Checked desktop at 1280 × 720, 1600 × 1000 and 1920 × 1080. The snapshot contains 18 gainers, so the 50-candidate case also has a synthetic collision test. The painted labels can still be occluded by an actual nearer tower.
- The [share image](../public/ds_web3cities_ogimage.png) uses a clean Market flight frame at 14 seconds, the existing logo and Dawid's credit. The public and root copies match. Checked the full 1200 × 630 image, a 360 px thumbnail, centre crops and the new logo favicon at 16 and 32 px. No capture code is shipped.

## Render cost

Trial builds reduced the number of triangles but some runs used more CPU, especially at low quality. Three still performed bounds tests, geometry uploads and depth projection for the individual meshes with hidden materials. The final implementation temporarily disables the source layers just during submission, restoring them in a `finally` block. Non-batched children remain visible. Segment-local matrices update when properties change. Animated parents still propagate world transforms every frame. Unit-size geometries skip an unnecessary scale operation.

Compared against `d5c2c96afb3` on the same local setup with a 1280 × 720 drawing buffer. Each quality level alternated the original and updated production copies three times, with 150 frames at each of three poses per run. Allowed 18.5 seconds for entry and 1.2 seconds to settle between poses. The table gives the median of each measure across the three runs, original → updated. CPU time covers world matrix updates, batch processing and render submission. Frame p95 is the interval under which 95% of the frames fell.

| Quality | View | Draw calls | Triangles | Mean CPU ms | Frame p95 ms |
| --- | --- | ---: | ---: | ---: | ---: |
| High | Skyline | 114 → 114 | 144,994 → 139,926 | 4.23 → 3.60 | 17.7 → 17.5 |
| High | District | 110 → 109 | 137,946 → 132,678 | 3.64 → 3.29 | 17.4 → 17.4 |
| High | Street | 107 → 107 | 132,310 → 127,158 | 3.58 → 3.25 | 17.5 → 17.2 |
| Low | Skyline | 113 → 113 | 97,562 → 92,785 | 3.72 → 3.16 | 18.6 → 18.2 |
| Low | District | 109 → 108 | 85,378 → 80,533 | 3.34 → 2.80 | 18.3 → 18.0 |
| Low | Street | 106 → 106 | 79,946 → 75,205 | 3.05 → 2.76 | 17.8 → 17.7 |

- Frame averages stayed close to 60 fps. The largest increase in median mean interval was 0.11 ms on the high skyline. All six CPU medians fell by 9–16%. The wide view used 251 GPU geometries and eight textures, down from 1,602 geometries on high or 1,140 on low and 11 textures. These are counts, not bytes.
- Local navigation to the load event, including the comparison harness, took 59.8 → 68.2 ms on high and 50.2 → 67.4 ms on low. These small samples do not measure first usable city, production network load or isolated GPU time. The shared camera chunk grew from 245.42 kB gzip in the audit to 248.79 kB. The larger share image loads separately from the interactive view.
- A separate renderer check used 48 camera, height and rise combinations. Verified source and instance matrices, a textured child, camera layer filtering, cleanup and restoration on an interrupted render. In the browser the PHA card followed the actual roof, showing rank 54 and +13.00% on selection. Compared the three views with a local slider outside the application.

## Final checks

A final direct link with `?mode=crypto&asset=LUNC` reproduced a pre-existing blank screen. The validator had accepted mixed case but returned the unnormalised key to the preset lookup. The URL parser now normalises both fields and the type guard checks exact preset keys. Tested all six uppercase assets, whitespace and unsupported input. Verified the production preview opens LUNC, switches to BTC and restores the original uppercase link on Back. No change to canonical outgoing links.

`npm test && npm run build` passed all 44 tests, TypeScript and Vite. The existing large-chunk warning remains. `git diff --check` passed. Verified the built share image and favicon match their public files. No changes to launch commands or dependencies. All work is local on `dev`.

Before publication, check an actual lower-powered phone, Safari, assistive technology and production feed freshness. The viewport simulations and controlled trades cannot establish those results.
