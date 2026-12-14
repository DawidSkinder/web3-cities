# Web3 Cities reliability release

Dawid requested publication of the [reliability update](<016 - Web3 Cities reliability implementation - 2026-12-14.md>) to [Web3 Cities](https://web3cities.dawidskinder.pl/) via GitHub Pages on 14 December 2026. All times here are UTC.

## Preflight

The local dev branch passed all 69 tests, TypeScript, the Pages-configured Vite build and Git whitespace checks. Vite still warns about the 895 kB shared 3D bundle. The remote changes since the previous release affect only the canonical Market snapshot and its sixteen rotating slots. Preserve all seventeen files from the latest main revision. No change to hosting, dependencies or the remote default branch is required. Only main is published.

## Release verification

Compare the merged build with the custom domain, check both Pages jobs and verify Market, Crypto, history navigation and flyover controls. Confirm that a worker using the updated workflow produces data, hands off to a successor and passes the separate watchdog check. The previous generator can finish an already scheduled run under its original workflow.
