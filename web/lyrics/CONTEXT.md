# web/lyrics/: lyrics

| | |
|---|---|
| In | The song's title and sound from `../sound.js` |
| Out | Which characters to show when, and how they look, for `../picture/form.js` |

## Files, in the order a song goes through them

| File | What it does | Open it when |
|---|---|---|
| `look.js` | Looks the lyrics up online, in the page | none or the wrong lyrics were found |
| `listen.js` | Reads the song with the speech model, in its own thread | words are not heard |
| `lines.js` | Matches lyrics to what was heard, times them, cuts them into pieces | words come early, late or badly cut |
| `words.js` | Lays them out and draws them | they look wrong on screen |

`lines.js` and `words.js` are long. Search for the function first.

## Watch out

- No network work in `listen.js`: the model blocks that thread, so answers time out. It belongs in `look.js`.
- The reader hangs when the page comes from a second test server with the threading headers on. Test it on port 8137.
- The model knows Japanese only.

## Check

In the page's console: `(await import('./check.js')).lyrics()`. All should be true. Its `patient` counts milliseconds, so run it alone.
Then a real song, with play pressed early as well.

Measured before: [lyrics-timing.md](../../docs/measurements/lyrics-timing.md), [lyrics-reading.md](../../docs/measurements/lyrics-reading.md). How others set words: [reels.md](../../docs/measurements/reels.md).
