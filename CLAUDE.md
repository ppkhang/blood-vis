# Blood Vis

A music visualizer with live lyrics. Blood (a pre-alpha language, compiled to WebAssembly) measures the song, the page draws it.
How to run it and where the models come from: [README.md](README.md).

Find your task below, read that folder's `CONTEXT.md`, then only the files it names.

## Map

```
blood/             the listener and the 3D form, in Blood
web/               the page. Files right here: where the sound comes from, and what is heard in it
  lyrics/          finding, reading, timing and showing lyrics
  picture/         drawing: the form, scenes, colours, overlays
  models/          speech and splitting models, not in git
  *.wasm           built from blood/, not in git
docs/measurements/ what was tried and measured, by topic
build.ps1          checks, tests and builds blood/ into web/vis.wasm and web/shapes.wasm (needs Docker)
serve.py           serves web/ on http://localhost:8137
```

## Where to go

| Task | Read | Skip |
|---|---|---|
| How the song is measured, levels, drums in the whole mix | [blood/CONTEXT.md](blood/CONTEXT.md) | `web/lyrics/` |
| Song files, YouTube, mic, splitting into tracks | [web/CONTEXT.md](web/CONTEXT.md) | `web/picture/`, `web/lyrics/` |
| Lyrics: wrong words, wrong time, how they look | [web/lyrics/CONTEXT.md](web/lyrics/CONTEXT.md) | `blood/` |
| Scenes, colours, overlays, flashing | [web/picture/CONTEXT.md](web/picture/CONTEXT.md) | `web/lyrics/`, except `words.js` for type on screen |
| 3D shapes | [blood/CONTEXT.md](blood/CONTEXT.md), then `web/shapes.js` | `web/lyrics/` |
| Why a number is what it is | the one file in `docs/measurements/` the folder's guide names | the other ones |

## Rules

- One home per fact. Measurements go in `docs/measurements/`, what a file does in its folder's `CONTEXT.md`, how to run it in the README.
- A guide says where things are, not what they contain. Under 80 lines each.
- A new file goes in the folder of its job and gets a line in that guide.
- Every rule in the code has to work for any song, never for one.
