# Songs to tune against

Measured from YouTube playback (2048-point analyser, -85 to -15 dB, 48 kHz), averages over 8 to 12 s.
YouTube evens out loudness, so RMS is about 0.15 in every chorus and says nothing. These do differ:

- level: mean of bins 2..400, 0 to 1
- fill: share of bins 3..700 within 30 dB of the loudest
- tilt: energy above 3 kHz against 230 Hz to 3 kHz, in dB
- top: loudest bin, 0 to 255
- want: the POWER that `power()` in vis.blood should land near

| Song | Part | level | fill | tilt | low/mid dB | top | want |
|---|---|---|---|---|---|---|---|
| 少女レイ, 9Lana cover (LLHU7QCZo_o) | intro, 0:06 | 0.11 | 0.40 | -9 | -7 | 125 | under 0.2 |
| | verse, 0:48 | 0.21 | 0.17 | -12.5 | 1 | 188 | 0.25 to 0.3 |
| | chorus, 1:12 | 0.29 | 0.25 | -11.5 | -2.5 | 192 | 0.5 |
| | break, 2:36 | 0.08 | 0.23 | -7 | -4 | 110 | under 0.12 |
| TURN OVER, 9Lana (oYr-W71m2Is) | verse, 0:48 | 0.26 | 0.26 | -10 | -3 | 184 | 0.5 |
| | chorus, 3:12 | 0.31 | 0.33 | -8.8 | -2 | 183 | 0.7 |
| Looping the Rooms remix, The Larping Tombstone (S6_pO9xj4iM) | main, 0:48 | 0.29 | 0.26 | -8 | 3 | 188 | 0.65 |
| | breakdown, 1:12 | 0.09 | 0.12 | -18 | -7 | 155 | under 0.12 |
| YOUNG GIRL A rock arrange, Kagaya Iro (myHFHl-3FZs) | verse, 0:32 | 0.25 | 0.35 | -7.3 | -9 | 171 | 0.65 |
| | chorus, 1:20 | 0.34 | 0.41 | -6.4 | -4 | 183 | 0.9 |

Checked live with the final formula (a copy of `power()` run in the page, 7 s each): 少女レイ verse 0.27, chorus 0.46, break 0.14;
TURN OVER verse 0.44, chorus 0.62, break 0.31. Levels start at 0.12, 0.37, 0.57 and 0.77. The other two songs were not re-run.

## Motion references

Average picture change per 1/30 s on a 96x54 copy:
- instagram.com/reel/DhD2GDLIkDS, fast: 97 95 41 34 30 21 19 20 18 18 16 ... 8. Full speed in one frame, hard brake, long glide, sometimes a wind-up before the cut.
- instagram.com/reel/Df8UwjnzxRq, quiet: 1 to 4 at rest, 13 to 18 for one or two frames on a note. Fixed panels, one sound each.

Eight more, every shown frame, 72 px wide, no sound (2027-01-01). Cuts a second, then the change at a cut and 1, 2 and 3 frames later:

| Clip | Cuts/s | At a cut | What it does |
|---|---|---|---|
| DhnbwxhBLed | 1.5 | 57, 9, 9, 9 | A tutorial: repeated basic shapes, radial blur, posterize, toner. Copies blended by screen and hard mix, broken lines turned in 3D |
| DgLI36JI-AU | 1.9 | 60, 22, 20, 21 | Same four colours all through, roles swapped at cuts. The figure stays while everything around it changes |
| DhhzhfqtFN1 | 1.3 | 61, 16, 11, 9 | A word at a time, black and white page in turn, figure in front of the letters, each word moves like its meaning |
| DhZnTEJpMyT | 0.4 | 27, 9, 6, 7 | Few cuts, all of it drifts. Words on cards and along the frame, around the picture. Blur for a few frames at a cut |
| Dg4GZkYMhG4 | 0.9 | 66, 27, 14, 21 | Typed out in one calm strip while the picture breaks. Frame changes shape: strip, square, circle. Black pauses |
| DdRD1l_NH7_ | 1.1 | 46, 9, 19, 10 | A flat colour, a texture and a typeface for each phrase. Tiny word, then a huge one |
| DfmK6hhiuQW | 1.0 | 57, 20, 16, 12 | Starts nearly empty, fills for 1 to 2 s, wipes to black for a frame or two, starts again. Red is the only colour |
| DflxxrphTpC | 0 | | No cuts in 8 s. Slow camera, only the words come and go, built from strokes |
| Blood Vis, chorus of 少女レイ, 24 s | 1.2 | 77, 20, 16, 19 | Steps CALM to LIVE. Page colour changed 32 times, several unrelated sets |
| Blood Vis, verse of it, 14 s | 0.6 | 66, 15, 15, 11 | Steps CALM and SWING |

So pace and hardness of our cuts match. The difference is in the scene: ours are full from the first frame, the form sits in the middle with words laid over it, and colours come from unrelated sets.

