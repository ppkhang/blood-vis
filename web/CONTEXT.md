# web/: the page and its sound

| | |
|---|---|
| In | A song file, YouTube, the PC's sound, the mic or the demo |
| Out | One analyser and the song's time for `picture/`, and for song files what was heard in each track |

## Files

| File | What it does |
|---|---|
| `index.html` | The page and its buttons. Starts `picture/form.js` |
| `sound.js` | Where the sound comes from. Starts the lyrics reader and the splitter |
| `tube.js` | YouTube: finding and playing |
| `mild.js` | Scores how hard a whole song file drives before it plays: that sets how high its looks can go, and the mildest songs get a quiet look of their own |
| `split.js` | Splits a song file into drums, bass, voice and the rest, in its own thread |
| `hear.js` | Finds the kicks, snares, hats, crashes, bass notes and strokes in the single tracks |
| `parts.js` | Keeps what was heard in each track and hands it out by song time |
| `shapes.js` | What each body suits, and which ones a song gets by how it sounds. Used by `sound.js` and `picture/form.js` |
| `check.js` | All checks, on made-up songs |

Lyrics: [lyrics/CONTEXT.md](lyrics/CONTEXT.md). Drawing: [picture/CONTEXT.md](picture/CONTEXT.md).

## Before you touch or move

- `hear.js`, `parts.js` and `split.js` stay in this folder on purpose. Saved splits are filed under the path, date and size of these three, `vis.wasm` and the splitting model. Editing or moving one makes every song split again, 20 seconds to 2 minutes each.
- `fetch('vis.wasm')` counts from the page. `new URL(..., import.meta.url)` and `import` count from the file they are in.

## Check

In the page's console: `const c = await import('./check.js')`, then `c.split()`, `c.ears()` and `c.drives()`. Made-up songs miss most real problems, so play a real song too.

Measured before: [split.md](../docs/measurements/split.md).
