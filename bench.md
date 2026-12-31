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

Not measured yet: https://www.youtube.com/watch?v=DDL3-xC-Aro (Khang's spare).

## Lyrics speed test (2026-12-31)

Ryzen 5 4600H, RX 5500M 4 GB, Chrome started with `--force_high_performance_gpu` (without it Chrome picks the built-in graphics).
Models are in web/models (git ignores it): whisper-large-v3-turbo q4f16, Kim_Vocal_2 fp16. Tests were throwaway pages, one short run each.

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
