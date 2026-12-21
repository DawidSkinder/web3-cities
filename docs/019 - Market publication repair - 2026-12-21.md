# Market publication repair

21 December 2026 · UTC · [Incident](<018 - Market snapshot incident - 2026-12-21.md>)

Dawid requested the repair on dev and publication to main. The old chain resumed at 08:11 after an eleven-minute gap. Keep main as the GitHub default for dispatch and keep dev local.

Retain the original batch clock and validation. Refresh expired ranked pairs from the existing Binance [one-day rolling ticker](https://github.com/binance/binance-spot-api-docs/blob/master/rest-api.md#rolling-window-price-change-statistics), then rerank the full eligible set. Its minute-aligned opening can widen the day by less than a minute. Limit refreshes to three rounds and twenty symbols total. Check replacement rows even when their volume would remove them. Reject unresolved results without writing. Exercise the captured failure and synthetic edge cases before publishing.

Keep the five ticks in the same worker after a missed minute. Surface missed ticks and fail if the last tick fails. Treat two stale readings without progress as an unhealthy handoff even if a replacement has started. Avoid dispatching another copy alongside a starting worker.

## Local verification

The original 08:06 batch failed on USDS. Replaying a rolling volume correction in memory produced 150 rows with FLOKI in the last position. Separately, a live batch with an intentionally expired RLUSD timestamp fetched the real replacement and passed the browser validator. An isolated unmodified exchange fetch also generated 150 rows. The watchdog reports a failure if both reads are stale, including when it requested a recovery.

All 16 Market checks passed, including the actual five-tick shell loop with simulated failures and time. All 73 project tests, TypeScript, Vite, workflow YAML parsing and whitespace checks passed. The existing bundle size warning remains.
