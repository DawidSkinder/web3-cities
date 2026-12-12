# Web3 Cities browser cut

Dawid asked for a score that fits the city and a clear view of the complete app in a browser. Keep the first cut available for comparison. Work only in the film tools and an isolated copy of the two scene revisions from the [first cut](<010 - Web3 Cities v2 launch film - 2026-12-12.md>).

## Direction

Let the v2 reveal widen to the running BTC scene with the entire desktop UI. Hold on the four corners before the pointer opens the real city selector. Switch to Market City within the same window and move towards PHA before the detail shot. Return to the full page for the flyover action. In portrait, compose for a narrower desktop browser so all four panels remain present. The site's phone layout hides the data panel and flyover.

Render the city and React interface locally with repeatable data and compose the dark browser toolbar, cursor and camera motion in code. Keep the simulated activity and dated snapshot labels. No live release is implied by the address in the demonstration.

## Files

The [Browser cut folder](<../../Assets/Web3 Cities v2/Browser cut/>) contains the new 1920 × 1080 and 1080 × 1920 videos and a matching full-page cover for each. The two 40-second films in the parent folder are the earlier versions.

## Timing and audio

The two cuts share a 100-beat timeline at 30 fps. Each beat lasts 14 frames, or 22,400 samples at 48 kHz. The film runs for 46⅔ seconds at approximately 128.57 BPM. The 83 comparison frames from v1 feed the wipe and add no time to the edit.

| Seconds | What the viewer sees |
| --- | --- |
| 0–5.60 | Three seconds of Bitcoin trades become a tower. More towers grow around it. |
| 5.60–9.89 | The same city changes from v1 to v2. The camera pulls back into the browser. |
| 9.89–14.93 | All four BTC City panels are visible. The pointer opens the selector and chooses Market City. |
| 14.93–18.67 | The browser stays in place. The city, selector and metrics change together. The pointer moves to PHA. |
| 18.67–26.13 | A close-up explains tower height, then the selector opens on the six coins. |
| 26.13–31.73 | The six city themes change every two beats. |
| 31.73–35.47 | The full BTC browser returns and the camera moves to the flyover control. |
| 35.47–42.93 | The flight passes through the skyline, tracks a car and pulls up over the city. |
| 42.93–46.67 | The Web3 Cities address stays visible as the music resolves. |

The score follows Dawid’s choice of driving minimal techno. All sound comes from synthesis in `scripts/film/score.py`. The kick settles at 49 Hz. Syncopated sixteenth notes answer each kick, with midrange harmonics for smaller speakers. A short filtered synth figure, delayed chords and changing percussion follow the reveal. The kick drops out before the coin sequence and again before take-off. The five interface clicks follow the cursor.

## Rebuilding and reviewing

Follow the [shared render commands](<010 - Web3 Cities v2 launch film - 2026-12-12.md#rebuild>) from the project root. Keep the stage in a desktop browser at least 1,280 × 720 CSS pixels. The stage uses `graphics.tsx` to lay out the actual React UI at 1,440 × 758 and 792 × 1,356 CSS pixels. `browser.js` adds the toolbar, composes the UI and positions the pointer using the measured controls. The desktop toolbar and cursor are animated for the film. The app code remains unchanged.

The score and both frame queues use the same timeline. If the duration changes, update `film.json`, the checks in `queue.py` and `encode.py`, and the matching beat count in `score.py` together. The new covers come from the full BTC view at 11.25 seconds.

## Verification

Both exports decoded through 1,400 frames at 30 fps. The H.264 picture and stereo AAC sound durations differ by less than 1 ms. The decoded soundtracks match each other and track the source score in every two-second window. Both measured −13.1 LUFS integrated and −1.2 dBTP. Audio review used signal measurements. Listening through the mix is still a human review step.

Frame checks covered the two full-page layouts, pointer targets, PHA detail, all six close-ups, flight, end card and covers. The portrait push towards the flyover button was adjusted to keep more of the city above the controls. Both exports passed checks for black segments of 140 ms and freezes of 200 ms. Each project asset matched its checked file byte for byte.

A fresh isolated film build and the JavaScript formatting checks passed. All 46 website tests and the production build passed with the existing Vite chunk-size warning. No changes were made to the website runtime.
