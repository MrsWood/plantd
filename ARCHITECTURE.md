# Architecture

Plantd uses dependency-free HTML/CSS/JavaScript and an SVG garden map with a continuous 900 × 660 coordinate space. Google Apps Script serves the private version; GitHub Pages can serve the same frontend as a fictional local-only demo.

## Garden data

The shared model.js validator normalizes schema version 1 (layout only) to version 2 (layout and plantings). Version 2 contains features and plants arrays. Geometry is polygons (including optional property boundary) or circles (pots). Plantings contain a type/category, name, optional variety/color/notes, quantity, optional planted date and archive date. A planting has a free absolute map position, or coordinates relative to the center of a planting bed, raised bed or pot. Moving a feature moves its anchored plantings; changing outline vertices compensates offsets to preserve map positions. Removing a feature detaches its plantings without moving them. Pots default to a small radius (3 map units); selected pots can be resized using a slider or size presets. Resizing scales their anchored offsets proportionally. Near taps make small pots selectable on a phone without enlarging their displayed geometry. A browser-local hide/show names preference is independent of stored garden data; the selected feature name remains visible.

Plantings render as category icons, count badges and proximity clusters; clicking a cluster displays its records. Groups are one position and quantity, not a row or area shape yet. The starter catalogue was hand-built, is bundled, with common names, selected scientific names/aliases, and suggestions from previous plantings; no web API or sourced seasonal database is integrated yet.

## Private storage

The browser detects google.script.run and calls owner-scoped readGardenJson/saveGardenJson, exchanging JSON text to preserve nested arrays and null values; existing readGarden/saveGarden methods remain available to earlier deployments. Invalid responses keep editing disabled and show a non-sensitive diagnostic; the demo uses localStorage. Code.gs includes model.js, backend.gs and the embedded complete HTML. It retains the existing spreadsheet ID property. The Garden Layout sheet retains the existing v1 layout data on load; v2 metadata is [version, revision, featureCount, plantCount] followed by feature JSON rows then planting JSON rows. A single range write and script lock keep both arrays subject to one revision; the older layout-only editor rejects v2 data and the new backend rejects v1 saves. Old v1 backup files migrate on restore. Do not edit raw sheet rows; export a JSON backup or plant CSV from the interface.

Only the deploying Google account may access private operations. No secrets or real garden data belong in GitHub. Explicit reload retrieves another device's changes, and the client reports save errors/conflicts and retains pending data for export or retry; no live push or offline sync.

## Verification

Node tests exercise the shared validation, mock spreadsheet storage/authorization/revision handling including v1 migration, and a DOM-shim frontend flow. They do not substitute for live browser/iPhone QA. A local Chromium launcher was present but its executable was missing; actual viewport/gesture QA needs the deployed site.
