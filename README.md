# Plantd.

A simple, interactive garden mapping and planting tracker.

## Initial development prototype
Open index.html in a browser, or serve this repository as static files. The layout editor lets you explore a fictional garden, draw and reshape beds, add pots and permanent features, move and rename features, undo changes, and export or restore a layout backup.

Currently this is a **layout-only prototype**. Data saves only in the current browser. Plant entry, cloud synchronization, and private garden provisioning are planned next stages. No actual garden data is included.

## Run locally
No dependencies or build step are required. For example:
```sh
python -m http.server 8000
```
Then open http://localhost:8000.

See [REQUIREMENTS.md](REQUIREMENTS.md), [ARCHITECTURE.md](ARCHITECTURE.md) and [ROADMAP.md](ROADMAP.md).
