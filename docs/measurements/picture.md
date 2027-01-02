# Hearing the song and showing it

## Repeated sounds (2026-12-31)

- YOUNG GIRL A, 1:24 to 1:39: read normally, the model catches no repeats. With only the last 4 s and a push to guess (blank score minus 2), it catches 痛い and once チョイ.
- On the page, 16 s: two runs of 痛い, 144 fps, worst frame 8 ms.
- うっせぇわ, 0:50 to 1:04: うっせぇ is never recognised, with or without the push. 健康 is.
- No made-up repeats in the first 18 s of 少女レイ or 18 s of TURN OVER from 0:46.
- instagram.com/reel/DgZEdpPoZoE, 7 s: one palette throughout (light grey, black, one red), and full blue pages only a few times. Bars and angular shapes grow in, then a cut every second or less. Every scene has a big shape to look at, and the small detail sits around it.
- chibi-asr on both choruses (0:51 and 1:59, full mix, last 2 s, last 4 s and its live mode): no usable uussee either, it writes shu, shi or yossha. Not used, deleted again. It needs whole-number samples; fractions give blanks.
- After the clean-up (no scramble until a word is known, no single characters, no lead line on screen): TURN OVER, 24 s, 144 fps, 3 words, 1.2 to 2.3 s late.

## The singer leads, loud is readable (2026-12-31)

Flashes: times a second that over half the picture gets clearly lighter or darker in 1/30 s (`film()` in web/check.js), made-up songs, locked to the loudest step.
- Before (03580bf): 9.7. After: spikes 0.4, tunnel 0.7 to 0.9, broken ground 0.1 to 0.2. Same mix at its natural step: 3.3 before, 1.0 after, 0.7 with Less flashing.
- `voice()`: a made-up sung line between wide guitars. 8 of 9 notes followed (the miss shares its pitch with the guitars). Pushed notes 0.65 and 0.78 strain, normal ones 0.21 or less. Voice level with nobody singing: 0.05 between lines, 0.23 for the band alone.
- あぶく, ヨルシカ (OHAjc-ayhus), measured in the YouTube page with a copy of the code: power about 0.40 verse, 0.57 to 0.60 chorus, 0.14 to 0.21 quiet parts, before the volume correction, which takes off about 0.05 (estimate). So it belongs on the middle step. A drop used to add 0.2 in any song and pushed it to the top two; now it adds 0.2 times power squared.
- Pitch on the same song, four parts of 5 s: leaps of about an octave or more went from 30 to 2 once a big leap must hold still for 12 looks.
- Not checked: the new page itself on a real song, whole-PC sound in stereo.

## Packed loud look back, drums and picking (2026-12-31)

Khang: the old loud look was 80% right, only the piled-up glitches were wrong. So windows, strips and copies are back, one glitch at a time.

- Flashes a second, locked to MAX, worst of three made-up songs (picking, sung, dense): spikes 1.3, tunnel 1.9, broken ground 1.5. HARD on the dense mix 0.7. Less flashing 0.2 (before the last change to the middle step).
- What made it flash was the camera lunge and the strips jumping, not the glitches. MAX with punch 0.24 and reach 1.4 gave up to 3.
- Steps now start at 0.12, 0.37, 0.57 and 0.72.
- Heavy picking (`BREAK`): how far 100 Hz to 1.3 kHz climbs a second. Drums or chords 180 to 240, singing 270, picking 8 strokes a second 750 to 1000. Found only where planted. Not measured on a real song.
- Big drums (`WEIGHT`): 5 of 7 planted ones read 1, the first two 0.5 and 0.2 while it learns the song. About a quarter of the ordinary ones still read 0.7 or more.
- Mix-ups in 20 s (`mixups()`): singing alone gives 0 kicks but 6 false snares and 6 false hats. Drums alone give no singing. Loud guitars with drums still give 3 false sung lines.

## Mix-ups, second pass (2026-12-31)

