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
