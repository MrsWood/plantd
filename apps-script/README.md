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

## Install the optional full catalogue
Download the generated plantd-plant-catalogue.csv (or rebuild it as described in the main README). Open the existing private Google spreadsheet. Choose File > Import > Upload, select the CSV, choose **Insert new sheet(s)** (never replace the spreadsheet or existing sheet), choose comma as separator and disable conversion of text to numbers, dates and formulas. Rename the imported tab exactly **Plant Catalogue**. Leave its header row intact. No setup function or additional services are required. 
In the private app type a plant name, use the immediate local suggestion or press **Search full catalogue**. Select a match to see available reproductive/flowering timing, mature height and regional planting instructions. Saving stores the reference ID and scientific name along with the planting, while the source catalogue remains separate. Existing plants do not gain automatic links. A custom name still works without the full database. Try a known name such as tomato, daffodil, coast redwood or magnolia. Test using the /dev URL before updating the production deployment; close old editor tabs before saving from the updated version because older clients may discard new optional reference fields.

## Seasonal view, calibration, and mobile entry
Once the new Code.gs is saved, refresh the private /dev app. No setup rerun or catalogue reimport is needed if the existing Plant Catalogue tab is installed. From Flowering, choose a month. Pink-outlined markers are expected to flower or reproduce, dim markers are outside the known season, dashed gray markers have unknown data. Optional month overrides are available in each planting's Expected flowering months section and take precedence. Existing unlinked plants are resolved only by a unique exact name or unique regional profile.
Open Map options > Calibrate scale. Enter the number of map units corresponding to 20 feet, or choose Measure two points and enter a known distance in feet, tap the endpoints and save scale. It is saved with the garden and included in backups. Set this from your own private measurements; do not commit them publicly. The scale bar, feature area and pot diameter are approximate and respond to zoom. 
On iPhone, use + Plant, tap the map, select a recent/typed plant, adjust quantity, and Save planting. Extra fields are collapsed; the form is a bottom sheet. Close old editor tabs before saving with the new version, because older versions do not preserve manual flowering months and older layouts may not preserve calibration when restored. 

## 3D seasonal update and mobile refresh
Save the full new Code.gs, close any old open instances, then reopen /dev. Running setup again or redeploying /dev is unnecessary. The new header should show **Build 2026.12.30-3D.1**. Tap it or Map options > App version / refresh to check the server and open a fresh copy. If the iPhone Home Screen app is still old, wait for saves, quit it in the app switcher, reopen it, or open the original /dev URL in Safari with a new query string (such as ?v=2). Recreate the shortcut only if necessary. The production /exec URL still requires a new deployment version.

Existing common plant names now infer a typical flowering window automatically; manual overrides still win. No new catalogue import is needed. Tap 3D garden, choose a month or Play year, drag to orbit, pinch to zoom/pan, or use the camera buttons. Optionally edit plant height/spread in More details and feature height in Edit layout. These estimates are for illustration, not actual forecasts or measured 3D surveys. Use your stored scale calibration for approximate real-world proportions. All private data stays in the existing sheet.

## Growth and photo update (2027.01.01-GROWTH.1)
1. Wait for existing saves, export a garden backup and close older Plantd tabs/shortcuts.
2. Replace **Code.gs** with the full new generated bundle and save.
3. **New one-time permission:** select `authorizePlantdPhotos` in the Apps Script editor's function dropdown, click Run, and review the Google authorization prompt. This function checks the Drive permission but does not modify garden data or make a folder public. DriveApp requires the broader Google Drive scope; only grant it to your own trusted script. Do not run setupPlantd again.
4. Reopen the original private /dev link after authorization. If an iPhone shortcut still shows an older build, fully close and reopen it or refresh via Safari. For /exec, edit its existing deployment and deploy a new version. Keep access Only myself.
5. Tap any saved planting: the age and estimated stage are displayed automatically. Change Planted as under Details if a seed/transplant estimate is inappropriate. Open Plant photos, choose Add photo, and wait for the gallery to update. If a HEIC image is not decodable in your browser, choose a JPEG/PNG instead.
6. Verify your first photo appears in the same planting on your second device, signed into the same Google account. In Drive, the first upload creates Plantd Photos, with a planting-ID subfolder. Do not share that folder.

Maximum 30 photos per planting. In the latest detail update, new JPEG uploads are at most 300 KB and 1,280 pixels on the longest edge; earlier photos up to 800 KB remain accessible. Photos use the account's available Drive storage. Garden JSON and CSV exports intentionally exclude images: back up the Drive folder separately. Garden reset/restore/archive does not delete existing photos; restoring the same IDs in the same app reconnects them. Remove photo trashes it in Drive.


## 3D detail and storage update (2027.01.01-DETAIL.1)
Replace and save the generated Code.gs in the existing editor and reopen /dev (update deployment version for /exec). No setup rerun, new spreadsheet or additional permission is needed if Drive photos were already authorized. 3D garden now includes 25× zoom, Pan, Fit, expand, plant focus dropdown, Smart/All/Off labels, and a true-scale or exaggerated plant-size option. Select a label to inspect its planting. Labels and visual enlargement do not modify data or scale. New uploads automatically compress to at most 300 KB (target 200 KB); previous images are kept intact and remain viewable. The photo gallery reports stored bytes and savings on new uploads.
