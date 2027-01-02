# Lyrics: reading and looking up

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

## Lyrics read ahead and looked up (2026-12-31)

Song files only. The model reads the whole file ahead of the music, lyrics come from lrclib.net by title, and they only count if they match what was heard.

- Real files, share of what was heard that is in the lyrics found: a cover of 抜錨 0.72 to 0.87, YOUNG GIRL A rock cover 0.45. 少女レイ cover matched too. Matched within the first two to five pieces read.
- BALALAIKA Acoustic Ver. (9Lana), more than half English, which the model cannot hear. No file here, so the real timed lyrics with made-up hearing (English as random kana, 15 % wrong, 20 % missing): right version 0.47, usual version 0.33, other songs 0. All 70 lines placed, half of them within 0.04 s, nine in ten within 0.17.
- Words on time: offline film, every phrase starts within one frame. In a covered browser pane 0.27 s late in the middle, since it drew with gaps of up to a second.
- Reading 8 s of song took 1.5 to 4 s with a game running and the processor at 99 %, against 0.2 to 0.7 s before. Loading the model took 21 s then. A song waits up to 10 s for its first words.
- Lining up 69 versions after every piece was slow, so once one fits, only the best four are kept: under 0.1 s.
- Covers, 22 files from video sites: the original's lyrics are there under the song's title for 19. Not on lrclib.net at all, also not under the original artist: バスケットワーム, よくばり, 東京は夜.
- ザネリ and シザーハンズ (covers, matched with the originals' lyrics): matched after 3 % of the file. ザネリ has no times there and scored 0.74 to 0.91. シザーハンズ first sat 70 s off, since it opens with a chorus that comes back; now 0 to 2 s from the first piece on.

## 2027-01-01, hard songs are read three times

Files only. Under 80% of the lines placed by the first read counts as hard: YOUNG GIRL A, Larping and BALALAIKA got 45 to 67%, 少女レイ 97%. Four songs, so the limit is a guess for others.

- Lyrics timed for a recording of this length: their times lead. Khang picked this timing blind on YOUNG GIRL A ("much much better"). The app puts 43 of 44 lines where that version had them, one is 0.5 s off. Before, 24 were over 0.5 s off.
- Lyrics without times, lines within 0.5 s of the real ones, tested with the times hidden: YOUNG GIRL A 38% with one read, 48% with three. Larping 45 and 66%, and 64% in a run of the finished app code.
- 少女レイ is read once and comes out exactly as before.
- Reading takes longer: YOUNG GIRL A 93 and 106 s instead of 44, Larping 66 instead of 30, BALALAIKA 79 instead of 32. On a first play the split hides that (YOUNG GIRL A: lyrics done at 84 s, split at 128 s). On a replay the split is remembered and the lyrics are not, so YOUNG GIRL A starts after 64 s.
- Pressing play during the second read: done 0.5 s later, and no change to the words after that.
- Not covered: lyrics only timed for a recording of another length stay as the first read had them.
