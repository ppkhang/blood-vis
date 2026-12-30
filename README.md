# Blood Vis

A particle visualizer written in [Blood](https://github.com/anomalyco/blood), compiled to WebAssembly.
100,000 particles orbit your pointer. Blood moves them and draws every pixel; JavaScript only passes in
the pointer position and puts the finished picture on a canvas.

## Run it

You need Docker and any static file server. Blood itself runs inside the container.

```powershell
powershell -ExecutionPolicy Bypass -File build.ps1
```

```powershell
python -m http.server 8137 -d web
```

Then open http://localhost:8137.

## Files

| File | What it does |
|---|---|
| `vis.blood` | Particle movement and drawing |
| `vis_tests.blood` | Tests, run by every build |
| `web/index.html` | The page |
| `Dockerfile` | Blood 0.0.28, Clang and the WebAssembly linker |
| `build.ps1` | Checks, tests and builds `web/vis.wasm` |

Blood is pre-alpha and changes without backward compatibility, so its version is pinned in the `Dockerfile`.
