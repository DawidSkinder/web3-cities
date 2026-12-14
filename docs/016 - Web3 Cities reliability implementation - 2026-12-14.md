# Web3 Cities reliability implementation

14 December 2026 · Local dev · Baseline 134ce985f5d

Implement the [reliability audit](<015 - Web3 Cities reliability audit - 2026-12-14.md>) within GitHub Actions, GitHub Pages and the existing public Binance market feeds. Keep the remote default on main for dispatch. No infrastructure, third-party monitors, secrets, production dependencies or live changes. The screenshot is historical evidence.

## Validation plan

Replay LUNC and interrupted connections, verify freshness and delivery decisions against captured and synthetic data, exercise real-time rendering and injected failures on loopback, then run the full tests and Pages build. Recovery is tested off production. GitHub scheduling cannot guarantee a maximum publication delay.

## Crypto

The active engine uses the [aggregate socket](https://github.com/binance/binance-spot-api-docs/blob/master/web-socket-streams.md) and [REST aggregate history](https://developers.binance.com/en/docs/catalog/core-trading-spot-trading/api/rest-api/market). Both share one monotonic cursor. Raw counts weight the price statistics. Only the explicit demo query can start simulation. The old unused BTC engine and mixed-ID deduper were removed.

After quiet trading, a bounded exchange check advances the clock with a two-second margin. No unverified empty blocks are inferred across disconnections. A discontinuity marks session totals incomplete and suspends the minute readout. A trend needs two consecutive minutes and uses a relative three percent tolerance. The LUNC fixture reproduced 35.71347808 USDT and the correct six fills in the second block. The focused feed checks passed including 40,000 duplicate IDs and six quiet pairs.

## Market

The generator ranks trading spot pairs by USDT quote volume using exchange metadata. The 08:40 captured Binance response restored 币安人生 at 77 and JUP at 133. Time comes from the newest ranked exchange close. Reject a batch over two minutes old or any ranked row over ten minutes old. Icons are repository assets only. Missing files use the existing ticker texture.

The reader checks all 150 rows, rank order, safe paths and the existing eight-character SHA-256 prefix before admission. This detects accidental changes, without authenticating a publisher. The hash omits the independently checked timestamp and optional logo path. Two five-second batches compare the newest GitHub raw slots, canonical raw file and, when needed, older slots and Pages. Saved data retains its timestamp. A two-minute delay is visible. A denied storage getter leaves memory and network polling available.

## GitHub Actions

The worker checks out one revision, retries failed generation and normal push races against main and hands off unconditionally under single-worker concurrency. It requests a separate successor check before the handoff. The watchdog also keeps its own five-minute schedule and completion trigger. It reads the published file and worker state twice when a handoff or suspected stall needs verification. A fresh worker, recent recovery or new timestamp suppresses duplicate dispatch. Stalled workers have a nine-minute job limit. The watchdog threshold is eight minutes. The scheduled job is subject to [GitHub schedule delays](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule). No new service or token is needed.

## Browser and rendering checks

The selector survives unavailable scene or data chunks, worker errors and unavailable WebGL. A persistent active-context loss gets five seconds to restore, then offers Retry. The retry reloads the document so a failed module URL can be resolved again. A graphics failure leaves Market figures and Crypto flow usable when their data modules load. Tower totals are unavailable if no renderer can determine park substitutions.

A normal-speed BTC fixture ran for 10.5 minutes in the desktop in-app browser, with p95 frame interval around 17.6 ms at the beginning and end. The first 200 towers retain normal growth. Later towers reuse the oldest lots, preserving roads and district positions while retaining the whole session total and record. Empty windows consume no lots. A catch-up pass emits at most 24 blocks per timer tick and caps queued animation delay at one interval. Default and low quality each reached $40,000 after 400 completed fixture windows, with p95 under 18 ms in the last five seconds. The next quiet confirmation closed the last $100 block. These local runs differ from the original audit in tab load and cannot predict phone performance. A deterministic 28,800-block test covers a full day of lot recycling.

In a local build using live Binance, LUNC connected at 09:10:20 UTC and received the first trade about 23 seconds later. [Four Binance aggregates](https://api.binance.com/api/v3/aggTrades?symbol=LUNCUSDT&fromId=111013447&limit=4) totalled 86.12189441 USDT. The panel showed $86.12 and $78.05 for the largest block. A live BTC session reached a two-minute trend. Market went from a cached 08:40 snapshot to the 09:12 GitHub snapshot. The 390 × 844 offline view kept the saved timestamp. Tests with denied storage, a failed worker, missing Market and Crypto data modules, missing scene, and temporary and permanent WebGL loss ran on loopback.

## Final verification and release limits

- All six cities logged Binance trades when switching through the selector. The final LUNC switch waited 24.8 seconds and showed $11.90 after the first real activity. Back, Forward, Market flyover and Escape worked. A controlled fixture promoted 币安人生 to verify the text and disc glyphs visually. Its artificial rank and volume were confined to the test server.
- The Market reader rechecks browser storage before accepting a network result to protect against a slower tab replacing a newer file. A dedicated regression test reproduced the race. A clean Pages-configured preview showed one canvas and a 09:21 UTC GitHub snapshot with zero logged warnings or errors during startup. The existing SVG mark is also available as a four-size ICO. Its local HTTP response was 200 and byte-identical to the source. No CSP change was made. An extension-specific console issue remains unattributed.
- The generator produced a fresh 150-row snapshot from Binance outside the checkout at 09:12:16 UTC. JUP ranked 134 and 币安人生 ranked 79 in that later batch. No tracked market files changed.
- An isolated shallow Git clone failed its first generation and lost the second attempt to a concurrent release. Its third attempt published on top of that release and retained the release file. Workflow YAML parsed, inline shell and publisher syntax passed, and the watchdog decision tests covered missed handoff, failed startup, stale queue, stalled checkout, progress, duplicate recovery and API failure.
- All 69 tests passed with Node 24, followed by TypeScript, Vite and Git whitespace checks. The built SVG, ICO and CNAME matched the source files. Vite still warns about the 895 kB shared 3D chunk before compression. No separate lint or format command is configured.
- The work remains on local dev. No deployment, production dispatch, cancellation, infrastructure change, remote branch change or action against historical queued records occurred. GitHub-hosted execution, runner delays and recovery in production remain unverified. No physical phone, lower-powered hardware or Safari was tested. The browser load test used the low quality setting on the same Mac.

When a release is requested, preserve the current market files on main and verify the Pages deployment, the next worker handoff and the watchdog log against an advancing published timestamp.
