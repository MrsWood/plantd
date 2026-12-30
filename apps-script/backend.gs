// Private Apps Script garden backend. Deploy as "Me", access "Only myself".
const LAYOUT_SHEET = 'Garden Layout';

function setupPlantd() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Open the linked spreadsheet and run setup from its script editor.');
  PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', ss.getId());
}

function doGet() {
  assertOwner_();
  return HtmlService.createHtmlOutput(PLANTD_HTML).setTitle('Plantd | Private garden')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function assertOwner_() {
  const active = Session.getActiveUser().getEmail();
  const effective = Session.getEffectiveUser().getEmail();
  if (!active || !effective || active.toLowerCase() !== effective.toLowerCase()) {
    throw new Error('Access denied. Sign in with the Google account that deployed Plantd.');
  }
}

function withLock_(callback) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try { return callback(); } finally { lock.releaseLock(); }
}

function spreadsheet_() {
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (!id) throw new Error('Plantd is not set up. Run setupPlantd in the linked script editor.');
  return SpreadsheetApp.openById(id);
}

function readState_(sheet) {
  if (!sheet || sheet.getLastRow() === 0) return {revision:0, data:null};
  const [version, revision, count, plantCountRaw] = sheet.getRange(1,1,1,4).getValues()[0];
  const plantCount=version===1?0:plantCountRaw;
  if (![1,2].includes(version) || !Number.isSafeInteger(revision) || revision < 1 ||
      !Number.isInteger(count) || count < 0 || count > MAX_FEATURES ||
      !Number.isInteger(plantCount)||plantCount<0||plantCount>MAX_PLANTS) {
    throw new Error('Stored garden metadata is invalid. Do not overwrite it.');
  }
  const records=count+plantCount ? sheet.getRange(2,1,count+plantCount,1).getValues().map(row=>JSON.parse(row[0])) : [];
  return {revision, data:normalizeGarden({version:2,features:records.slice(0,count),plants:records.slice(count)})};
}

function readGarden() {
  assertOwner_();
  return withLock_(() => readState_(spreadsheet_().getSheetByName(LAYOUT_SHEET)));
}

function saveGarden(data, expectedRevision) {
  assertOwner_();
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0) throw new Error('Invalid revision.');
  const normalized = normalizeGarden(data);
  if(data.version!==2)throw Error('Please reload Plantd to update the editor.');
  return withLock_(() => {
    const ss = spreadsheet_();
    let sheet = ss.getSheetByName(LAYOUT_SHEET);
    const old = readState_(sheet);
    if (old.revision !== expectedRevision) return {ok:false, conflict:true, revision:old.revision};
    if (!sheet) sheet = ss.insertSheet(LAYOUT_SHEET);
    const revision = old.revision + 1;
    const rows = [[2,revision,normalized.features.length,normalized.plants.length], ...[...normalized.features,...normalized.plants].map(record => [JSON.stringify(record),'','',''])];
    // Clear superseded rows in the same range write, preserving consistency.
    const oldCount = old.data ? old.data.features.length+old.data.plants.length : 0;
    while (rows.length < oldCount + 1) rows.push(['','','','']);
    if (sheet.getMaxRows() < rows.length) sheet.insertRowsAfter(sheet.getMaxRows(),rows.length-sheet.getMaxRows());
    sheet.getRange(1,1,rows.length,4).setValues(rows);
    SpreadsheetApp.flush();
    return {ok:true,revision};
  });
}

// The web UI uses JSON text for its transport, preserving nested arrays and
// nulls exactly. Keep the existing functions for older deployed clients.
function readGardenJson() {
  return JSON.stringify(readGarden());
}
function saveGardenJson(json, expectedRevision) {
  assertOwner_();
  if (typeof json !== 'string' || json.length > 2000000) throw new Error('Invalid garden request.');
  return JSON.stringify(saveGarden(JSON.parse(json), expectedRevision));
}
