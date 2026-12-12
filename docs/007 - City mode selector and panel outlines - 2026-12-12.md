# City mode selector and panel outlines

The starting point is local `dev` at `06211b91c18`. This pass covers the mode switch and the outside edges of the brand, city data and current world panels. Keep the existing worlds, URL history, feeds, flyover controls, panel dividers and individual button outlines.

## Design and checks

Replace the desktop tabs and nested phone menu with one control. Show the current mode, use the existing coin artwork and colours, and make Market City and all six Crypto cities directly selectable in the same popup. Keep the active city identifiable by a checkmark. The narrow layout must leave the information button reachable.

Following Dawid’s updated direction, retain the original 1 px edges and shadows on the four corner panels, including the data panel’s per-city colour and the lighter Safari shadow. Use the same border on the opened menu. Preserve keyboard focus cues. Check the opened and closed control at desktop height 720, at the narrow desktop breakpoint and on phone layouts, including short landscape.

## Result

The shared selector shows a small isometric skyline for Market City and the active coin above a grid in the preset colour for Crypto City. Its desktop width is 264 px, down from 460 px at 1280 × 720. At 500 px and below the 80 px button retains the mark, chevron and accessible name. Each menu entry is at least 44 px tall. The selector reads the active mode directly and reuses the existing mode switch callback. Neither scene adds any rendering work.

The first visual check caught two wrapped labels for Terra Classic and a misaligned Market row when a Crypto city was active. The final menu reserves room for a check and keeps both labels on one line. The selected mode receives focus on open. Arrows, Home and End move focus, Enter activates the choice, Escape returns to the button and Tab leaves the menu. The menu closes on outside interaction and during flyovers.

## Verification

- In the local in-app browser, selected all seven destinations with mock trades and the local Market snapshot. Checked the resulting URLs, Back and Forward, active checkmark, keyboard operation, information button, outside dismissal and flyover entry and exit.
- Checked 1280 × 720, 644 × 720, 390 × 844, 320 × 568 and 568 × 320. At 644 px wide the two closed top controls have a 50 px gap. At 568 × 320 the last choice scrolls into view with its focus ring. The four desktop panels and menu measured 1 px borders. Phone checks used simulated viewport sizes.
- Both focused navigation tests passed. `npm test && npm run build` passed all 33 tests, TypeScript and Vite. The shared camera chunk still raises the existing size warning. `git diff --check` passed.

## Local checkpoint

Commit `7fad73d7aa9` captures the selector on `dev`. A separate housekeeping commit tracks the existing project guides, prompt template and root logo unchanged. The logo matches the file used by the app in `src/assets`. Git now ignores Finder’s `.DS_Store` files.
