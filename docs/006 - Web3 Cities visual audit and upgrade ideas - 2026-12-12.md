# Web3 Cities · Pre-publication visual audit

12 December 2026 · Local `dev`, including the five visual passes in notes 001–005. Recommendations only. The application and live site are unchanged.

[Seven visual upgrades](#the-visual-upgrades) · [Publication checks](#what-needs-attention-before-publication) · [Performance and comparison method](#how-to-decide-whether-an-upgrade-earns-its-place)

## What I would ship

**Make the city read clearly at three distances.** From orbit, I want to spot the landmark and understand the shape of the city. Halfway down, I want to recognise the district. At street height, I want to see where a car is going, where a building opens and how small a person is beside it.

The most revealing moment is the start of the Market flyover. The panels recede, most coin discs fade and the same buildings suddenly make a much stronger composition. At the other end of the flight, a beautifully lit tower can still meet a featureless black floor. Those two views set the priorities.

| Order | Work | Visible payoff | Rendering risk |
| --- | --- | --- | --- |
| First | Resolve the display issues below | People can trust the numbers and reach the controls | Low |
| 1 | Separate silhouettes, wirework and coin markers | A much clearer first impression in a dense city | Low to medium |
| 2 | Design the first two floors and the streets between them | A sense of scale everywhere the camera goes low | Medium |
| 3 | Light the groves and soften the mountain foot | The city and its surroundings belong to one landscape | Low |
| 4 | Give a new block a distinctive moment of arrival | A trade becomes architecture before your eyes | Medium |
| 5 | Repeat district details in the architecture and hover cards | Recognisable neighbourhoods without extra labels | Low |
| 6 | Separate the road surface, traffic and moving silhouettes | Small movements read clearly during both flights | Low to medium |
| 7 | Refine the panels, mobile notice and sharing image | A consistent first impression from thumbnail to city | Low |

**My release pick** is the display fixes, upgrades 1–3 and the new sharing image. The arrival sequence is the first creative experiment I would try after that.

**Keep intact** the dark ground, faceted silhouettes, luminous diagonals, palette of each asset, Syne with proportional lining figures, actual data and scoring, tower dimensions and placement, park routes, unmarked walks, traffic, picking, beam attachment, camera controls, flyover paths and durations. Keep the wide areas of darkness. They make the lit areas feel valuable.

## What needs attention before publication

These are visible problems I could reproduce or trace. They have a different priority from the art direction.

| Priority | Evidence | Recommended correction and acceptance check |
| --- | --- | --- |
| P1 · Controls | At **644 × 720** the two upper panels overlap by 86 px. The centre of the information button hits the Market tab. Keyboard help also slips under the data panel. | Let the brand panel shrink to its contents before the two meet. Fit help to the free rectangle and draw it above the other panels. Test every button centre with both menus open separately at 641, 644, 720, 768 and 860 px wide. |
| P1 · First block | In a BTC mock run, a tower and **$14.56K** of buy flow appeared while city value and largest block both read **$0**. Towers append after the event render. The metrics cache watches the array identity, while the tower list changes in place. | Refresh tower-derived fields with the existing tower revision. Verify one completed interval followed by silence, a new record, a park slot and an asset switch. A visible first tower should never need a second trade to populate its card. |
| P1 · Price precision | The current formatter produced **0.0000 USDT** for three positive prices in the 150-coin fixture. PEPE was 0.00000441, BONK 0.00000304 and SHIB 0.00000499. | Keep four decimals for ordinary prices. Show enough decimals to preserve small nonzero quotes. Test those three labels, the longest ticker and a true zero at narrow widths. |
| P1 · Data state | A mock-feed city still describes itself as live. The local Market fixture from 22 October also displayed live wording. This says nothing about the freshness of the published site. | Use the existing caption space for **Simulated activity**, **Connecting** or a dated snapshot when applicable. Keep the normal live view clean. Confirm the label follows the actual source, including automatic fallback and recovery. No new polling. |
| P1 · Flow trend | In a constant-flow replay the same rate read **Up 999%** at 60 s, **Up 100%** at 90 s and **Flat** at 120 s. A missing prior minute gets a $1 denominator. Large changes are capped. | Keep the current minute visible. Show **Gathering data** without a directional arrow until two complete comparable minutes are available. With a verified empty previous minute and positive flow, use **New activity**. For a real change above the cap show **>999%**. Test a feed gap as well as startup. |
| P2 · Landscape | The four Market panel rectangles occupy about **29%** of 1280 × 720 and **65%** of 844 × 390. Only 170 px remain between the lower cards in landscape. | At short heights keep the same actions and figures. Reduce the empty brand width, combine the current-world title and controls into a compact row, and trim repeated prose before shrinking type. Make sure a tower can be inspected with a legible skyline behind it. |
| P2 · Hover accuracy | The hover dot follows the lot centre. **26 of 150** Market roofs and **4 of 40** BTC roofs in the sampled layouts sit far enough off-centre that the lot centre falls outside the top rectangle. | Reuse the actual animated roof centre and offset already used by the beacon. Keep the original hit area. Test a split tower from four angles while it grows and while orbiting. |

**One metric distinction matters for the artwork.** Crypto tower values use the block’s total traded volume and price. The one-minute chart sums buy-side quote volume. A park may occupy a block slot. The tallest tower follows the height score, while the largest block follows value. Preserve these distinctions. A matching light or icon must never suggest that a particular flow bar, the beacon and the largest block are necessarily the same event.

## The visual upgrades

### 1 · Let the skyline breathe

**Give the wireframe a hierarchy.** Keep the outer roof and vertical edges legible. As the face becomes small on screen, soften internal diagonals first, then secondary horizontal seams. Bring the full drawing back smoothly at close range. The selected tower stays crisp. Use projected width so a small distant building and a nearby narrow one behave consistently.

In a temporary Market render, reducing both the distant outline and diagonal glow exposed more of the amber and olive faces. At the strongest setting, the roads became brighter than the architecture. **Keep the diagonal reduction, retain more of the outer edge, and lower the secondary street glow at the same distance.** Use the current opacity controls and the existing window-detail fade. Do not add a scene-wide blur or fog filter.

**Make the coin discs behave like a set of labels.** I saw PROM overlapping ARKM and other discs partly covering roofs. The code already fades overlaps, but compares approximate centres before final clearance. It also compares volume rank for a group selected mainly by gains. Preserve the existing ranking and eligibility rules. Change only how competing marks are painted.

- Check the final on-screen ring size and position against other active rings and the four occupied corners. Keep the existing hover, selection and flyover priority.
- In a conflict, retain the leading face at readable contrast. Reduce the competing face to a fine rim or small roof mark until space opens. Leave its tower equally selectable. Hold the decision briefly near the boundary so labels do not flicker or trade places.
- Reserve the strongest rim for the current subject. Use a quieter edge on the rest. In this snapshot only 2 of 18 gainers supplied a logo path. Give the text version equal care. Test Syne lettering in the existing cached texture, especially on SOXSB and USD1. Keep the ticker horizontal and let the rim carry any movement.
- Start with the existing projected-marker registry. Measure the cost with the 10- and 50-candidate limits. Avoid another whole-city scan. Check the effect at normal speed and paused.

**Why this comes first.** A geometric check of 120 evenly spaced headings around the same Market layout found at least one potential badge overlap at 116 headings at 1280 × 720. That is a crowding estimate before fading and depth occlusion. It explains why tuning one camera angle cannot solve it.

### 2 · Give buildings a ground floor, a top and an address

**At the base**, replace the lowest row or two of ordinary windows with a darker stone plinth, a recessed entrance and a narrow lit lintel. On a small tower use one inset door. On a broad podium use a double-height glazed lobby divided by narrow piers. Keep the first hint of warm light exactly where a person would enter. Apply it only to segments that touch the ground.

**Where roads meet walls**, let the line disappear into a short dark threshold with a small edge of reflected light. At a real endpoint this reads as an entrance. At a crossing without a junction, keep both traces uninterrupted. Cars keep the same paths and speeds. The goal is to remove the impression of bright lines and headlights running into solid glass.

**On roofs**, retain the current recessed deck. Turn some bright lids into a narrow perimeter parapet around a dark service well. Use two parallel vent strips on wide roofs, an inset lantern on small stepped crowns and a single slit on fins. Keep the highest point unchanged. In a downward flyover the roof should tell you which building you just passed.

**On the nearest façades**, give adjacent floors related uses. A lit corner office can wrap around a corner, a mechanical floor can have a continuous dark grille, and a recessed volume can carry one longer strip of light. Keep most windows quiet. Reuse the stable building seed so rooms stay put during growth and refresh. Suppress details that are smaller than a pixel. Test the existing material first and reject additions that make close full-screen walls expensive.

### 3 · Connect the city to the valley

**Light the grove from the same direction as the mountain.** The Market park pass showed nearly black cones with bright white edges. A walker was visible underneath, but the grove read like an unfinished part of the model. In an isolated comparison, adding a dark face gradient to the existing cones and reducing the wire brightness separated the trees from one another. Keep a little more shadow than the amber trial. The tips should pick up the sky, the trunks should disappear into shade and the people should remain the brightest moving details.

- Bake the light and dark facets into the shared tree geometry once. Use the existing per-tree tint. Keep the polygon count, walker count, timing, fireflies and unmarked routes. Inspect the same grove from above and from the pedestrian side.
- Give the grove a thin, irregular pool of dark ground colour that fades into the deck. Use existing lot dimensions and colours. Keep walkers visible in the gaps. Skip this extra ground treatment if it needs another transparent layer or a draw per lot.
- The mountains already have three moving ranges, stars and foothill conifers. In a sparse city, the sharp line between the forest and a broad black annulus is more conspicuous than any missing peak. Carry the foothill colour a short distance into the outer ground gradient. Break up the transition using the existing slope heights. Leave dark gaps so the grid recedes into the valley.
- Reduce contrast in the furthest rock faces, let one side of the highest crests catch light, and allow the tree line to descend in sheltered folds. Keep the night sky mostly empty. Judge the result through a full orbit so it works when the tallest peak moves behind the beam.

### 4 · Give the arrival of a block a signature

The most distinctive moment available to Web3 Cities is the instant a graphic becomes a building. The hover card already looks like an architectural drawing. Let visitors see that same drawing become inhabited.

| Existing moment | What the eye should follow |
| --- | --- |
| First part of the rise | Two short corners of the final footprint catch light. A dark mass starts to lift between them. |
| Middle | Thin edges lead. Glazing follows just below the rising edge. Windows stay assigned to their final floors. |
| Last part | A few groups of rooms light up, then the entrance settles to its everyday level. If a record is already being celebrated, its beam owns the brightest moment. |

Use the existing reveal clock and materials. No extra duration, sound, travelling particles or permanent pulse. Start in Crypto, where a single arrival can be read. In Market, let the existing stagger carry the effect with much less contrast. During mass updates keep completed towers steady. With reduced motion, use the settled lighting immediately.

**The first 30 seconds need special care.** A first BTC tower surrounded by darkness is a powerful image. Give its base a precise origin mark using the existing ground graphic. Keep the empty grid clean before the first event. In the existing disabled flyover control, indicate that the city is forming. In Crypto the actual gate includes ten towers and ground readiness. Never promise a countdown. Keep the camera and button availability unchanged.

### 5 · Make districts recognisable without new labels

Use a restrained architectural motif twice, once on the street and once in the existing hover illustration. A visitor should be able to remember a district after moving away.

| World | Spatial cue | How to keep it truthful |
| --- | --- | --- |
| Market | Echo the rank diagram in occasional short arcs on the ground. Let the active ring gain contrast while a tower is inspected. | The fixture has volume ranks 1–10, 11–50, 51–100 and 101–150. Follow the actual tier and existing layout. Avoid exact-looking circles through lots displaced by the layout solver. |
| Crypto | Give each group of 28 built towers a shared detail such as paired entrance fins, a dark lintel or a recessed roof band. On hover, pick up that detail on the selected building and its drawing. | Use actual district membership. The neighbourhoods can interleave and the last group can be incomplete. Never enclose them with invented borders. |

Keep each palette recognisable in a crop where the sky and interface are missing. Try these as variations of existing materials within the same building envelopes. The motif identifies the city. It carries no price signal.

| City | Detail to try | Restraint |
| --- | --- | --- |
| BTC | Copper entrance frames and small amber lanterns on setbacks | Reserve the richest gold for the existing record signal |
| ETH | Cool vertical reveals with crystalline pale edges | Keep some warm rooms for scale |
| SOL | Slender mint mullions with a violet shadow inside recessed bays | Keep the skyline free of added glow |
| BNB | Paired brass lintels and broad, dark roof wells | Hold the bright mountain faces below the beacon |
| XRP | Graphite reveals with one fine silver edge | Preserve a dark face between white outlines |
| LUNC | Closely spaced blue service bands and a pale cyan roof inset | Keep the blue on the structure so it stays distinct from ETH |

### 6 · Make motion visible where it matters

- **Streets.** Give the existing main routes a dark centre and two restrained edge highlights. Keep local links hairline-thin at distance. A car’s moving white nose and red tail should appear in the gap between them. Use the existing route strip and vehicle colours. Check crossings at a shallow angle, where additive strips can turn white.
- **Traffic.** Vary roof tone and windscreen darkness by stable vehicle seed within the current vehicle batch. Retain the single distant silhouette, existing headlight cones, speed and route. Avoid adding new vehicle types until a viewer can reliably distinguish the current one in a normal flyover.
- **People and birds.** Give each pair of walkers slightly different coat values from the same palette. Keep their routes unmarked. The articulated birds are already convincing nearby. A pale underside and darker upper wing can make banking legible against both deck and sky. Avoid extra flocks and extra animation loops.
- **Flyover.** Keep the route. Use the existing camera movement to reveal the work. On approach the grove should separate from the ground, during the crossing a lobby and a passing car should hold attention, on ascent the illuminated crown should take over, and on return the streets should recede under the roof silhouettes. Restore secondary badge contrast gradually inside the existing return fade. Keep Exit, Restart and manual interruption intact. Do not invent a park visit when a city has no park.

### 7 · Finish the frame around the city

**Corner panels.** At 1280 × 720 the upper-left panel is 400 px wide for a roughly 132 px mark and a 42 px information button. Fit the closed panel to those two elements and a comfortable gap. Retain the current expanded reading width. In the selector, a small line in each preset colour can preview the destination. Use the same line beside the selected asset. Keep the neutral shell and selected-state text so colour is never the sole cue.

**Explain one relationship per mode.** Replace repeated general copy in the existing lower-left space with one specific sentence. For Market, try “Taller buildings highlight stronger gains. The inner districts group the most traded assets.” For Crypto, try “Each tower represents a three-second trading interval. The beam marks the tallest tower.” Keep metric definitions accurate. Avoid a new tutorial or permanent legend.

**Keep numbers still as they change.** Retain proportional Syne. Reserve an end-aligned column for the amount and its unit. Keep the illustration and labels stationary as values move between K and M. If an asset matches an item already represented in the small skyline, highlight that item on hover. Leave the schematic alone when the tower is absent. Never move a bar to claim a match.

**Phones.** At 390 × 844 the desktop notice sits over the first ETH towers. Position it close to the existing lower panel when space allows. Preserve Continue and dismissal. Keep the mobile controls and intentionally smaller feature set. Test the smallest menu with the final asset visible after scrolling. Use default Syne tracking and remove unnecessary small uppercase labels before reducing the type size.

**Sharing and entry.** The [current share image](../public/ds_web3cities_ogimage.png) shows the earlier branding, undecorated towers and cropped UI in two corners. Capture a clean frame from the real Market flight, just above the roofs, with one foreground setback, a lit route and distant mountains. Place the current logo and credit in a dark area clear of the main tower. Check a small thumbnail and centre crop. Use the existing mark for the missing favicon. Keep both outside the 3D rendering path.

## What I would leave out

Full-screen bloom would merge the bright wirework and labels. Reflections, dynamic shadows for every building, depth-of-field blur and moving cloud layers all compete with the data and add rendering cost. More cars, marked paths, animated signs, counters, permanent district names and additional panels would make the scene busier. Revisit an idea only if it solves a visible problem at an actual viewing distance.

## How to decide whether an upgrade earns its place

1. **Compare three stills and two moving passages.** Hold the snapshot, camera, field of view, elapsed time, viewport and quality constant. Compare a thumbnail of the orbit, a full district and a low street view. Watch the park-to-centre transition and landmark-to-orbit return at normal speed. If a change only looks good at inspection zoom, lower its priority.
2. **Protect the data.** Compare tower count, position, dimensions, rank, colours carrying market meaning, hovered identity, record selection and chart totals on identical inputs. Recheck a quiet start, missing history, large buys, a new record mid-flight, weak and strong markets and small asset prices.
3. **Protect performance.** Start with changes that reuse current geometry, materials and instance buffers. Require no additional steady draws for the first pass, no per-building lights, no extra render pass and no per-frame UI rebuild. Hold resolution and quality constant. A shader can still slow the GPU with the same draw count.
4. **Prove the result.** Alternate baseline and candidate at least three times per view. Compare the median run’s slow-frame timing, CPU submission, drawn geometry, memory growth and loading cost. If the candidate repeatedly loses outside normal baseline variation, simplify or drop it. Include a sustained growing Crypto session, a busy Market layout, the two full flights and a lower-powered phone. Preserve the quieter reduced-motion path. The current samples cannot guarantee future performance.

<details>
<summary><strong>Evidence, technical findings and implementation pointers</strong></summary>

### What I checked

- Local `dev` at `d0c133b2cfa` plus the existing working changes. Used the in-app browser, the 150-asset Market snapshot and controlled **mock** trade streams. Inspected both flyovers, both hover cards, branding and help, mode switching, first-block and settled views, phone menu and first-visit notice. Checked all six Crypto themes, including compact desktop views with the reduced-motion option.
- Viewports included 1600 × 1000, 1280 × 720, 980 × 720, 960 × 720, 844 × 390, 644 × 720, 390 × 844 and 320 × 568. The landscape percentages use panel bounding rectangles, not opaque-pixel coverage. Mobile sizes were simulated. Physical touch, Safari, assistive technology and production feed freshness remain unverified.
- Applied the actual hover formatter to all 150 local prices. Rebuilt roof segments from the earlier Market and BTC camera fixtures with the current geometry function. The roof counts describe plan geometry. Perspective determines how many misalignments a viewer notices.
- For the badge estimate, projected the ten priority marks every 3° at a 145-unit orbit radius, height 52, aim height 9 and 50° field of view. Used final clearance and ring radius before stagger, depth testing and fades. Real orbit screenshots independently showed overlapping marks.
- Tested the line and tree treatments in a disposable copy at fixed viewpoints. Only those two visual ideas were tried in the renderer. The performance figures below measure the current application, before either treatment.
- `npm test` passed all 31 tests. `npm run build` passed TypeScript and Vite. The shared `city-camera` chunk still raised a size warning at 885.71 kB minified, 245.42 kB gzip. `git diff --check` passed. The Impeccable source scan of `src` and `index.html` reported zero findings. It did not catch the rendered overlaps or data-state issues.

### Technical review

These are qualitative review scores out of four. They describe the inspected surfaces and carry no accessibility certification.

| Dimension | Score | Reason |
| --- | ---: | --- |
| Accessibility | 2 | Named buttons and gentler motion exist. The rich tower tooltip depends on hover. The entire updating interface sits in a polite live region. Check announcements and keyboard access before expanding it. |
| Performance | 3 | Batching and detail limits work in the sampled views. The shared chunk, large displays and growing Crypto sessions deserve attention. |
| Theming | 3 | All six palettes read distinctly. The fixed warm shell and some hard-coded lighting are most visible in cool cities. |
| Responsive layout | 2 | Portrait controls fit. Narrow desktop and short landscape have confirmed collisions. |
| Implementation consistency | 3 | The shared diagrams and scene geometry agree in many places. Roof anchoring and the separate panel update clocks are the main exceptions. |
| **Total** | **13/20** | **Strong visual identity, with specific presentation issues to address before release.** |

### Current performance sample

Local production copy with the checked-in 150-asset Market snapshot `ccd7eac1`, 1280 × 720 drawing buffer, high and low quality, 150 frames at each camera. The sampling method follows [note 001](001%20-%20City%20visual%20fidelity%20-%202026-12-12.md). Each row lists the last frame’s counts and timings over the sample.

| Quality | View | Draws | Triangles | Lines | CPU mean ms | Frame mean ms | Frame p95 ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| High | Skyline | 114 | 145,774 | 53,892 | 4.89 | 16.81 | 18.6 |
| High | District | 109 | 130,854 | 45,072 | 4.00 | 16.68 | 17.7 |
| High | Street | 106 | 122,526 | 42,228 | 3.37 | 16.67 | 17.7 |
| Low | Skyline | 114 | 98,642 | 51,867 | 3.28 | 16.68 | 18.5 |
| Low | District | 109 | 85,762 | 43,047 | 2.84 | 16.71 | 18.8 |
| Low | Street | 106 | 78,454 | 40,203 | 3.14 | 16.67 | 19.6 |

CPU covers scene matrix updates, instance processing and render submission. Frame p95 is the interval under which 95% of sampled frames fell. Neither isolates GPU time. A separate high-quality 1600 × 1000 sample recorded 120, 110 and 105 draws with p95 intervals of 18.7, 17.7 and 17.7 ms respectively. The short side of the viewport changes the badge budget at 900 px, independently of the quality setting. Test both sides of that threshold.

**Where to look first**

| Change | Existing code to reuse |
| --- | --- |
| Labels and line hierarchy | [Market discs and tower materials](../src/scene/TopCoinsSkylineSandbox.tsx), [Crypto tower materials](../src/scene/BtcSpotBuysSandbox.tsx), [batch opacity](../src/scene/RenderBatches.tsx) |
| Entrances, roofs, growth | [Façade shader](../src/scene/towerFacade.ts), [building segments](../src/scene/towerSegments.ts), [marker attachment](../src/scene/TowerMarkers.tsx) |
| Landscape and life | [Terrain colours](../src/scene/terrain.ts), `ParksLayer` in both scene files, [walkers](../src/scene/ParkWalks.tsx), [traffic](../src/scene/TrafficParticles.tsx), [birds](../src/scene/birds.ts) |
| Data and overlays | [Metrics](../src/ui/cityMetrics.ts), [data panel](../src/ui/city-data-panel.tsx), [prices](../src/ui/tower-hover-card/data.ts), [roof projection](../src/scene/hover-hud.tsx), [controls](../src/ui/Web3CitiesUi.tsx), [layout](../src/styles.css) |
| Flight checks | [Route planner](../src/scene/cinematicFlyover.ts), [camera](../src/scene/city-camera.tsx), [focused tests](../tests/cinematic-flyover.test.mjs), [local checks](../-%20START.md) |

</details>