20 s made-up songs, before to after:
- S sounds counted as snares 6 to 0, as hats 6 to 1. An S is loudest near 6 kHz, fades above 10 and has less body than a snare. Under a loud band an S can still pass.
- Guitars with drums counted as a new sung line 3 to 0. They have few overtones (`RICH` 0.1 to 0.3, a singer 0.4 and up).
- Normal hits read 0.2 to 0.3, planted big ones 1 (first two 0.3 and 0.2 while it learns). During heavy picking normal kicks still read 0.8.
- Real drums found as before: kick 45 of 48, snare 29 of 30. Low guitar notes still count as extra soft kicks (39 found, 20 real, with everything playing).
- MAX flashing not measured again: hits only got softer. Middle step 0.2.

## Drums as scene changes, after The Larping Tombstone (S6_pO9xj4iM, 2026-12-31)

Whole song recorded from YouTube playback, 2:30, 160 bpm. Drums in at 8 s. Kick leaves at 33, back at 39. Half a bar out at 44, back at 45. Out at 68 to 69, back at 81 with double kicks. Thin from 90 to 97, back at 98. Ends about 146.

- `SCENE` in vis.blood: 1 a fill lands (next page), 2 the kick is back or doubled up (new form), 3 the kick left (bare page). Left means three usual gaps, at least 1.2 s.
- The first draft of the rules, run in JS on the recorded hits: left 34.2, 44.5, 69.8, 91.3, back 39.0, 45.1, 81.0, 98.1. The final Blood version was not run on the song itself.
- Final version on `grooveSong()`: left 9.9 (kick stops at 9), back 13.5, fill 19.4 (19.5), left 31.1 (30), back 34.5. Double kicks right after a fill are not counted. Sung song: none. Dense mix: 4 in 24 s.
- Flashes a second at MAX on it: 0.7 spikes, 1.4 tunnel, 1.2 broken ground.

## More juice, and windows that act like a band (2026-12-31)

- Hits now move things: kick squashes, snare whips. Louder or quieter parts change the look after 1 s (was 3). In loud music big hits and every 8 beats turn pages too.
- Two glitches can stack again on HARD and MAX: 1.2 s apart at MAX, 2.2 s on HARD and in the tunnel. Never on hats.
- `web/band.js`: each window follows voice, kick, snare, guitar, bass or hat. `band()` in check.js, a drum loop without sound: 16 of 16 kicks expected after bar 4, no false wind-ups, the kick's window shuts after it stops, the singer gets the biggest window.
- Full-page changes a second, dense song: MAX spikes 1.9, tunnel 1.9, ground 1.6; HARD city 1.7, machine 2.5 (worst colours), ground 1.9, tunnel 1.8; LIVE 1.4 or less; Less flashing 0.3. Force song: tunnel 2.4, spikes 2.1.
- Colours and prints are random per song and swing this by about 1, so compare versions with the same seed.

## Running behind the music (2026-12-31)

Built-in AMD graphics, 1920x1080, a whole frame including the graphics chip. 16.6 ms is the limit for 60 a second.

| Look | Before | After | Slow frames before | After |
|---|---|---|---|---|
| machine | 24.4 ms | 12.9 ms | 288 of 288 | 4 |
| spikes | 23.2 ms | 12.1 ms | 285 of 288 | 2 |

- Cause: every window under a pixel was painted, though only the front one shows. Now only that one is. On the spikes 31 of 31 pictures came out identical.
- Edge smoothing 4 samples to 2. If frames still average over 20 ms for 1.5 s, the page draws at 0.84, then 0.7 of full resolution.
- Hits are noticed 33 ms after they start (middle), 67 ms at worst. That is the length of sound the detector needs.

## How fast the look follows a louder part (2026-12-31)

`jumps()` in check.js: a verse, then a chorus with more treble. Seconds from the chorus to the detector's first step up, first chorus / second. The page used to wait 1 s more on top, now 0.1 s; a step down still waits 1 s.

| Chorus louder by | Before | After |
|---|---|---|
| 4 dB | 0.87 / 1.33 | 0.28 / 0.65 |
| 7 dB | 0.60 / 0.40 | 0.27 / 0.40 |
| 14 dB | 0.28 / 0.17, to the top step 1.3 / 1.2 | 0.27 / 0.17, to the top step 0.27 / 0.25 |

- 0.2 s well above the slow average counts as a new part. One loud frame does not.
- Known limit: a chorus right on the edge of two steps still moves between them.

