# web/picture/: the picture

| | |
|---|---|
| In | What `vis.wasm` measured, the single tracks from `../parts.js`, the lyrics from `../lyrics/words.js` |
| Out | The canvas, drawn with WebGL 2 |

## Files

| File | What it does | Open it when |
|---|---|---|
| `form.js` | Runs the page: the form, scenes, colours and glitches | anything about looks, cuts or speed |
| `acts.js` | What the page does to whoever watches: makes them wait, gives it all at once, leaves them alone | overlays, holding back, release |
| `band.js` | Who leads, and what the drums are about to do | the picture follows the wrong player |
| `memory.js` | Notices when a passage comes back | a chorus should look like the last one |

`form.js` is long. Search for the function first.

## Watch out

- `STATE` and `EDGES` have twins in `blood/`, see [blood/CONTEXT.md](../../blood/CONTEXT.md).
- Loud levels flash more than 3 times a second. Count flashes before and after a change, in the same test and song.
- A hidden browser tab draws about one frame a second. Do not judge speed there.

## Check

In the page's console: `const c = await import('./check.js')`, then `c.acts()`, `c.band()`, `c.bursts()`, and `c.film(['blade'])` for a sheet of frames.

Measured before: [picture.md](../../docs/measurements/picture.md). How others cut and move: [reels.md](../../docs/measurements/reels.md).
