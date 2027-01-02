# Splitting a song into tracks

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