### Flashing, measured properly

`film().blink`: the most flashes in any one second, one being a quarter of the picture going lighter and back, or darker and back, together. The seizure guideline (WCAG 2.3.1) allows 3. The older `flashes` number is an average over the whole film and hid this.

- Normal, `chorus`: 5.5 to 7.5, over the guideline, at MAX when a scene lands or the drums are dense. Stacked glitches now wait after a new scene.
- Less flashing: was 4.5 to 5 at MAX, so that switch now stops at LIVE.

## Singers going all out, and overdrive (2026-12-31)

Intensity ignored the singer: over a thin band, singing all out scored 0.08, below plain singing over a louder band (0.09 to 0.12). Now BELT and GRIT add to it.
Measured in the YouTube page with a copy of the formulas, 4 s averages. The belting part was trimmed a little afterwards, so the real "now" values are slightly lower.

| Song | Part | before | now | grit | singer's tone |
|---|---|---|---|---|---|
| YOUNG GIRL A rock arrange | verse, 0:30 to 0:50 | 0.46 | 0.51 to 0.68 | 0.4 | -76 to -61 |
| | chorus, 1:06 to 1:22 | 0.78 to 0.84 | 0.93 to 1.00 | 0.8 to 0.95 | -64 to -45 |
| あぶく (mild) | verse, 0:40 to 0:52 | 0.07 to 0.18 | 0.16 to 0.27 | 0 to 0.15 | -103 to -76 |
| | chorus, 0:52 to 1:08 | 0.31 to 0.40 | 0.50 to 0.60 | 0.2 to 0.3 | -67 to -55 |

- Made-up song, `heart()`: soft singing 0.06 and high but gentle 0.05 (unchanged), all out 0.42, rasping voice 0.21 to 0.56.
- Known limit: a quiet overdriven guitar in an otherwise loud song still reads as calm (0.10).

## Same part, same picture (2026-12-31)

- `repeats()`: one piece five times over, 97 to 100 % of kicks, snares, hats, riffs and notes are heard the same. The scenes were what differed.
- `choruses()`: verse and chorus three times, the third round gets 7 of 7 or 8 of 8 of the second round's scenes. The first round differs while the song is being learned.
- Frames queuing at 144 a second, 1920x1080: 192 ms behind typically and 280 at worst, now 12 and 24.

## Eight levels, each one a range (2026-12-31)

STILL, CALM, SWING, LIVE, HARD, HEAVY, MAX, PEAK. SWING, HEAVY and PEAK are new. They begin at 0, .12, .26, .4, .54, .68, .8 and .9.

- PEAK needs a drop or a singer going all out, stays six seconds at most, then rests for ten. With a longer rest the third chorus missed it, and only 5 of 10 scenes matched.
- Inside a level the exact intensity adds windows, a second body, echoes behind the form, the fourth colour, coarser print, thicker frames, busier layouts and more tilt, and slides distance and speed.
- `choruses()`: third round 8 of 9 like the second.
- Worst flashes in one second, dense song locked to one level: PEAK 3.5 to 7.5 (average of six 5.7), MAX 4 to 8.5 (of three 6.2), MAX before this 5 to 7.5 (of three 6.2). All over the guideline of 3. Random colours make it vary between runs. Less flashing: 1.
- Milliseconds a frame at 1920x1080: LIVE 15.3 (was 13.5), MAX 15 (was 15.6), PEAK 16.8.
- `jumps()`: a level holds two seconds before it falls, one before it rises, unless there is a drop.

## Fewer big blocks of colour (2027-01-01)

A frame counts as crowded when three or more colours each fill at least a tenth of the picture in solid blocks. Two stretches of 50 s per song, twice each, before and after.

- Larping 17.8 % of frames before, 3.1 % after. YOUNG GIRL A 6.0 and 2.6 %.
- Usual change and top tenth stay: Larping 12.2 / 39.7 and 12.6 / 39.6, YOUNG GIRL A 15.8 / 41.2 and 14.6 / 40.0.
- The worst layouts were `thirds`, `slant` and `rows`, whose windows each had another ground colour.
