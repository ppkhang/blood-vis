# Blood Vis

A music visualizer written in [Blood](https://github.com/anomalyco/blood), compiled to WebAssembly.
One 3D form is shaped by the song: Blood listens to the singer, the drums and each instrument, and picks
one of eight levels of intensity. The page draws it with WebGL. It plays a song file, your PC's sound or your mic.

**Warning:** the loudest levels flash more than the seizure safety guideline of 3 times a second.
Turn on "Less flashing" if that is a risk for you.

## Run it

You need Docker and Python. Blood itself runs inside the container.

```powershell
powershell -ExecutionPolicy Bypass -File build.ps1
```

```powershell
python serve.py
```

Then open http://localhost:8137.

## Lyrics

Tick "Lyrics" and play a song file. The page looks the lyrics up on [lrclib.net](https://lrclib.net) by the
song's title (the file itself stays on your PC) and shows them as they are sung. Covers use the original's lyrics.

The speech model that lines the lyrics up with your file is **not in this repo**, because it is too big
(about 160 MB, plus 29 MB to run it). Without it, lyrics only show for songs that are on lrclib.net with timings
and are about as long as your file, so most covers will have none. To get everything, add these files:

| Folder | Files | From |
|---|---|---|
| `web/models/reazon/` | `tokens.txt` and `encoder-`, `decoder-` and `joiner-epoch-99-avg-1.int8.onnx` | [reazonspeech-k2-v2](https://huggingface.co/reazon-research/reazonspeech-k2-v2) |
| `web/models/lib/` | `ort.webgpu.bundle.min.mjs` and `ort-wasm-simd-threaded.asyncify.wasm` | the `dist` folder of [onnxruntime-web 1.31.1](https://www.npmjs.com/package/onnxruntime-web/v/1.31.1) |

The model only knows Japanese. If no lyrics are found, only the Japanese words it is sure of are shown.

## Files

| File | What it does |
|---|---|
| `vis.blood` | Listens to the music |
| `form.blood` | Shapes the 3D form |
| `vis_tests.blood`, `form_tests.blood` | Tests, run by every build |
| `web/form.js` | Scenes, layouts, colours and glitches |
| `web/listen.js`, `web/lines.js`, `web/words.js` | Lyrics: reading the song, matching, showing |
| `bench.md` | Measurements |
| `Dockerfile` | Blood 0.0.28, Clang and the WebAssembly linker |
| `build.ps1` | Checks, tests and builds `web/vis.wasm` |

Blood is pre-alpha and changes without backward compatibility, so its version is pinned in the `Dockerfile`.