A muted player gives the visuals silence, so they stay on STILL. To test quietly, send the sound through a gain of 0 instead.

Not measured yet: https://www.youtube.com/watch?v=DDL3-xC-Aro (Khang's spare).

## A lyric video, frame by frame (2027-01-01)

XPLkkdMFmco, 9Lana's cover of プロポーズ, 3:53, every frame measured while it played.

- One drawing for the whole video. The cuts go to other parts of it, 53 in all, 2.4 s apart in the middle, 12 s at the longest.
- Quiet: few cuts, whole passages in grey, and then the letters are the only colour.
- Verse: a few small words in solid label boxes, each line somewhere else. Harsh ones in red on black.
- Before the chorus: big thin letters with feet, one line along the top and one along the bottom, the picture free between them.
- Chorus: letters of uneven size and height across the whole picture, white, then handwritten pink.
- A word sung over and over: the same tile again and again, one more on each beat, stepping down a diagonal. Single squares go black, white, black down a stair.
- Used here: grid for repeated sounds, label boxes, split lines, uneven letters, checkered stairs, a second typeface. Not used: handwriting, grey passages, blur.

## How the reels set words (2027-01-01)

All of them again, 3 to 7 frames a second, only for place, movement and effect. "Used" is in words.js.

- DhhzhfqtFN1: one word at a time, each with its own act. Tall and then slanted, squashed flat and then standing up, letters falling in turned, one letter missing that drops in later, bold slanted over thin, a three-word line stacked over the whole page, one sound typed in rows until the page is full, a tiny line in the middle right after a huge one. Used: squash, tumble, stack, slant.
- DflxxrphTpC: a character drawn stroke by stroke. One character thrown at the page nine times far too big, then small in a cross, with the rest of the line left and right of the middle one. Columns of the same line side by side. A line that climbs, its letters falling away. One word standing alone for 2 s. Used: the nine, the climb, strokes (since before).
- DdRD1l_NH7_: tiny, then huge, a new face for nearly every word. A word stacked and cut off at the edges. Words in a ring, a heart, a small box. Two phrases printed over each other. Used: stack, second face. Not used: ring, heart.
- DhZnTEJpMyT: halves of a line in opposite corners, slanted, the figure free between them. Tall words on both sides. Strips of the title in outlined letters along the edges, always moving. A dozen white labels piling up before a cut. Blur for 0.2 s at a cut. Used: corners, slant, outlines, labels. Not used: title strips, blur.
- DgSeR6PRtUv: every line has its own stage and colours. Letters leaning each their own way and never still. Letters falling through a wire box. Words on the walls of a room that turns. Thick letters climbing. A spiral that shuts to a line between two scenes. Used: leaning letters, climb. Not used: the room, the wire box.
- Dg4GZkYMhG4: a black band across the whole page, letters typed on it far apart and drifting, while everything else breaks. Used: the band.
- Df8UwjnzxRq: two short rows, the second one set in, in the same place all the time. Used: rows (since before).
- DgZEdpPoZoE, DfmK6hhiuQW, DgLI36JI-AU, DRKRH_KjkAw: words as parts of the poster. Cut off at the edge, turned a quarter, a big one with a tiny one beside it, letters that fall into bars. Used: none yet.
- DgLn3SkIKDf, DhD2GDLIkDS, Dg93OUGo7Jv, Dfa_7AxK3_x: hardly any words.

## How the reels time things to the sound (2027-01-01)

Sound and picture of 15 reels and the whole of XPLkkdMFmco, every frame, each change against every kick, high hit and voice start, and against the same changes slid to other places in the song (chance). Sound path measured with made-up hits: right to 3 ms. Two reels had no usable sound (Dfa_7AxK3_x, DfmK6hhiuQW).

What they do not do:
- Cuts are not on single drum hits. 430 hard cuts: no better than chance (p 0.24 for kicks). The test sees it if only 15% of them are moved onto a kick (p below 0.01).
- No common lead or delay: best offsets run from 120 ms early to 100 ms late, from reel to reel.
- Louder is not busier. Loudness against changes a second: from -0.64 to 0.58.
- Only some cut on the beat (DhhzhfqtFN1, DhD2GDLIkDS). DgSeR6PRtUv cuts every 0.83 s over a beat of 0.44 s.

What they do:
- Changes come in bursts, then the picture rests, in the long clips, which are mostly about lyrics: more uneven than chance in 7 of 9. Up to half of their frames are quite still.
- The fast ones without lyrics do not rest: DhD2GDLIkDS, DgLn3SkIKDf, DgZEdpPoZoE and DRKRH_KjkAw are more even than chance. Their usual frame changes by 7 to 10%, like our loud songs, but their top tenth is 2.8 to 3.8 times that, ours 1.9. So for loud songs the gap is stronger hits, not calmer rests. Not built: it pulls against the flash limit.
- New words come 30 to 60 ms before the voice, if anything (101 words, p 0.055).

