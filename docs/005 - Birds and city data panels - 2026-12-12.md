# Birds and city data panels

Scope on local `dev` covers both city modes and the shared Syne UI. Preserve bird counts, timing, building avoidance, city data calculations and desktop/mobile visibility. Keep the existing tower hover card design as the reference for the data panel.

## Baseline and approach

The original bird in each scene was a three-sided cone with a scale oscillation. Replace only the drawing and pose with a single instanced flock, articulated wings, faceted body and directional tail. Inspect the result from above, from the side and at normal city scale.

At 1280 × 720 the BTC data panel measured 360 × 316.4 CSS pixels. At 644 × 720 it measured 298 × 307.4. Keep these widths and stay under the original heights. Use the existing metrics and visualise the activity behind them without invented series. Keep the current mobile visibility rule.

The existing Latin Syne variable font includes `lnum` and `pnum`. Local shaping confirmed distinct lining glyphs for all ten digits and different advances for 1 and 9. Use the product owner's requested proportional lining style across the interface, including controls and the tower hover card.

## Bird rendering

Both flock simulations feed the same geometry, heading, climb and flight phase into one instanced draw per scene. A small vertex shader bends the shoulders and wrists separately. The body, bill and notched tail remain rigid. Reused buffers hold individual poses and colours. The original population limits and paths remain in the scene files. At a distance the flock is dimmer so it stays subordinate to the skyline.

## UI direction

Group the city total and a small isometric skyline above the largest block, then show a one-minute buy profile alongside its trend. Market City uses the same space for breadth and the volume leader, gainer and loser. Keep field values as structured data so the browser does not need to parse formatted strings. The skyline is a schematic, not a map. The quantitative charts use actual buy windows and advancing or declining asset counts.

## Final details and verification

- The Crypto skyline depicts the highest-value buy and up to eight other recent buys. The Market version uses up to nine assets by volume rank. Heights are compressed for legibility. The buy profile groups the same events as the current one-minute total into 20 three-second intervals, oldest on the left. The split bar excludes neutral assets as before. All six Crypto presets supply their own unit and accent.
- The total and breadth headings take the place of redundant headings and suffixes. The panel retains its accessible city data name, financial values and mode explanation. The shared body and form controls use `lining-nums proportional-nums`. The tower styles inherit these settings through longhand font declarations.
- In the app at 1280 × 720, the BTC panel is 360 × 286 and Market is 360 × 302. At 644 × 720 BTC is 298 × 274. The compact panel fixture with long Market values is 298 × 306. Checked typical, long, loading, empty and flat examples for overflow. Verified the existing hidden panel at 390 × 844. Confirmed proportional lining figures in the rendered UI including a tower tooltip.
- Inspected both scenes in the in-app browser using the Market snapshot and a BTC mock feed. Reviewed the bird from six angles in an isolated WebGL preview using the shared model. No browser errors during the final checks. The 30 fps recording is a model preview, not a scene performance benchmark. No full frame-rate comparison was run.
- Targeted scene and data tests passed (11). The six hover card tests passed. `npm test && npm run build` passed all 31 tests, TypeScript and Vite. The shared scene bundle still triggers the existing 500 kB warning. `git diff --check` passed. No new project dependencies or startup changes.
