# Web3 Cities reliability release

Dawid requested publication of the [reliability update](<016 - Web3 Cities reliability implementation - 2026-12-14.md>) to [Web3 Cities](https://web3cities.dawidskinder.pl/) via GitHub Pages on 14 December 2026. All times here are UTC.

## Preflight

The local dev branch passed all 69 tests, TypeScript, the Pages-configured Vite build and Git whitespace checks. Vite still warns about the 895 kB shared 3D bundle. The remote changes since the previous release affect only the canonical Market snapshot and its sixteen rotating slots. Preserve all seventeen files from the latest main revision. No change to hosting, dependencies or the remote default branch is required. Only main is published.

## Release verification

Compare the merged build with the custom domain, check both Pages jobs and verify Market, Crypto, history navigation and flyover controls. Confirm that a worker using the updated workflow produces data, hands off to a successor and passes the separate watchdog check. The previous generator can finish an already scheduled run under its original workflow.

## Pages runner compatibility

The application commit is [0262ac27c86](https://github.com/DawidSkinder/web3-cities/commit/0262ac27c867f5012c698e8e2d977b0fc1c07f0c). The first push included a new Market snapshot that arrived during validation. Its [Pages run](https://github.com/DawidSkinder/web3-cities/actions/runs/49254183631) stopped before deployment. Node 20.20.2 on the runner failed two crowded layout coordinate fixtures and printed an extra trailing zero in a compact currency label. Node 24.11.1 passed all three locally on the identical revision. Align Pages tests and build with the local Node 24 major, leaving all assertions in place. The independent snapshot job retains its existing runtime.

The [second Pages run](https://github.com/DawidSkinder/web3-cities/actions/runs/49254423879) passed currency formatting under Node 24 but still disagreed with the two recorded crowded layouts. Locally, increasing just the first cosine result by one machine epsilon shifted the two final layouts by up to 8.79 and 8.34 units after hundreds of collision passes. Both runs still agreed exactly with the [pre-worker implementation](https://github.com/DawidSkinder/web3-cities/blob/c51f7fae662ba1584cd903df34f1cff761edc05c/src/scene/TopCoinsSkylineSandbox.tsx#L2819). This establishes sensitivity, without identifying a specific runner math function.

The test now compares every coordinate and minimum separation to that frozen solver on the same runtime at the original 1e-10 tolerance. Keep the recorded district, radius, iteration and convergence checks on all platforms, plus all recorded coordinates on Apple silicon and the smaller recordings everywhere. The historical solver stays under tests. No production layout changes. The first [updated worker](https://github.com/DawidSkinder/web3-cities/actions/runs/49254827073) published a validated 150-coin snapshot as of 09:30:17, including JUP and 币安人生.

## Production verification

The [release on main](https://github.com/DawidSkinder/web3-cities/commit/ffb4fd8a5261ad8f289fdcb8a772a529986f5ddd) passed [Pages build and deployment](https://github.com/DawidSkinder/web3-cities/actions/runs/49255318535). Both the local merged build and Linux runner passed 69 tests with zero skips, TypeScript and Vite. At 09:33:21–24, the public HTML, ten emitted assets, SVG and ICO icons, and bundled Market file matched the release byte for byte.

- The built-in browser rendered Market and showed snapshots for 09:33, 09:34 and 09:35 across navigation. All six Crypto cities received Binance trades. Back, Forward, flyover and Escape worked. No warnings or errors were captured in either test tab. The Chrome extension environment from the original screenshot remains unverified.
- LUNC connected at 09:33:47.490 and waited 98.298 seconds for the first live trade without switching to simulation. The [first two exchange aggregates](https://data-api.binance.vision/api/v3/aggTrades?symbol=LUNCUSDT&fromId=111013492&limit=2) were 11.71644884 and 15.30000567 USDT. At 09:35:41 the two towers, $27.02 total, $15.30 largest block and $27.02 buy flow matched.
- All five worker ticks published on the first attempt. The [successor](https://github.com/DawidSkinder/web3-cities/actions/runs/49255547164) started at 09:34:07. At 09:35:15 the [watchdog](https://github.com/DawidSkinder/web3-cities/actions/runs/49255547147) confirmed that worker and an advancing snapshot 14.599 seconds old. At 09:36:08 the live file passed the app validator with 150 coins, including JUP and 币安人生. No manual dispatch or cancellation was needed. A successful handoff does not guarantee future GitHub scheduling or recovery time.

Recorded after deployment on local dev to avoid another Pages deployment for verification notes alone.
