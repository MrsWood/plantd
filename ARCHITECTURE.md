# Architecture

## Initial prototype

The browser loads index.html, styles.css and garden.js. There is no build process, dependency installation, third-party script or network API. The SVG map uses a continuous 900 × 660 coordinate space; no grid or map imagery is required. Geometry is represented by polygons and circles. Boundary handles modify polygon vertices. Zoom and pan change the SVG viewBox without changing feature positions.

The fictional sample is stored in source. Changes persist under a versioned localStorage key and can be exported/restored as JSON. These records are device-local, not synchronized. The local save functions are a provisional persistence implementation; extract a dedicated adapter when integrating shared records.

## Planned live application

Use the same front-end with an Apps Script web app authorized only for intended users. Store private layout, plantings, catalogue additions and history in Google Sheets/Drive. Implement server-side authorization, validation and conflict detection; acknowledge saved data only after successful persistence. Avoid billing-enabled APIs.

GitHub Pages may host the fictional demo. A private Apps Script deployment will be evaluated for mobile performance and access control. Use GitHub for versioning and reproducible deployments, not private garden data.

## Private layout adapter (initial implementation)

The same HTML/CSS/JS detects the Apps Script bridge and uses owner-scoped readGarden/saveGarden functions instead of localStorage. The public demo still uses localStorage. The single generated apps-script/Code.gs embeds the HTML to simplify deployment. A script property supplies the spreadsheet ID; it never appears in source. A script lock serializes layout reads and writes, and a monotonically increasing revision prevents stale devices from replacing newer records. On save errors or conflicts the interface retains unsaved local state and offers export/reload/retry. The layout tab stores metadata and one JSON object per feature. No private values are committed.

The deployed web app must be configured for the owner only, and server functions reject unidentified/mismatched Google accounts. Cross-device refresh is explicit, not live push. Backend logic has mock tests; real deployment and phone testing remain outstanding.
