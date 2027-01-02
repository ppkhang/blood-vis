# Blood Vis

A music visualizer written in [Blood](https://github.com/anomalyco/blood), compiled to WebAssembly.
One 3D form is shaped by the song: Blood listens to the singer, the drums and each instrument, and picks
one of eight levels of intensity. The page draws it with WebGL. It plays a song file, YouTube, your PC's sound or your mic.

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

## YouTube

Paste a link and press YouTube. The browser asks to share this tab: say yes with sound on, because that is the only way
the page can hear the video. It asks once, not for every song. This needs Chrome, Edge or Brave.

Searching by name needs your own free key for the
[YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com). Paste it in when the page asks. It stays in
your browser and is only sent to Google. Google allows 100 searches a day.

## Lyrics

Tick "Lyrics" and play a song file or YouTube. The page looks the lyrics up by the song's title and shows them as
they are sung. Covers use the original's lyrics. The title is sent to these sites, the sound itself stays on your PC:

- [LRCLIB](https://lrclib.net), often with timings
- [VocaDB](https://vocadb.net) and [UtaiteDB](https://utaitedb.net), without timings: Vocaloid songs and their covers

The lyrics belong to whoever wrote them. This repo holds none.

A file is read first and starts when that is done, or when you press play. YouTube cannot be read ahead, so there the page listens along, and only lyrics with timings work.
A song that is hard to hear is read three times, which takes longer. Pressing play skips the rest of that too.

The speech model that lines the lyrics up with your file is **not in this repo**, because it is too big
(about 160 MB, plus 29 MB to run it). Without it, lyrics only show for songs that are on lrclib.net with timings
and are about as long as your file, so most covers will have none. To get everything, add these files:

| Folder | Files | From |
|---|---|---|
| `web/models/reazon/` | `tokens.txt` and `encoder-`, `decoder-` and `joiner-epoch-99-avg-1.int8.onnx` | [reazonspeech-k2-v2](https://huggingface.co/reazon-research/reazonspeech-k2-v2) |
| `web/models/lib/` | `ort.webgpu.bundle.min.mjs` and `ort-wasm-simd-threaded.asyncify.wasm` | the `dist` folder of [onnxruntime-web 1.31.1](https://www.npmjs.com/package/onnxruntime-web/v/1.31.1) |
| `web/models/split/` | `htdemucs_embedded.onnx` (181 MB), saved as `voice-drums.onnx` | [demucs-web-onnx](https://huggingface.co/timcsy/demucs-web-onnx), HTDemucs, MIT |

With the last one and a browser that has WebGPU, a song file is split into voice and drums before it starts, so the picture follows the real singer
and the real drums. That takes 20 seconds to 2 minutes, depending on the graphics chip. Press play to skip it. Songs over 10 minutes are not split.
The result is kept in your browser (the last 100 songs, 1 to 4 MB each), so the same file is not split again. Clearing the site's data removes it.

The speech model only knows Japanese. If no lyrics are found, only the Japanese words it is sure of are shown.

## Files

| Folder | What is in it |
|---|---|
| [`blood/`](blood/CONTEXT.md) | Listens to the music and shapes the 3D form, in Blood |
| [`web/`](web/CONTEXT.md) | The page, where the sound comes from, splitting a song |
| [`web/lyrics/`](web/lyrics/CONTEXT.md) | Lyrics: finding them online, reading the song, matching, showing |
| [`web/picture/`](web/picture/CONTEXT.md) | Scenes, colours, glitches and overlays |
| `docs/measurements/` | Measurements, by topic |

Each folder's `CONTEXT.md` says what every file does. `build.ps1` checks, tests and builds `web/vis.wasm` and `web/shapes.wasm`, with the tools in the `Dockerfile`.

Blood is pre-alpha and changes without backward compatibility, so its version is pinned in the `Dockerfile`.
