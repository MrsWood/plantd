# Plantd.

A simple, interactive garden mapping and planting tracker.

Draw or reshape irregular garden beds, place or move pots, and record individual or grouped plantings with icons. Search by name, add custom plants, edit, move, duplicate, archive and restore records. Export full garden JSON or a plant list CSV. The public demo is fictional, browser-local, and contains no actual garden layout or planting data.

## Run locally
No dependencies or build step are required for the public demo. Serve this repository as static files, for example:
```sh
python -m http.server 8000
```
Then open http://localhost:8000.

See [REQUIREMENTS.md](REQUIREMENTS.md), [ARCHITECTURE.md](ARCHITECTURE.md), [ROADMAP.md](ROADMAP.md).

## Private Apps Script deployment
See [installation instructions](apps-script/README.md) and the generated [Code.gs](apps-script/Code.gs).

## Full plant catalogue
The private app optionally searches a separate Plant Catalogue spreadsheet tab, built from the official USDA PLANTS checklist and characteristic search data and source-attributed regional Extension planting windows. To rebuild the CSV:
```sh
python tools/build-catalogue.py --cache /tmp/plantd-source --output plantd-plant-catalogue.csv
```
The generator downloads public source inputs; the app itself never needs to contact the USDA. See data/regional-seasons.json for seasonal sources. The generated CSV currently has 49,086 total records (48,994 USDA accepted taxon records plus 92 garden profiles), 1,977 reproductive/flowering periods, 2,092 mature height ranges and 91 regional planting schedules. Absence of a value means unknown, not a biological absence. Some taxa are not ornamental or edible; checklist inclusion is not a local planting recommendation. USDA 'Bloom Period' includes reproductive-season records for plants such as conifers; planting timing varies by location, cultivar and weather. A garden-profile record may describe a horticultural group rather than one species. 

## Seasonal and scaled map
Use Flowering to choose a month and view expected, outside-season, or unknown plantings. Catalogue timing is approximate and depends on the source; manually select months for individual plantings when helpful. Map options > Calibrate scale stores a private adjustable real-world distance, adds a scale bar and estimates feature areas. The phone-first planting form keeps required fields readily available and optional details collapsed.

## 3D seasonal garden and app refresh
The 76 bundled common garden-type flowering profiles provide immediate approximate Midwest timing on existing and new common-named plantings, even without importing a catalogue. Exact linked catalogue timing or a manual month override can refine it. A clickable 12-month flowering calendar and Play year let you explore changes without modifying planting records.

Choose **3D garden** to see the existing geometry projected in three dimensions, with schematic buildings, raised beds, pots, plant forms, seasonal foliage and blooms. Drag to orbit; pinch to zoom/pan on a phone or shift-drag to pan on a laptop; use the camera controls and Reset to return to the initial view. Calibrate scale first for feet-based dimensions, and optionally enter plant height, spread and structure height for better proportions. Estimated heights, colors and seasonal appearances are illustrative, not measured or species-specific growth models. The lowest-detail view caps rendering at 1,200 planting records; the full garden remains stored. No external rendering library, paid service or network calls are required.

The header's build number opens a version check and fresh-copy link. The /dev URL uses the latest saved Apps Script source; /exec uses the last deployed version. Quit and reopen an iPhone Home Screen app if it retains an older page. Save and wait for Sheets first.
