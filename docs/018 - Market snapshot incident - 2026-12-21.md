# Market snapshot incident

21 December 2026, UTC. Production investigation only. The public page showed “Delayed snapshot” for 08:00 at 08:07 and again at 08:09:54. The latest GitHub file then contained [08:00:01.715](https://github.com/DawidSkinder/web3-cities/commit/a0bbefa83f0). Main remains the remote default for dispatch, despite the written preference for dev.

## What failed

The [emailed run](https://github.com/DawidSkinder/web3-cities/actions/runs/50756372933) failed on its first tick. Two attempts rejected USDSUSDT and two rejected RLUSDUSDT. The [earlier automatic worker](https://github.com/DawidSkinder/web3-cities/actions/runs/50755583363) already had the same problem. The [December 14 generator](../scripts/generate-top-coins-snapshot.mjs) rejects all 150 rows if one closeTime is over ten minutes old. The current [test](../tests/market-data.test.mjs) requires that behavior. At 08:06:14.990 the newest ranked row closed 21 ms earlier, while USDS at rank 148 closed at 07:50:17.370. Replaying the response reproduced the failure.

Both handoff steps succeeded. A failed tick exits the five-tick loop early, so a new job retries the same condition roughly every 37 seconds. Of 33 generator runs created between 07:40 and 08:09, 31 failed, one succeeded and one was cancelled. A [successful watchdog](https://github.com/DawidSkinder/web3-cities/actions/runs/50756461221) recorded no progress and identified a worker that itself failed. A newly started worker can satisfy the watchdog even during persistent stale publication.

The seven-day first-parent history through 08:00 contained at least 21 completed publication gaps over ten minutes. I screened commit intervals over 550 seconds and compared the two JSON timestamps. Time beyond ten minutes summed to 2h 02m 29s, excluding the ongoing incident. The longest gap ran from 20 December 20:20:01 to 21:00:14. Samples inside the [40-minute](https://github.com/DawidSkinder/web3-cities/actions/runs/50677352913), [30-minute](https://github.com/DawidSkinder/web3-cities/actions/runs/50723704507) and [26-minute](https://github.com/DawidSkinder/web3-cities/actions/runs/50547976151) gaps showed the same rejection. Other gaps were not individually attributed.

## Repair to test

At 08:09:32 a local replay replaced the two suspect pairs with [Binance rolling statistics](https://github.com/binance/binance-spot-api-docs/blob/master/rest-api.md#rolling-window-price-change-statistics) for one day. USDS still had last trade 480319 but quote volume fell from 864,325.51 to 843,817.07 USDT as old trades left the window. Reranking moved USDS outside the top 150 and the generator accepted the batch. The rolling window can be almost a minute longer. This experiment used the existing Binance service and wrote no production data.

Refresh only expired candidates in a bounded request, rerank across eligible pairs and check newly promoted candidates. Keep the original batch freshness check independent of refreshed rows. Reject missing, malformed, future or unresolved data. Preserve the last verified file on failure. Pace repeated failures at the normal minute boundary and surface persistent staleness even when a worker exists. Test rank changes, partial responses, stale batches, repeated failures and recovery before release.

## Other checks

The live selector and all six Binance trade feeds worked, including LUNC over 47 seconds. The built-in browser reported no warnings or errors. All 69 tests passed and the production build passed with the existing large bundle warning. With the Pages environment including an empty VITE_CITY_MODE, the public HTML, ten emitted assets and ICO matched the local build. No dispatch, cancellation, deployment or application edits.
