# Install the private Plantd layout editor
The Google spreadsheet and bound Apps Script project must already exist. The one-time setup function stores the private spreadsheet ID in Script Properties.

1. In the repository, open **apps-script/Code.gs** and copy its complete contents. It is generated from the normal frontend and backend source; do not paste backend.gs separately.
2. In your spreadsheet-bound Apps Script editor, replace the temporary connection-test Code.gs with this file and save.
3. If the spreadsheet ID has already been set, there is no need to run setupPlantd again. Otherwise run setupPlantd from the bound editor.
4. Under Deploy > Manage deployments, edit the existing web app deployment, choose New version, keep Execute as Me and Who has access Only myself, and deploy. Review any new authorization prompt; the app needs spreadsheet read/write and the signed-in account email for the owner check.
5. Open the existing /exec URL. It should show a fictional sample until the first successful save. Add a pot or edit a feature and wait until the header says Saved to Google Sheets. A Garden Layout tab is created on first save.
6. Open the same URL as the deploying Google account in the iPhone browser. Use Reload saved layout to retrieve changes made on another device. Export a backup before reloading after a conflict.

The spreadsheet retains the layout state (metadata and one JSON row per feature). The editor refuses access when the active account is unavailable or not the deploying account. If Google does not expose the identity in the private deployment, don't change the deployment to public; report the exact error so the authentication design can be verified.

The public Pages demo uses browser-only storage. Never upload a private garden layout or share the private deployment link in public source. This milestone covers layout, not plant records.

## Build and checks
Run `node tools/build-apps-script.mjs` to regenerate Code.gs after updating frontend/backend source. Run `node tests/backend.test.cjs`, `node --check garden.js`, and `node --check < apps-script/Code.gs`.

The mocked storage tests cover read/write, validation, rejected access and stale revisions. The Google runtime, actual browser interaction and iPhone experience need testing on the deployment.
