// Private Apps Script layout backend. Deploy as "Me", access "Only myself".
const LAYOUT_SHEET = 'Garden Layout';
const MAX_FEATURES = 2000;
const FEATURE_TYPES = ['bed','raised','pot','deck','house','path'];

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

function normalize_(data) {
  if (!data || data.version !== 1 || !Array.isArray(data.features) || data.features.length > MAX_FEATURES) {
    throw new Error('Invalid layout format.');
  }
  const ids = new Set();
  const number = n => Number.isFinite(n) && Math.abs(n) <= 100000;
  const features = data.features.map(f => {
    if (!f || typeof f.id !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(f.id) || ids.has(f.id) ||
        !FEATURE_TYPES.includes(f.type) || typeof f.name !== 'string' || !f.name.trim() || f.name.length > 80) {
      throw new Error('Invalid garden feature.');
    }
    ids.add(f.id);
    const out = {id:f.id, type:f.type, name:f.name.trim()};
    if (f.type === 'pot') {
      if (!number(f.x) || !number(f.y) || !number(f.r) || f.r < 1 || f.r > 20000) throw new Error('Invalid pot.');
      Object.assign(out, {x:f.x, y:f.y, r:f.r});
    } else {
      if (!Array.isArray(f.points) || f.points.length < 3 || f.points.length > 500 ||
          !f.points.every(p => Array.isArray(p) && p.length === 2 && p.every(number))) {
        throw new Error('Invalid outline.');
      }
      out.points = f.points.map(p => [p[0],p[1]]);
    }
    return out;
  });
  const out = {version:1, features};
  if (JSON.stringify(out).length > 1500000) throw new Error('Layout exceeds size limit.');
  return out;
}

function readState_(sheet) {
  if (!sheet || sheet.getLastRow() === 0) return {revision:0, data:null};
  const [version, revision, count] = sheet.getRange(1,1,1,3).getValues()[0];
  if (version !== 1 || !Number.isSafeInteger(revision) || revision < 1 ||
      !Number.isInteger(count) || count < 0 || count > MAX_FEATURES) {
    throw new Error('Stored garden metadata is invalid. Do not overwrite it.');
  }
  const features = count ? sheet.getRange(2,1,count,1).getValues().map(row => JSON.parse(row[0])) : [];
  return {revision, data:normalize_({version:1,features})};
}

function readGarden() {
  assertOwner_();
  return withLock_(() => readState_(spreadsheet_().getSheetByName(LAYOUT_SHEET)));
}

function saveGarden(data, expectedRevision) {
  assertOwner_();
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0) throw new Error('Invalid revision.');
  const normalized = normalize_(data);
  return withLock_(() => {
    const ss = spreadsheet_();
    let sheet = ss.getSheetByName(LAYOUT_SHEET);
    const old = readState_(sheet);
    if (old.revision !== expectedRevision) return {ok:false, conflict:true, revision:old.revision};
    if (!sheet) sheet = ss.insertSheet(LAYOUT_SHEET);
    const revision = old.revision + 1;
    const rows = [[1,revision,normalized.features.length], ...normalized.features.map(f => [JSON.stringify(f),'',''])];
    // Clear superseded rows in the same range write, preserving consistency.
    const oldCount = old.data ? old.data.features.length : 0;
    while (rows.length < oldCount + 1) rows.push(['','','']);
    if (sheet.getMaxRows() < rows.length) sheet.insertRowsAfter(sheet.getMaxRows(),rows.length-sheet.getMaxRows());
    sheet.getRange(1,1,rows.length,3).setValues(rows);
    SpreadsheetApp.flush();
    return {ok:true,revision};
  });
}
