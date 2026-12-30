# Roadmap

## 1. Interactive layout — initial prototype
- [x] Fictional freeform sample layout and responsive page.
- [x] Implement panning and button/mouse-wheel zoom.
- [x] Implement adding/editing/moving/removing features and undo.
- [x] Implement browser-local saving and layout JSON export/restore.
- [ ] Browser interaction QA, including a real iPhone and touch gestures.
- [ ] Import the user's real starting layout into private storage (never public source).

## 2. Planting workflow
- [ ] Plant catalogue/search and custom entries.
- [ ] Point/row/area planting and appropriate vector icons.
- [ ] Container-relative plant positions, plant moves and archiving.
- [ ] Search, density-aware markers and history.

## 3. Usability and persistence
- [ ] Test 5–15-second plant entry; refine controls.
- [x] Initial private Apps Script/Sheets layout adapter with revision conflict protection and mock tests.
- [ ] Deploy and verify cross-device layout saves; plant record synchronization remains pending.
- [ ] Validate permissions, backups and restore.
- [ ] GitHub Pages demo, private live deployment.

The prototype currently implements layout only; it is not a complete garden tracker. Browser QA and real Google deployment verification remain outstanding. The public demo must never contain a real garden layout.
