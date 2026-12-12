# Web3 Cities v2 launch film

The 40-second films described below are the first edit. The current source and the shared [rebuild commands](#rebuild) produce the [browser cut](<011 - Web3 Cities browser cut - 2026-12-12.md>) with a new score. The two original files remain available.

The film follows three seconds of Bitcoin trades into one tower. As the skyline grows, a wipe shows how the same city looks in v1 and v2. The camera then visits Market City, switches through six Crypto cities and descends to street level. Both cuts use the Web3 Cities scenes, UI, logo, local font and coin assets. The release film is separate from the deployed site.

## Production

Work from the local dev checkpoint `e927a4bb2c9` and the earlier release on local main `19c6a6ec334`. Keep camera and timing changes in the isolated capture copies. The Market shot uses the October 22 snapshot and the Crypto sequence replays simulated activity. The custom camera moves and time compression are editorial choices.

## Cut

The opening pairs a tick for each of the 77 trades in the simulated 3-second block with the appearance of one lit BTC tower. The rest of the city builds in time lapse. A synchronised wipe changes the old buildings and terrain into v2. Market City moves from the 150-asset view to the PHA tower. The selector leads to six colour-matched Crypto City shots. The final movement uses a section of the real flyover path, a moving car, an overhead turn and the site address.

The film uses the original Syne, the project wordmark and the product's own React controls. The cursor and editorial zooms are choreographed. The same mock layout is used for each crypto colourway to line up the shots. The underlying block includes both buys and sells, so the opening refers to trades. No displayed quote is presented as current.

## Deliverables

The [project assets folder](<../../Assets/Web3 Cities v2/>) holds the widescreen and vertical MP4s and a JPEG cover for each. The 1920 × 1080 and 1080 × 1920 cuts use different camera framing, type placement and control layouts. Both run for 40 seconds at 30 fps. The end card points to web3cities.dawidskinder.pl. Coordinate publication with v2 going live.

The film tools live in `scripts/film/`. Edit the shot order and timing in `film.json`, the framing in `camera.js` and the titles and UI in `art.tsx` and `graphics.tsx`. The stage renders the scene at 1.5 times the delivery dimensions. The old frames are inputs to the wipe and add no time to the edit. The first cut had 1,200 frames and a 120 BPM score synthesised in code. Each beat spanned 15 frames.

## Rebuild

Use the [local setup](<../- START.md>) with both Git revisions available, a WebGL browser, Python 3 with NumPy and FFmpeg with libx264 and AAC. Run the following in one shell from the website root. Preparation extracts the two revisions into a temporary directory, links the installed dependencies and changes only the temporary scene copies for frame stepping.

```sh
work=$(mktemp -d /tmp/w3film.XXXXXXXX)
python3 scripts/film/prepare.py "$work"
(cd "$work/app" && exec node server.mjs) &
stage=$!
```

Open [the local stage](http://127.0.0.1:4589/?quality=high&reducedMotion=0) once in a desktop browser. Leave it active. Wait for `ready` in the terminal, then run each command separately. Wait for `complete` after each queue. The server also writes progress to `$work/log`.

```sh
python3 scripts/film/queue.py "$work"
python3 scripts/film/queue.py "$work" --vertical
```

Close the stage tab after the second queue finishes. Stop the temporary server and encode both films.

```sh
kill -TERM "$stage"
python3 scripts/film/score.py "$work"
python3 scripts/film/encode.py "$work" "$work/Widescreen.mp4"
python3 scripts/film/encode.py "$work" "$work/Vertical.mp4" --vertical
for cut in Widescreen Vertical; do
  ffmpeg -v error -n -ss 11.25 -i "$work/$cut.mp4" -frames:v 1 -q:v 1 -update 1 "$work/$cut cover.jpg"
done
printf 'Review files in %s\n' "$work"
```

## Export checks

Both H.264 exports decoded through 1,200 frames each. FFmpeg found no black intervals of 140 ms or longer and no freezes of 200 ms or longer. Both 48 kHz stereo AAC tracks measured −15.3 LUFS integrated and −1.9 dBTP. Review included sampled frames across the two exports, detail shots and phone-size layouts. Audio verification used signal measurements. The delivered MP4s matched the checked renders byte for byte.

The isolated film stage bundled successfully. All 46 website tests and the production build passed. The existing large-chunk warning remains. No website runtime files or deployment settings changed.
