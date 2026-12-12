# Web3 Cities v2 release

Dawid requested publication to [Web3 Cities](https://web3cities.dawidskinder.pl/) through GitHub Pages on 12 December 2026.

The application at `e927a4bb2c9` includes the revised cities and scenery, cinematic flyovers, camera framing, selector, tower and city data panels, market and trade display fixes, and social preview. The film tools and instructions at `eab24b90ac0` are part of the repository. The rendered films remain in project assets. Pages publishes only the Vite `dist` directory.

## Release procedure

1. Validate the local `dev` changes with the [project checks](<../- START.md#checks>). Inspect incoming changes on GitHub before merging. The production branch receives automatic market snapshot commits.
2. Bring local `main` up to date with `origin/main` and merge the validated `dev` changes. Verify that the result retains the remote data and workflow files. Push only `main`. Leave `dev` local and return to it after publication.
3. Check both jobs of the Pages workflow for the release commit. Compare the custom domain's served assets with the release and test Market City, the selector, a Crypto City and the flyover. A newer data-only commit can be present at the tip of `main` without changing the Pages deployment.

## Preflight

All 46 tests, TypeScript and the production build passed. Vite still warns about the shared 3D bundle size. The built custom domain and social image matched their source files. The preceding live page loaded `index-DWgdbUkH.js` and `index-DlEC7P3S.css`. The v2 build uses a new stylesheet, a favicon and a single city selector. No production dependencies or deployment workflow changes were introduced by v2.
