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
  const [version, revision, count, plantCountRaw,scaleFtPerUnit] = sheet.getRange(1,1,1,5).getValues()[0];
  const plantCount=version===1?0:plantCountRaw;
  if (![1,2].includes(version) || !Number.isSafeInteger(revision) || revision < 1 ||
      !Number.isInteger(count) || count < 0 || count > MAX_FEATURES ||
      !Number.isInteger(plantCount)||plantCount<0||plantCount>MAX_PLANTS) {
    throw new Error('Stored garden metadata is invalid. Do not overwrite it.');
  }
  const records=count+plantCount ? sheet.getRange(2,1,count+plantCount,1).getValues().map(row=>JSON.parse(row[0])) : [];
  return {revision, data:normalizeGarden({version:2,features:records.slice(0,count),plants:records.slice(count),...(version===2&&scaleFtPerUnit!==''&&scaleFtPerUnit!==null?{scaleFtPerUnit}:{})})};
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
    const rows = [[2,revision,normalized.features.length,normalized.plants.length,normalized.scaleFtPerUnit??''], ...[...normalized.features,...normalized.plants].map(record => [JSON.stringify(record),'','','',''])];
    // Clear superseded rows in the same range write, preserving consistency.
    const oldCount = old.data ? old.data.features.length+old.data.plants.length : 0;
    while (rows.length < oldCount + 1) rows.push(['','','','','']);
    if (sheet.getMaxRows() < rows.length) sheet.insertRowsAfter(sheet.getMaxRows(),rows.length-sheet.getMaxRows());
    sheet.getRange(1,1,rows.length,5).setValues(rows);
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

// Static botanical reference tab; no external runtime requests and no garden writes.
const CATALOGUE_HEADER=['catalogue_id','common_name','scientific_name','aliases','family','category','growth_habit','flowering_period','flowering_source','mature_height_ft','planting_windows','planting_region','planting_source','record_source'];
function searchCatalogueJson(query) {
  assertOwner_();
  if(typeof query!=='string'||query.trim().length<2||query.length>80)return JSON.stringify({ok:false,code:'invalid_query'});
  const sheet=spreadsheet_().getSheetByName('Plant Catalogue');
  if(!sheet)return JSON.stringify({ok:false,code:'not_installed'});
  const n=sheet.getLastRow()-1;
  if(n<1||n>100000)return JSON.stringify({ok:false,code:'invalid_catalogue'});
  const header=sheet.getRange(1,1,1,CATALOGUE_HEADER.length).getDisplayValues()[0];
  if(header.some((v,i)=>v.replace(/^\uFEFF/,'')!==CATALOGUE_HEADER[i]))return JSON.stringify({ok:false,code:'invalid_catalogue'});
  const q=query.trim().toLowerCase(),short=q.replace(/\s+(trees?|plants?)$/,'').trim();
  const rows=sheet.getRange(2,1,n,4).getDisplayValues();
  function rank(row,term){
    if(!term)return 0;
    const [,common,scientific,aliases]=row.map(v=>v.toLowerCase());
    if(common===term)return 100;
    if(scientific===term)return 95;
    if(common.startsWith(term))return 85;
    if(scientific.startsWith(term))return 80;
    if(common.includes(term))return 65;
    if(scientific.includes(term))return 60;
    if(aliases.includes(term))return 40;
    return 0;
  }
  let matches=[];
  rows.forEach((row,i)=>{
    if(!/^(usda|garden):[A-Za-z0-9_-]+$/.test(row[0]))return;
    const score=rank(row,q)||((short!==q&&short.length>=2)?Math.max(0,rank(row,short)-20):0);
    if(score)matches.push({row:i+2,score:score+(row[0].startsWith('garden:')?4:0)});
  });
  matches.sort((a,b)=>b.score-a.score||a.row-b.row);
  const results=matches.slice(0,10).map(m=>{
    const r=sheet.getRange(m.row,1,1,CATALOGUE_HEADER.length).getDisplayValues()[0];
    let plantingWindows=[];try{const windows=JSON.parse(r[10]);if(Array.isArray(windows))plantingWindows=windows;}catch{}
    return {catalogueId:r[0],name:r[1]||r[2],scientificName:r[2],category:PLANT_CATEGORIES.includes(r[5])?r[5]:'other',bloom:r[7],bloomSource:r[8],height:r[9],plantingWindows,region:r[11],plantingSource:r[12],source:r[13]};
  });
  return JSON.stringify({ok:true,count:matches.length,results});
}

// Resolve seasonal references in one read-only batch, never guess from partial names.
// A named regional garden profile is preferred for an unlinked, exact common-name
// match. Otherwise ambiguous taxonomic matches remain unknown.
function lookupFloweringJson(json) {
  assertOwner_();
  if(typeof json!=='string'||json.length>1500000)throw Error('Invalid flowering request.');
  const plants=JSON.parse(json);
  if(!Array.isArray(plants)||plants.length>MAX_PLANTS||plants.some(p=>!p||typeof p.id!=='string'||p.id.length>100||typeof p.name!=='string'||p.name.length>80||(p.catalogueId!==undefined&&(typeof p.catalogueId!=='string'||p.catalogueId.length>100))))throw Error('Invalid flowering request.');
  const sheet=spreadsheet_().getSheetByName('Plant Catalogue');
  if(!sheet)return JSON.stringify({ok:false,code:'not_installed'});
  const n=sheet.getLastRow()-1;
  if(n<1||n>100000)return JSON.stringify({ok:false,code:'invalid_catalogue'});
  const header=sheet.getRange(1,1,1,CATALOGUE_HEADER.length).getDisplayValues()[0];
  if(header.some((v,i)=>v.replace(/^\uFEFF/,'')!==CATALOGUE_HEADER[i]))return JSON.stringify({ok:false,code:'invalid_catalogue'});
  const names=sheet.getRange(2,1,n,3).getDisplayValues(),timings=sheet.getRange(2,8,n,2).getDisplayValues();
  const byId=new Map(),byName=new Map();
  const add=(name,row)=>{const key=name.trim().toLowerCase();if(!key)return;if(!byName.has(key))byName.set(key,[]);byName.get(key).push(row);};
  names.forEach((r,i)=>{
    if(!/^(usda|garden):[A-Za-z0-9_-]+$/.test(r[0]))return;
    const row={catalogueId:r[0],period:timings[i][0],source:timings[i][1]};
    byId.set(r[0],row);add(r[1],row);if(r[2]!==r[1])add(r[2],row);
  });
  return JSON.stringify({ok:true,results:plants.map(p=>{
    let row=p.catalogueId?byId.get(p.catalogueId):null;
    if(!p.catalogueId){
      const candidates=[...new Set(byName.get(p.name.trim().toLowerCase())||[])], regional=candidates.filter(r=>r.catalogueId.startsWith('garden:'));
      row=regional.length===1?regional[0]:candidates.length===1?candidates[0]:null;
    }
    return {id:p.id,period:row?.period||'',source:row?.source||'',months:floweringMonths(row?.period||''),catalogueId:row?.catalogueId||''};
  })});
}

// Owner-only metadata: the actual current deployment URL is generated by
// Apps Script, never stored in public source or sent to a third party.
function getAppInfoJson(){
  assertOwner_();
  return JSON.stringify({build:PLANTD_BUILD,url:ScriptApp.getService().getUrl()||''});
}
