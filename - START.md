# DS - Web3 Cities startup

Run commands in the repository root with Node.js and npm installed. The deployment workflow uses Node 20. The visual checks also passed locally on Node 24.

## Local preview

1. On a fresh checkout, install the locked dependencies with `npm ci`.
2. Run `npm run dev` and open the local address it prints.
3. Use Ctrl+C to stop the server. Run `npm run dev` again to restart.

## Checks

- For tower geometry, windows, cars, parks, birds and mountains, run `node --test tests/cityVisuals.test.mjs`.
- For tower hover card data, district maps and positioning, run `node --test tests/tower-hover-card.test.mjs`.
- For data panels, market breadth and one-minute flow buckets, run `node --test tests/city-metrics.test.mjs`.
- For keyboard navigation in the city selector, run `node --test tests/city-picker.test.mjs`.
- For automatic orbit framing and both cinematic camera paths, run `node --test tests/cinematic-flyover.test.mjs`.
- For the full suite, TypeScript check and production build, run `npm test && npm run build`.
- To inspect that build locally, run `npm run preview` and open the address it prints. Use Ctrl+C to stop it.

## Optional launch film

To render both formats of the [Web3 Cities v2 browser cut](<docs/011 - Web3 Cities browser cut - 2026-12-12.md>) and their covers, follow the [film setup and rebuild commands](<docs/010 - Web3 Cities v2 launch film - 2026-12-12.md#rebuild>). The website runs independently of the film tools.
