# Install or update the private Plantd app

1. Export a garden backup in the existing app (if you have saved layout data).
2. Open **apps-script/Code.gs** in this repository and copy its complete contents. Replace the contents of Code.gs in the spreadsheet-bound Apps Script editor and save. Do not paste model.js or backend.gs separately.
3. If the spreadsheet ID has already been set, there is no need to run setupPlantd again. Otherwise run setupPlantd from the bound editor.
4. Under Deploy > Manage deployments, edit the existing web app deployment, choose New version, keep Execute as Me and Who has access Only myself, and deploy. Review any new authorization prompts.
5. Open the existing /exec URL and refresh any tabs on both devices. Your old saved layout is preserved and migrated when the next save succeeds. Press + Plant, tap the map, type/select a plant, set quantity if needed, and Save planting. Wait for Saved to Google Sheets. Plant records and features are stored in the existing Garden Layout sheet.
6. Open the same URL on iPhone while signed in to the deploying account. Use Reload saved garden to retrieve changes made on another device. Export a backup before reloading after a conflict.

To import an actual property layout, use Restore backup only in your private app. This replaces the whole garden, including plantings; export first. Do not import real garden files into the public demo. Never share the private Apps Script URL or commit private garden data to GitHub.

The editor rejects access when the active account is unavailable or not the deploying account. Do not make the app public.

## Build and checks
Run `node tools/build-apps-script.mjs` to regenerate Code.gs after changing source. Run `node tests/backend.test.cjs`, `node tests/frontend.test.cjs`, `node --check garden.js` and `node --check < apps-script/Code.gs`.

Mocked storage and DOM-shim tests are not live deployment or device tests.