This app, same measure, before: changes 1.5 to 2.5 a second against 1.9 to 3.6, hits answered after 20 to 40 ms, but it never rested. In loud songs the usual frame changed by 7 to 10%, in the lyric reels by 0.2 to 2.4%. Most of that was the form following the raw sound every frame, then the camera's steady turn and the singer's pitch.

Now form, camera turn and pitch move in bursts of 0.07 s, on drums, chords, strokes, sudden stops, a new scene or the singer moving, and hardly move in between. Same songs, same colours, 50 s each:

| Song | Usual change | Big changes (top tenth) | Changes/s |
|---|---|---|---|
| YOUNG GIRL A | 10.0 to 8.4% | 18.6 to 18.4% | 1.7 to 2.1 |
| 少女レイ | 2.6 to 2.2% | 7.4 to 7.2% | 2.5 to 2.6 |
| Larping | 6.5 to 5.5% | 16.2 to 15.9% | 1.5 to 2.0 |

So about 15% less movement between hits with the hits kept. It is not rest: 0 to 4% of frames are still, as before. In a first try drums had to wait for bursts of the singer, and changes followed the music less well. With their own timer they follow it as well as before. Mild songs are unchanged. Flashes a second at worst: `chorus` 7 to 4, `dense` 3 to 1.5, `chorus` with Less flashing 2. One run each.

Left alone: word timing. The speaker is 47 ms behind what the page hears on this PC, so words already come about 50 ms before the voice, and hits land with the sound.

## Splitting voice and drums off a song (side chat, 2027-01-01)

Tried in a test page, not in the app. HTDemucs (MIT), mostly in half precision, 117 MB. One song only: 少女レイ, 9Lana cover, 290 s long.

- Time: 34 s on the RX 5500M plus 2 to load, 212 s on the built-in chip (older, slower version). The page cannot pick the card: Chrome has to be on High performance in Windows.
- All of it in half precision breaks the drums. Its worker needs `numThreads` 1, 4 hung.

vis.wasm on the whole mix against the split tracks:

| | Mix | Split |
|---|---|---|
| VOICE over 0.3 while nobody sings | 31% | 0% |
| Drum hits in rests that raise VOICE | 67 of 184 | 0 of 184 |
| Kicks with no drum there | 24% | 7% |
| Snares with no drum there | 22% | 7% |
| VOICE under 0.3 while they sing | 14% | 19% |

The split tracks also decide what is right here, so they look better than they are. Not tested: other songs, memory while the lyrics are read, reading lyrics from the voice alone. There is no guitar track.

### Three more songs, and while the song plays (2027-01-01)

Larping (loud, fast drums), YOUNG GIRL A rock version (guitar), BALALAIKA Acoustic (mild, no drums). "Mix" is vis.wasm as it is now, "split" the same on the voice or drum track, "simple" skips vis.wasm for the voice: how loud the voice track is, and drums count only from 30 dB under the song's loud parts.

| | Larping mix / split / simple | YOUNG GIRL A | BALALAIKA |
|---|---|---|---|
| Voice on while nobody sings | 69 / 0 / 0% | 77 / 0 / 0% | 24 / 0 / 0% |
| Voice missed while singing | 23 / 29 / 1% | 10 / 19 / 1% | 16 / 29 / 0% |
| Voice on where the lyrics reader puts a character | 81 / 88 / 98% | 95 / 88 / 98% | 93 / 86 / 100% |
| Kicks with no drum there | 26 / 1% | 5 / 0% | 99 / 98%, simple: 4 left of 611 |

