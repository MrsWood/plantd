# Roadmap

## 1. Interactive layout
- [x] Fictional freeform sample layout, responsive page, panning and zoom.
- [x] Draw, rename, move, reshape and remove features; undo; optional property outline.
- [x] Browser-local saving, full garden export and restore.
- [x] Owner confirmed private Sheets layout saving.
- [ ] Browser interaction QA on a real iPhone and laptop.
- [x] Owner confirmed private traced layout imported (never public source).
- [x] Small default pots, adjustable container sizes and hide/show names (tested with DOM shim).

## 2. Planting workflow
- [x] Hand-built starter catalogue/search including expanded tree and shrub names, custom names, variety, date, quantity, color and notes.
- [x] Point planting with quantity-based groups, distinct category icons, optional flower color.
- [x] Container-relative positions, moves, duplicate, archive/restore, plant search and nearby marker grouping.
- [x] Full backup and CSV plant list export.
- [x] Build broad USDA catalogue and regional planting-season references; preserve starter suggestions and optional stable catalogue links.
- [ ] Owner imports Plant Catalogue CSV and verifies full-catalogue search on the live Apps Script host.
- [x] Expected flowering month preview: catalogue lookup, manual month overrides, distinct expected/outside/unknown states (mocked).
- [ ] Expand verified seasonal coverage and build planting-calendar recommendations.
- [ ] Optional freeform group extent; row planting deferred by owner. Quantity-based groups remain supported.
- [x] Automatic planting ages (calendar days, archived age frozen) and approximate growth-stage estimates with optional planting method.
- [x] Photo journal per saved planting; private Drive adapter and local IndexedDB adapter. Mock tests cover owner isolation, listing, upload, removal and size limits; live upload/phone QA pending.
- [ ] Verify typical entry takes 5–15 seconds.

## 3. Usability and persistence
- [x] Private Apps Script/Sheets adapter with revision protection, v1 migration, mocked persistence and frontend logic tests.
- [x] Owner confirmed private /dev app works on iPhone home screen and laptop.
- [x] Mobile bottom-sheet plant entry, recent choices, quantity stepper, tap/pan separation and pinch zoom (logic tests; live iPhone verification pending).
- [x] JSON-text client/server transport and non-sensitive load error diagnostics, validated with mocked Apps Script calls.
- [ ] End-to-end browser QA, backups/restore and save failure recovery on deployed app.
- [x] Owner confirmed local GitHub page works (GitHub remains source of truth; Apps Script is the private development/live host).
- [ ] Validate new Drive scope and photo upload on the actual private app.

The public demo is fictional and browser-local. The private layout is never committed.

## 4. Optional visualization
- [x] Saved adjustable feet-per-map-unit calibration, scale bar, estimated feature areas and pot diameters. Owner needs to enter private calibration once.
- [x] Add optional plant height/spread and structure height overrides for 3D.
- [x] Read-only rotatable 3D seasonal preview from existing geometry, schematic plant forms and approximate dimensions; verified with a synthetic scene and logic tests.
- [x] Built-in estimates for 76 common garden types, month calendar and year playback.
- [x] Build number and owner-only version check/fresh-copy link.
- [x] 25× focal zoom, pan/orbit, plant focus/search, expandable view, direct month selector, adjustable visual magnification and smart/all/off plant tags; inspected synthetic overview and close-up.
- [x] Stronger adaptive photo compression (300 KB max, 200 KB target) with legacy read compatibility and size feedback.
- [ ] Validate the 3D controls and visual proportions on the owner’s live iPhone/laptop.
