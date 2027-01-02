# How reels and lyric videos do it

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