- Only the third row is an outside check. The others use the split as the answer, which flatters it, the simple way most of all. Nothing outside checks the drums.
- vis.wasm on a split track misses more singing, so the voice should come straight from the track. A track that is nearly empty still gives kicks (BALALAIKA's drums are 52 dB under the song), so it needs the 30 dB limit.
- In very fast drums vis.wasm answers fewer hits on the drum track than on the mix (Larping 56 against 70%), in YOUNG GIRL A more (93 against 77%).
- Guitar strokes are not helped: on "everything else" 77 and 93% still fall on a drum hit, as on the mix.

Built-in chip, half precision model, four tracks: 7 s of song in 2.8 s. 70 to 98 s for a whole song. While YOUNG GIRL A plays at 1600x900:

| | Frames a second | Time in frames over 50 ms | Longest |
|---|---|---|---|
| No split | 144 | 0% | 14 ms |
| Splitting, lyrics off | 71 | not measured | 1.5 s |
| Splitting, lyrics on | 68 | 51% | 1.3 s |

- The split stayed at least 12 s ahead, so it is the picture that suffers, not the split.
- Reading lyrics took 41 s without and 47 s with it. Free memory went from 6 GB to 0.6 GB with both, too tight.
- So on the built-in chip: split all of it before the song starts, or not at all.

The same on the RX 5500M, drawing and splitting both on it, Chrome at 1920x955:

| | Song starts after | Split done after | Frames a second | Time in frames over 50 ms | Longest |
|---|---|---|---|---|---|
| YOUNG GIRL A, no split | 1 s | | 144 | 0% | 42 ms |
| Splitting while it plays | 13 s, first run, loads the model | 36 s | 89 | 39% | 306 ms |
| Lyrics on, no split | 28 s | | 144 | 0% | 7 ms |
| Lyrics on, splitting | 37 s | 28 s | 143 | 0.7% | 167 ms |
| Larping, no split | 1 s | | 144 | 0% | 7 ms |
| Splitting while it plays | 3 s | 18 s | 89 | 39% | 292 ms |

- It freezes for about 0.3 s again and again until the split is done, then runs as usual. The split is never less than 13 s ahead.
- With lyrics on the split is done before the reading is, so nothing freezes, but the wait is 9 s longer. Lowest free memory seen 2.6 GB.
- So here too: split before the song starts. One run each.

## Lyrics speed test (2026-12-31)

Ryzen 5 4600H, RX 5500M 4 GB, Chrome started with `--force_high_performance_gpu` (without it Chrome picks the built-in graphics).
Models (since deleted): whisper-large-v3-turbo q4f16, Kim_Vocal_2 fp16. Tests were throwaway pages, one short run each.

- Vocal separation: 0.75 s for 5.9 s of song, 1.5 s with the visuals running. Words did not get clearly better with it.
- Words: 3 to 5 s for 20 s of song. Windows of 12 s often collapse into "me", so give it 20 s.
- Visuals at 1300x677: 144 fps alone, 92 to 96 on average with a model running, worst hitch 0.43 s.
- Overlapping windows agree: 少女レイ chorus 76%, TURN OVER verse about 39% (mixed window lengths), YOUNG GIRL A chorus 22%.
- It invents text when nobody sings (credits, a stray word), and can loop for 18 to 20 s on YOUNG GIRL A. Needs a length cap and a singing check.
- No reference lyrics were compared, so agreement is not accuracy.

## Live speech model test: chibi-asr int8 (2026-12-31)

24 s of the TURN OVER verse (from 0:48), sound fed 0.1 s at a time, on the processor. Compared with whisper-large-v3-turbo, not with real lyrics.

- Its own live mode loses most of the singing. Rereading the last 4 s every 0.8 s works best: 0.2 to 0.56 s per read.
- Matching pieces turn up about 0.7 to 0.9 s after they are sung (rough, line times come from Whisper).
- Only 17 to 20 of 78 three-character pieces match Whisper (upper limit is lower than 78: Whisper's own two reads differ).
- Words heard twice in a row on the full mix: 3 of 5 are also in Whisper's reading. On separated vocals: 1 of 7. Tiny sample.
- What it gets right is mostly small words. Sounds (katakana) are closer than the kanji.
- Correction: the "break" at 2:50 is not instrumental, both models hear the same line there. The invented-text check still needs a part with no singing.

## ReazonSpeech k2-v2 int8 test (2026-12-31)

Same 24 s of the TURN OVER verse, on the processor with 4 threads (the page must be served with cross-origin isolation headers, or it gets 1). Compared with whisper-large-v3-turbo, not real lyrics. Visuals were not running.

- Three-character pieces of Whisper's reading heard at some point: 43 of 67 (last 4 s reread), 47 (last 8 s), 58 (last 8 s, vocals separated first). chibi-asr got 17 to 20 of 78.
- One read takes 0.2 to 0.39 s for 4 s of song, 0.2 to 0.66 s for 8 s. It was reread every 0.8 s.
- It gives a probability per character. Accepting runs of 3+ characters at 0.75 or more: separated vocals 10 of 13 in Whisper's reading, median delay 1.4 s, worst 6.6 s. Full mix, 8 s: 6 of 11, 1.8 s.
- Delays leave out the vocal separation, which adds about 1 s or more (estimate).
- Cut-offs were tried on this one take, so they may not hold on other songs. Not tested: louder songs, a part with no singing, running next to the visuals.
- Test code is in the session scratch folder only (reazon.js, live2.js).

## ReazonSpeech on two more songs (2026-12-31)

Same setup, last 8 s reread every 0.8 s, runs of 3+ characters at 0.75 or more. Visuals were not running.

- 少女レイ chorus (24 s from 1:10): confident pieces in Whisper's reading 6 of 7 on the full mix (median delay 1.4 s), 9 of 9 on separated vocals (2.7 s, plus the separation).
- YOUNG GIRL A chorus (24 s from 1:16): almost nothing. 1 confident piece on the full mix, 4 on separated vocals. Nothing to check them against: Whisper took over 35 s and was stopped.
- First 8 s of both songs, vocal separation finds little or no voice (level 0 to 5% of the mix): no confident words. YOUNG GIRL A's intro is loud, 少女レイ's is quiet.
- So it goes quiet rather than inventing words. One read of the whole YOUNG GIRL A intro gave a single unsure sound (0.52), under the cut-off.

## Lyrics in the visualizer (2026-12-31)

Real page, 1300x800 window, RX 5500M, YouTube tab shared, about 28 s each.

- 144 fps with lyrics off and on. Worst frame 28 ms on 少女レイ; on TURN OVER 63 ms in one run, 9 ms in the next.
- 少女レイ: 6 words, 0.4 to 2.5 s after they were sung. TURN OVER: 7 and 4 words, 0.4 to 3.3 s. One word every 4 to 7 s.
- Some were wrong or only part of a word (陸, 取り付け, 度目).
- Fixed on the way: the fine ear, which follows the lead line, got no sound on the real page, because stop() unplugged it before every song. Only check.js ever fed it.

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

## Lyrics read ahead and looked up (2026-12-31)

Song files only. The model reads the whole file ahead of the music, lyrics come from lrclib.net by title, and they only count if they match what was heard.

- Real files, share of what was heard that is in the lyrics found: a cover of 抜錨 0.72 to 0.87, YOUNG GIRL A rock cover 0.45. 少女レイ cover matched too. Matched within the first two to five pieces read.
- BALALAIKA Acoustic Ver. (9Lana), more than half English, which the model cannot hear. No file here, so the real timed lyrics with made-up hearing (English as random kana, 15 % wrong, 20 % missing): right version 0.47, usual version 0.33, other songs 0. All 70 lines placed, half of them within 0.04 s, nine in ten within 0.17.
- Words on time: offline film, every phrase starts within one frame. In a covered browser pane 0.27 s late in the middle, since it drew with gaps of up to a second.
- Reading 8 s of song took 1.5 to 4 s with a game running and the processor at 99 %, against 0.2 to 0.7 s before. Loading the model took 21 s then. A song waits up to 10 s for its first words.
- Lining up 69 versions after every piece was slow, so once one fits, only the best four are kept: under 0.1 s.
- Covers, 22 files from video sites: the original's lyrics are there under the song's title for 19. Not on lrclib.net at all, also not under the original artist: バスケットワーム, よくばり, 東京は夜.
- ザネリ and シザーハンズ (covers, matched with the originals' lyrics): matched after 3 % of the file. ザネリ has no times there and scored 0.74 to 0.91. シザーハンズ first sat 70 s off, since it opens with a chorus that comes back; now 0 to 2 s from the first piece on.

## Lyrics timed by ear (2027-01-01)

The model is asked twice: what is sung, and, once the lyrics are known, when each of those characters is sung. Run on whole songs outside the browser, lines placed by ear, before and after:

| Song | Before | After |
|---|---|---|
| うみなおし | 24 of 81 | 67 of 82 |
| 乙女解剖 | 41 of 95 (translation counted) | 47 of 55 |
| プロポーズ | 53 of 57 | 56 of 57 |
| ボッカデラベリタ | 17 of 53 | 34 of 53 |
| スーサイドパレヱド | 11 of 48 | 25 of 57 |
| Penguin's Detour | 46 of 48 | 48 of 48 |
| ダリラ | no lyrics | 27 of 33 |
| ヒステリックナイトガール | not run | 23 of 42 |

- Line starts against the lyrics' own times, 42 s of four songs: usually 0.06 to 0.11 s off, nine in ten within 0.24 to 0.51 s.
- The same with those times moved by up to 0.8 s at random: 0.14 to 0.15 s on three songs, before 0.18 to 0.63. On 乙女解剖 that lands on a repeat 18 s away, from so short a piece.
- No times at all: better on 乙女解剖 and うみなおし, still up to 2.4 s off on lines the model does not hear.
- Why the model went silent: the same music gave 0 characters read from second 42 and 26 from second 43. A push of 1 against silence gives 169 right characters where there were 115 (four songs, 42 s each) and costs nothing.
- Tried and dropped: only the middle of the stereo picture (57 right down to 39), a wider search without times, and vowels from the plain sound, which picked the right lyrics 45 to 64 % of the time, where guessing gives 50 (measured in another session).
- Wrong lyrics are still turned down: two songs against another song's lyrics, score 0.
- Phrases on screen for under 0.3 s: 8 to 1 and 9 to 2 on two songs.

## The split built in (2027-01-01)

Song files only, before the song starts. The singer and the drums are heard alone, 60 times a second, and only those numbers are kept. All on the built-in chip, one run each unless said.

- Wait: Larping 78 s, YOUNG GIRL A 125 s, BALALAIKA 126 s with the lyrics read at the same time. The RX 5500M was not timed with this version (the splitting alone took 18 to 36 s there). Lowest free memory seen 3.2 GB.
- Kicks found, whole mix and split: Larping 424 and 229, YOUNG GIRL A 641 and 544, BALALAIKA, which has no drums, 611 and 4. Snares 57 and 132, 211 and 404, 368 and 1.
- The voice is there at 96 to 100 % of the characters the lyric reader timed.
- The picture, 60 s from second 40, two runs each, usual change and top tenth in percent: Larping 7.1 / 31.9 before, 6.0 / 32.9 with the split. YOUNG GIRL A 15.0 / 33.6 and 15.6 / 35.8. BALALAIKA 0.7 / 3.2 and 0.5 / 2.4, so a song without drums gets calmer.
- The full precision model that can be downloaded gives the same 19 kicks and 2 snares as the smaller one used here, on 20 s of Larping.
- `split()`: every hit arrives once at 30 and 144 frames a second, none after a jump, and leftovers do not count as a singer.
- `film('chorus')`, which does not use the split, flashed 4.5 to 7.5 times in its worst second over six runs. The 4 noted before was a lucky run.
- No singer: two made-up songs give a voice 0.2 and 0 % of the time and no new lines. A real instrumental was not tried. Nobody checked whether some of the kicks that are gone on Larping were real.

## Fewer big blocks of colour (2027-01-01)

A frame counts as crowded when three or more colours each fill at least a tenth of the picture in solid blocks. Two stretches of 50 s per song, twice each, before and after.

- Larping 17.8 % of frames before, 3.1 % after. YOUNG GIRL A 6.0 and 2.6 %.
- Usual change and top tenth stay: Larping 12.2 / 39.7 and 12.6 / 39.6, YOUNG GIRL A 15.8 / 41.2 and 14.6 / 40.0.
- The worst layouts were `thirds`, `slant` and `rows`, whose windows each had another ground colour.

## Hearing each track, and calmer scenes (2027-01-01)

`hear.js` reads the finished tracks instead of vis.wasm. vis.wasm waits 0.14 s after a hit, so it misses fast drums.

| | Larping: whole song / old split / now | YOUNG GIRL A | BALALAIKA (no drums) |
|---|---|---|---|
| Kicks | 424 / 234 / 506 | 641 / 544 / 857 | 611 / 191 / 1 |
| Snares | 57 / 143 / 134 | 211 / 411 / 531 | 368 / 1 / 5 |
| Bass notes, strokes of the rest | 476, 495 | 495, 465 | 381, 763 |

- On tracks made in `check.js` (`ears()`) it finds all hits and at most 3% are wrong. Real songs have no answer sheet.
- Strokes fall on a drum as often as chance (19 against 18%, 32 against 33%), so the drums do not leak into them.
- The wait grew a little. YOUNG GIRL A on the built-in chip, back to back: new 120 s, old 109 s, new 116 s. Larping 75 s, BALALAIKA 119 s.
- A deep kick swings while it rings, and 28 and 43 of the kicks were only that. They are out.

Scenes, 60 s each, one run, old against new (one of the two YOUNG GIRL A runs from 60 s is left out of the table: 0.59 big changes a second, 0 of 8 repeats):

| | New forms a minute | Scenes that look like one of the last minute | Usual change, top tenth | Big changes a second |
|---|---|---|---|---|
| Larping from 40 s | 25 to 14 | 10 of 35 to 2 of 17 | 13.9, 40.1 to 12.7, 39.2 | 0.91 to 1.0 |
| YOUNG GIRL A from 60 s | 8 to 7 | 5 of 18 to 0 of 7 | 17.4, 39.4 to 18.2, 45.3 | 0.86 to 1.32 |
| YOUNG GIRL A from 130 s | 13 to 7 | 10 of 24 to 1 of 8 | 22.7, 45 to 16.7, 36.6 | 1.09 to 0.91 |
| BALALAIKA from 60 s | 6 to 5 | 2 of 7 to 1 of 7 | 0.5, 5.2 to 0.3, 3.6 | 0.05 to 0.04 |

Flashes a second at worst in `film('chorus')`: 6.5 and 5.5, 4.5 to 7.5 before. Lyric lines in pieces that run corner to corner: 151 to 56 of 300 made-up ones.

After a review, same day (the table above is from before it):

- Fast drums could freeze the picture up to 10 (Larping) and 15 (YOUNG GIRL A) times a minute, before the new listener 0.4 and 0.8. It now takes eight hits in 0.6 s: 1.2 and 1.6.
- YOUNG GIRL A from the start, 200 s, old picture against new on the same tracks: 37 of 73 scenes looked like one of the last minute, now 1 of 25. Flashes at worst 9 a second, now 8. That is still over the guideline of 3.
- A chorus that is sung again brings its scenes back in the same order, known by its words. Tested with made-up lines 72 s apart: 4 scenes came back, 0 of the 13 others repeated. Not tested on real lyrics. Without lyrics only a passage that sounds the same is known again.
- Frames with three or more big colours, 40 s: YOUNG GIRL A 3.3% in the version before, 18 to 28% with the new scenes, 5, 7 and 0% after the third colour got a thinner band of light. Larping 8.2% before, now 2.2%.
- Muting one sound at a time proves nothing: two runs with nothing muted differ as much (18.1 and 23.1).

## 2027-01-01, hard songs are read three times

Files only. Under 80% of the lines placed by the first read counts as hard: YOUNG GIRL A, Larping and BALALAIKA got 45 to 67%, 少女レイ 97%. Four songs, so the limit is a guess for others.

- Lyrics timed for a recording of this length: their times lead. Khang picked this timing blind on YOUNG GIRL A ("much much better"). The app puts 43 of 44 lines where that version had them, one is 0.5 s off. Before, 24 were over 0.5 s off.
- Lyrics without times, lines within 0.5 s of the real ones, tested with the times hidden: YOUNG GIRL A 38% with one read, 48% with three. Larping 45 and 66%, and 64% in a run of the finished app code.
- 少女レイ is read once and comes out exactly as before.
- Reading takes longer: YOUNG GIRL A 93 and 106 s instead of 44, Larping 66 instead of 30, BALALAIKA 79 instead of 32. On a first play the split hides that (YOUNG GIRL A: lyrics done at 84 s, split at 128 s). On a replay the split is remembered and the lyrics are not, so YOUNG GIRL A starts after 64 s.
- Pressing play during the second read: done 0.5 s later, and no change to the words after that.
- Not covered: lyrics only timed for a recording of another length stay as the first read had them.

## Words after a held note

A line of 9Lana's プロポーズ came 1.8 s early: the singer holds the last sound before it, the words after were not heard, and were put right behind it. Now two or more unheard characters with over a second to spare are heard once more, anywhere in that gap. If that is unclear, the rhythm of the same line sung elsewhere is used.

| Song | Lines that moved over 0.3 s | Added time |
|---|---|---|
| プロポーズ (9Lana, MV) | 7 of 49 | 6.3 s |
| プロポーズ (なとり cover) | 0 | 1.4 s |
| 少女レイ | 1, by 0.3 s | 2.8 s |
| Larping | 0 | 0.6 s |
| YOUNG GIRL A | 1, in its second half | 1.9 s |
| BALALAIKA acoustic | 0 | 3.2 s |

On the first song, characters over 0.5 s away from the same line sung elsewhere went from 40 to 22 of 267. How sure the model is: the right words -0.2 to -3.5 on average, words from elsewhere in the song -2.4 to -5, so the limit is -2.5. Not checked by ear.

## Where the voice comes back after a held sound

The splitter now also lists sounds held for half a second or longer, and when the voice comes back after them (`stretched()` in `hear.js`). The first character after one is put there (`letGo()` in `lines.js`): an unheard one from any distance, one the model heard only if it is 0.15 to 0.5 s late.

Tuned on five voice tracks: 26 holds, no character the model was sure of falls inside one, and the next sure character comes 0.02 s (middle value) after the voice is back.

| Song | Holds | Lines that moved |
|---|---|---|
| プロポーズ (9Lana, MV) | 8 | 2, by 0.4 s earlier |
| プロポーズ (なとり cover) | 0 | 0 |
| 少女レイ | 12 | 1, one character by 0.6 s |
| Larping | 3 | 0 |
| YOUNG GIRL A | 0 | 0 |
| BALALAIKA acoustic | 3 | 0 |

In the real page the line Khang pointed at starts at 34.35 s (32.93 s without the search, 34.76 s with it). Measuring adds about 1.5 s to a split; splits kept from before are made again once. Lines less than 10 s ahead used to keep their rough times for good when the song already played as reading ended, even after winding back. A clip of Khang's screen showed exactly those times. Now the part just ahead is corrected while the song is still being read, and only the line on screen stays (`swap()` in `lines.js`). Drawn in the real page, play pressed after:

| Play pressed after | The line (sung from about 34.35 s) | The one after it |
|---|---|---|
| before this fix | 32.92 s | 35.62 s |
| 2 s (the split had not loaded yet) | 34.75 s | 36.92 s |
| 6 s | 34.33 s | 36.92 s |
| wound back later | 34.33 s | 36.92 s |

### When the same song reads differently

A second clip of Khang's screen showed the line at 32.8 s again. The reader's answer for soft words hangs on chance: the same file, moved by one sample or with noise nobody hears, gave other times, and browsers differ by more than that. The 34.35 s above was luck: the words were never heard there, a rhythm was copied from the second time the line is sung. Loading a saved split was also stopped by pressing play early, so then nothing was known about held sounds.

Now what was "heard" inside a held sound is dropped (`doubt()`), the words behind it are only looked for from when the voice is back, five times from slightly different starts, and go where most agree. A saved split is always used.

Start of that line in eight versions of the sound (as it is, 0.6% quieter, moved by 1, 40, 80 and 120 samples, two kinds of faint noise):

| | Before | Now |
|---|---|---|
| Song split | 32.65 to 34.35 s | 34.35 s in all eight (three of them measured again after the last small changes) |
| Not split | 32.65 to 33.24 s, or 34.76 s | 33.8 to 34.2 s in three of the four measured, still 33.24 s in one |
| Last character of the line, split | 32.71 to 35.05 s | 35.4 to 36.1 s, sung at about 36.2 s |

Six songs, lines with a character moved by more than 0.1 s: this one 2, 少女レイ 1, BALALAIKA acoustic 1, YOUNG GIRL A 1, Larping and the なとり cover 0. Asking five times everywhere was tried: 40 s more for this song, and one character 4 s off. Songs split before are split again once.

Not solved: without a split, which is when play is pressed before the first one is done, the line may still be a second early.

### A chorus that comes back, and lines nothing was heard of

GO ON DOLL (200 s, half in English, lyrics without times) fell apart in its second half. The reader only knows Japanese and heard almost nothing from 149 to 170 s. Lines there were guessed, and three that were only found by asking for them were taken as heard. They left no room for one line, which was dropped, and the rest ended up as much as 3.4 s late.

`retrace()` now puts unheard lines of a passage that comes twice where they stood the other time. It found the second chorus 121.9 s after the first. The sound says the same: loudness of the whole mix matches best at 121.55 s, of the singer alone at 121.75 s. Where weak finds leave no room for another line, the stretch is shared out again.

| Line (start) | Before | Now | Sung |
|---|---|---|---|
| First of the second chorus | 167.4 s | 164.1 s | about 164.0 s, by the sound |
| Third of it | 170.7 s | 169.3 s | about 169.2 s, by the sound |
| One in the fast part, heard once at 154.6 s in its middle | 156.7 s | 155.2 s | about 154.3 s, estimated |

The real page shows these times. Only for lyrics without times, so the six other songs are not touched. With their times hidden: Larping, one line moved, from 1.3 s off to 0.3 s off. YOUNG GIRL A, nothing moved. BALALAIKA acoustic found no lyrics that way.

Tried and left out: asking for the whole unheard stretch at once, in the mix and in the singer alone. Half a second more sound in front gave quite different answers.

Not solved: the fast English part from 150 to 164 s is still shared out evenly, so a line there can be about a second off.

### A last sound found far too late

On Khang's screen a line of the fast part of GO ON DOLL kept its last but one sound for 2 s, as the last ones were found at 154.1 s instead of about 152.4 s. All lines behind it waited. Such a lone find in a line that was only found by asking no longer counts, a line that is nearly all there stays as a fixed point, and chorus lines that were left out can come back from the other chorus. Same reader, before and after:

| | Before | After | |
|---|---|---|---|
| GO ON DOLL, end of that line | 153.1 s | 152.5 s | 152.5 s in the one read that heard it well |
| the line two after it | 155.3 s | 154.7 s | heard at 154.3 s in that read |
| second chorus, sound moved by 5 ms | 167.1 s | 164.0 s | sung at about 164.0 s |
| lines that were missing | 2 | 1 | the last line of the chorus is back, at 189.7 s |
| YOUNG GIRL A with hidden times, end of a line | 96.22 s | 95.64 s | 95.63 s |
| the line after it | 96.42 s | 96.16 s | 96.15 s |

Larping did not change (read before the last corrections). Made-up songs, 2000: 37 lines got more than a second better, 17 worse. A chorus that stops halfway for an instrumental ending would still show its other lines.

### Line starts from the singer's pauses (tried, not built in)

Lines nothing was heard of could start where the singer comes back after a pause. Tested on the split voice: lines with known times were hidden, three, five and eight in a row, and placed again. Mean distance from the known start:

| | Shared out evenly | Over the time someone sings | Also starting at pauses |
|---|---|---|---|
| GO ON DOLL (15 lines with known starts) | 1.14 s | 1.07 s | 1.09 s |
| プロポーズ, なとり cover (45) | 0.64 s | 0.53 s | 0.46 s |
| プロポーズ, the MV (37) | 1.70 s | 1.31 s | 1.26 s |

It helps where the singer breathes between lines. The fast part of GO ON DOLL from 149 to 164 s has three gaps of about 0.1 s, so its lines move by 0.2 s at most, and the one known to be about 0.9 s late gets 0.2 s better. The two other songs are the same song sung twice, which is too little to build on.

### Lyrics and picture together

The picture used to listen for sung lines by itself and knew nothing of where the words stood. Now a new line turns the page, other turns wait if a line is about to start, a new part of the lyrics brings a new form, and the form moves out of the way of the words and goes along with how they come in.

| 30 to 64 s of each | Lines that start with a page turn, before | Now | Page turns, before | Now |
|---|---|---|---|---|
| GO ON DOLL from 120 s | 1 of 28 | 21 of 29 | 26 | 32 |
| GO ON DOLL from 30 s | 1 of 12 | 7 of 12 | 10 | 14 |
| 少女レイ from 40 s | 1 of 10 | 5 of 10 | 14 | 14 |
| プロポーズ from 30 s | 2 of 6 | 4 of 6 | 17 | 15 |

One run each, and runs differ by a line or two. Songs without lyrics keep the old rules.
