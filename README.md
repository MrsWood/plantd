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

## Growth tracking and plant photo journal
Every planting with a saved date shows its age in calendar days (including across daylight-saving changes). Archived records freeze their age at the archive date, unknown dates remain unknown, and future dates are marked planned. A date-of-planting is not necessarily the biological age of an already-grown plant. The optional **Planted as** field distinguishes direct-sown seed, transplant, bulb/tuber/clove and established plant. Common crop maturity windows come from Upper Midwest Extension references; intervening stages are heuristic, with generic establishment/seasonal labels for other plants. They are estimates rather than observed development or a harvest guarantee. Age and estimated stage are also included in plant CSV exports.

Open a saved planting’s **Plant photos** section to add images, view the dated gallery or remove a photo. The browser converts supported photos to JPEG (maximum 1,280-pixel longest edge, 300 KB for new uploads (target 200 KB), 30 photos per planting; earlier 800 KB photos remain readable). The private Apps Script app saves the JPEG files in a private-by-default **Plantd Photos** folder in the owner’s Drive; the folder and subfolders are created only on first upload. The local/GitHub Pages app uses IndexedDB in that browser and has no Drive connection. Photos stay linked to the stable planting ID, including when a pot or plant moves or is archived. Duplicating a planting creates a new record with no photos. Photos are not embedded in JSON or CSV exports; for a complete backup, copy/download the Drive folder separately. Resetting/restoring the garden does not delete photos. Restoring matching planting IDs in the same storage context reconnects them. Clearing local site data deletes browser-local photos. See Apps Script installation instructions for the additional Google Drive authorization.

## 3D detail and photo storage update
Zoom up to 25×, anchored on the pointer or pinch midpoint. Drag to rotate, select **Pan** for one-finger or mouse pan, or pinch/pan with two fingers. **Find plant** centers and magnifies a selected planting; tap a tag to open its plant record. Smart labels declutter overlapping names; All forces labels for every onscreen planting record, even if some overlap; Off hides labels. Every visible plant still has a marker. The default 2× clearer mode enlarges small plant models, while woody plants receive a gentler boost. Set **Plant size > True scale** to preserve calibrated plant proportions, or 3× clearer for more visibility. These are display-only choices remembered per browser, not changes to saved dimensions. Expand the scene for more room on a phone; choose months directly in the 3D toolbar. Fit resets the camera. Offscreen shapes are skipped during drawing.

New photo uploads are resized to at most 1,280 pixels, with adaptive JPEG compression targeting 200 KB, hard-capped at 300 KB. The gallery shows each file’s storage size, its total and the actual reduction on upload when applicable. Existing photos up to the previous 800 KB limit are not rewritten or deleted. Content quality and reduction depend on the source image; the app avoids retaining the full original or EXIF when it re-encodes. Back up original photographs separately if desired.
