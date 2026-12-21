# DS - Web3 Cities startup

Run commands in the repository root with Node.js 24 and npm installed. The Pages workflow uses Node 24 for the same layout and number formatting checks as local development.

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

## Data and reliability

- Use the localhost address printed by Vite. Snapshot checks use the browser’s Web Crypto API, available on localhost and HTTPS.
- For a local preview using the same GitHub source as Pages, run `VITE_TOP_COINS_RAW_URL=https://raw.githubusercontent.com/DawidSkinder/web3-cities/main/public/data/top-coins.json npm run dev`. The usual local preview uses the checkout’s bundled snapshot, which can be old.
- For trade recovery, three-second windows, rolling totals and trends, run `node --test tests/trade-feed.test.mjs tests/city-metrics.test.mjs tests/performance.test.mjs`.
- For snapshot validation, generator, watchdog and worker recovery, run `node --test tests/market-data.test.mjs tests/market-delivery.test.mjs tests/layout-worker.test.mjs`. These checks use local fixtures and never trigger a production run.
- Crypto defaults to live Binance data. A quiet pair waits for trades. A gap means the session total is incomplete. Only an explicit URL such as `/?mode=lunc&feed=mock` starts a labelled demo. Remove the feed parameter to resume real data.
- Market shows the source timestamp in UTC. Saved means the newest verified file is held locally. Delayed means the timestamp is at least two minutes old. The page checks again automatically. Use Retry after a module or graphics failure.
- The GitHub generator writes both the canonical JSON and a rotating slot. `npm run generate:top-coins-snapshot` writes tracked files locally, so it is unnecessary for normal preview or testing. Leave publishing to GitHub Actions.
- If the live timestamp stops advancing, compare the file on main with the displayed UTC time. If the file itself stays stale, inspect Generate Top Coins Snapshot and Top Coins Watchdog. The watchdog checks twice before recovery. Avoid manually dispatching duplicate workers. See the [implementation record](<docs/016 - Web3 Cities reliability implementation - 2026-12-14.md>).
- A “Refreshed rolling tickers” line means expired pairs were checked again before ranking. A missed tick warns and the worker continues at the next minute. A failed final tick fails the job. A watchdog failure after two stale reads means publication is still unhealthy. Check its last line for the starting worker or requested recovery before intervening.
