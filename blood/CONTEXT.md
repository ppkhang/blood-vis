# blood/: the listener and the form

| | |
|---|---|
| In | The sound's spectrum from the page, once a frame |
| Out | `web/vis.wasm`: what was heard (drums, singer, level, section) and the triangles of the 3D form. `web/shapes.wasm`: the newer bodies |

## Files

| File | What it does |
|---|---|
| `vis.blood` | Measures the song: `vis_hear` for the whole mix, `vis_lead` for the singer |
| `form.blood` | Builds the 3D form from strips: the first eight bodies |
| `shapes/` | The newer bodies, a package of their own, so a new shape never changes `vis.wasm`. Built next to a copy of `form.blood` |
| `vis_tests.blood`, `form_tests.blood` | Tests, run by every build |
| `package.blood` | The package and what it exports |

## Keep in step

- Everything remembered between frames sits in one buffer the page owns. Its size and slots are `STATE` in `web/picture/form.js`, and the same numbers are in `web/check.js` and `web/split.js`.
- `edges` in `vis.blood` and `EDGES` in `web/picture/form.js` are the same list.
- A changed `vis.wasm` makes every song file split again the next time it plays.

## Check

`build.ps1` runs the tests. Then, in the page's console: `(await import('./check.js')).check()`, and `forms()`, `mixups()` and `voice()` from the same file.

Measured before: [songs.md](../docs/measurements/songs.md) for levels, [picture.md](../docs/measurements/picture.md) for drums and singer.
