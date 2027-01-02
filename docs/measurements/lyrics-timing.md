# Lyrics: timing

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
