# Tower hover cards

Local work on `dev` for the two tower details in Market City and Crypto City. Keep the existing hover trigger, data sources, calculation rules, asset colours and camera controls. Both scenes used separate copies of the same 220 × 122 overlay, with inline positioning and compressed lines of metrics.

## Decisions

Use a shared, read-only card. Give the primary value and its unit the first line of sight. Expand the existing shorthand for logarithmic USD, height score, tower height and price. Keep the signed 24-hour change, compact dollar amounts and the original decimal precision. Market rank refers to quote volume. A coin's ticker and base asset normally coincide, so show the asset once when identical.

The diagrams must respond to the hovered tower. Use the same tower segments as the renderer for the elevation, and the original base width and depth for the plan. Crypto districts are append-order groups of 28 towers, excluding park slots. Plot the actual positions in the group. In Market City the concentric districts are volume tiers. Keep these distinctions visible. Check both cards in the running city, including near the viewport edges, with a 720px desktop height and on a narrow screen.

## Implementation

`TowerHoverCard` is a named export of `src/ui/tower-hover-card/tower-hover-card.tsx`. Both variants require a tower. The `market` variant reads the snapshot fields and uses the city accent. The `crypto` variant takes the active preset and the district's current members as well. The data view is a tooltip with text and definition lists. The drawings are supplementary and excluded from accessibility output. It does not take pointer events or focus. The existing canvas hover interaction remains the trigger.

`src/scene/hover-hud.tsx` now owns the shared roof projection, placement subscription, and connector. It measures the card and the corner panels at mount and on resize. The frame store updates the label transform and line endpoints directly. There is no second WebGL view, camera, feed or animation loop. The diagrams use inline SVG paths and the existing colour and typography sources.

## Iteration

The first narrow-screen review showed too little clearance under the building sketch. Reduced it slightly and replaced the crossed rectangle with a gridded, dimensioned plan. At 320px the volume rank label wrapped, so the two footer drawings shrink on the narrowest screens. A positioning test found that at 640 × 360 the original full width could place the roof under the card. The short landscape layout now reserves space beside the card. Retain the preferred side during orbit to avoid jumps at the centre.

## Verification

- A short desktop inspection at 1024 × 600 exposed an overlap with the data panel. The layout now considers both sides and can tighten the gap above a roof. Verified the regression with the observed panel positions. A subsequent browser check found no intersections with the four corner panels during the tested hover at 1024 × 600 or after resizing to 1280 × 720.
- Checked the actual app in the built-in browser using the Market snapshot and the BTC mock feed. Reviewed the map in districts 1 and 3, dismissal, the mode switch, and desktop and phone layouts. No console errors or warnings were reported during the final interaction check.
- Rendered the production card in isolation with both screenshot examples, five additional Crypto palettes and all 150 entries in the local snapshot. All 157 examples passed measurements for overflow and wrapped labels at 320 × 640, 390 × 844, 640 × 360, 768 × 720, 864 × 720, 1024 × 720 and 1440 × 900. The two example drawings use fixture geometry to illustrate the supplied values. In the app, geometry and district positions come from the scene. The elevations compress tall buildings to show the architectural details. The base plans preserve width-to-depth ratios.
- `node --test tests/tower-hover-card.test.mjs` passed all six checks. `npm test && npm run build` passed all 20 tests, TypeScript and the production build. Vite still reports the existing large shared chunk warning. `git diff --check` passed. No dependencies or deployment settings changed. No new frame-rate benchmark was taken for this UI follow-up.

## Component examples

Both examples run within the existing scene parents, which provide the tower, preset and member slice. The shared tooltip requires the normal app stylesheet and no data provider of its own.

```tsx
import { TowerHoverCard } from '../ui/tower-hover-card/tower-hover-card';

const market = <TowerHoverCard variant="market" tower={marketTower} />;
const crypto = <TowerHoverCard variant="crypto" tower={blockTower} preset={preset} members={districtMembers} />;
```
