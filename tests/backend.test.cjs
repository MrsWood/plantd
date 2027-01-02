const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const sheets=new Map();
class Sheet {
  constructor(){this.rows=[];this.capacity=1000;}
  getLastRow(){return this.rows.findLastIndex(row=>row.some(v=>v!==''&&v!==undefined))+1;}
  getMaxRows(){return this.capacity;}
  insertRowsAfter(row,count){assert.equal(row,this.capacity);this.capacity+=count;}
  getRange(row,col,height,width){return {
    getValues:()=>Array.from({length:height},(_,r)=>Array.from({length:width},(_,c)=>this.rows[row-1+r]?.[col-1+c]??'')),
    getDisplayValues:()=>Array.from({length:height},(_,r)=>Array.from({length:width},(_,c)=>String(this.rows[row-1+r]?.[col-1+c]??''))),
    setValues:values=>{assert.equal(values.length,height);for(let r=0;r<height;r++){this.rows[row-1+r]??=[];for(let c=0;c<width;c++)this.rows[row-1+r][col-1+c]=values[r][c];}}
  };}
}
const ss={getId:()=> 'local-test-only',getSheetByName:n=>sheets.get(n),insertSheet:n=>{const sheet=new Sheet();sheets.set(n,sheet);return sheet;}};
let active='owner@example.invalid',locked=false;const props=new Map();
const ctx=vm.createContext({console,ScriptApp:{getService:()=>({getUrl:()=> 'https://script.google.com/macros/s/test-only/dev'})},SpreadsheetApp:{getActiveSpreadsheet:()=>ss,openById:id=>{assert.equal(id,'local-test-only');return ss;},flush:()=>{}},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.get(k),setProperty:(k,v)=>props.set(k,v)})},Session:{getActiveUser:()=>({getEmail:()=>active}),getEffectiveUser:()=>({getEmail:()=> 'owner@example.invalid'})},LockService:{getScriptLock:()=>({waitLock:()=>{assert(!locked);locked=true;},releaseLock:()=>{assert(locked);locked=false;}})}});
vm.runInContext(fs.readFileSync('model.js','utf8')+'\n'+fs.readFileSync('apps-script/backend.gs','utf8'),ctx);
const run=s=>JSON.parse(JSON.stringify(vm.runInContext(s,ctx)));
const assertThrows=s=>assert.throws(()=>vm.runInContext(s,ctx));
vm.runInContext('setupPlantd()',ctx);
assert.deepEqual(run('readGarden()'),{revision:0,data:null});
const layout={version:2,features:[{id:'b1',type:'bed',name:'Test bed',points:[[1,2],[3,4],[5,6]]},{id:'p1',type:'pot',name:'Test pot',x:1,y:2,r:10}],plants:[]};
const sheet=ss.insertSheet('Garden Layout');
// Simulate the actual v1 layout sheet, including a pot.
sheet.rows=[[1,7,2],...layout.features.map(f=>[JSON.stringify(f),'',''])];
assert.deepEqual(run('readGarden()'),{revision:7,data:layout});
assert.deepEqual(run('JSON.parse(readGardenJson())'),{revision:7,data:layout});
ctx.input={...layout,plants:[{id:'plant1',name:'Garlic',category:'garlic',variety:'Test',notes:'',color:'',quantity:6,planted:'2026-12-30',archived:'',featureId:'p1',x:0,y:0}]};
assert.deepEqual(run('JSON.parse(saveGardenJson(JSON.stringify(input),7))'),{ok:true,revision:8});
assert.deepEqual(run('JSON.parse(readGardenJson())'),{revision:8,data:ctx.input});
assert.deepEqual(run('readGarden()'),{revision:8,data:ctx.input});
assert.deepEqual(run('saveGarden(input,7)'),{ok:false,conflict:true,revision:8});
assertThrows('saveGarden({version:1,features:input.features},8)');
assertThrows('saveGarden({...input,plants:[{...input.plants[0],quantity:0}]},8)');
assertThrows('saveGarden({...input,plants:[{...input.plants[0],featureId:"unknown"}]},8)');
assertThrows('saveGarden({...input,plants:[{...input.plants[0],planted:"2026-02-31"}]},8)');
assertThrows('saveGarden({...input,plants:[input.plants[0],input.plants[0]]},8)');
assertThrows('saveGarden({...input,features:[input.features[0],input.features[0]]},8)');
active='other@example.invalid';
assertThrows('readGarden()');assertThrows('readGardenJson()');assertThrows('saveGarden(input,8)');assertThrows('saveGardenJson(JSON.stringify(input),8)');
active='';assertThrows('readGarden()');
active='owner@example.invalid';
ctx.input.plants[0].archived='2026-12-30';
assert.deepEqual(run('saveGarden(input,8)'),{ok:true,revision:9});
assert.deepEqual(run('readGarden()'),{revision:9,data:ctx.input});
assert.deepEqual(run('saveGarden({version:2,features:[],plants:[]},9)'),{ok:true,revision:10});
assert.deepEqual(run('readGarden()'),{revision:10,data:{version:2,features:[],plants:[]}});
assert.equal(sheet.getLastRow(),1);
assert.deepEqual(run('JSON.parse(readGardenJson())'),{revision:10,data:{version:2,features:[],plants:[]}});
assertThrows('saveGardenJson("not json",10)');
assert(!locked);
assert.deepEqual(run('JSON.parse(searchCatalogueJson("tomato"))'),{ok:false,code:'not_installed'});
const cat=ss.insertSheet('Plant Catalogue');cat.rows=[['wrong']];
assert.equal(run('JSON.parse(searchCatalogueJson("tomato"))').code,'invalid_catalogue');
cat.rows=[run('CATALOGUE_HEADER'),
  ['usda:SOLY2','garden tomato','Solanum lycopersicum L.','tomato | Lycopersicon esculentum','Solanaceae','other','','','','','','','','USDA'],
  ['garden:tomato','Tomato','Solanum lycopersicum L.','','Solanaceae','tomato','','','','','[{"action":"Transplant","timing":"Late May"}]','Southeastern Wisconsin','Extension','Extension'],
  ['usda:SESE3','redwood','Sequoia sempervirens','coast redwood','Cupressaceae','tree','Tree','Winter','USDA','200 - 250','','','','USDA']];
let result=run('JSON.parse(searchCatalogueJson("tomato"))');
assert.equal(result.count,2);assert.equal(result.results[0].catalogueId,'garden:tomato');assert.equal(result.results[0].plantingWindows[0].timing,'Late May');
assert.equal(run('JSON.parse(searchCatalogueJson("Lycopersicon"))').results[0].catalogueId,'usda:SOLY2');
assert.equal(run('JSON.parse(searchCatalogueJson("redwood trees"))').results[0].height,'200 - 250');
assert.equal(run('JSON.parse(searchCatalogueJson("Sequoia sempervirens"))').count,1);
assert.equal(run('JSON.parse(searchCatalogueJson("x"))').code,'invalid_query');
active='other@example.invalid';assertThrows('searchCatalogueJson("redwood")');active='owner@example.invalid';
ctx.input.plants[0].catalogueId='garden:garlic';ctx.input.plants[0].scientificName='Allium sativum L.';
assert.deepEqual(run('saveGarden(input,10)'),{ok:true,revision:11});
assert.equal(run('readGarden()').data.plants[0].catalogueId,'garden:garlic');
assertThrows('saveGarden({...input,plants:[{...input.plants[0],catalogueId:"bad"}]},11)');
console.log('PASS: catalogue tab availability, header, search ranking, aliases, tree lookup, owner guard, and linked planting round trip.');
console.log('PASS: JSON transport, v1 migration, plant round trip, archive, stale revision, old client rejection, access, validation, deletion, lock release.');

// Optional calibration and manual month overrides survive the existing v2 sheet format.
ctx.input.scaleFtPerUnit=.2;ctx.input.plants[0].bloomMonths=[8,6,8];
assert.deepEqual(run('saveGarden(input,11)'),{ok:true,revision:12});
assert.equal(run('readGarden()').data.scaleFtPerUnit,.2);
assert.deepEqual(run('readGarden()').data.plants[0].bloomMonths,[6,8]);
assert.equal(sheet.rows[0][4],.2);
assertThrows('saveGarden({...input,scaleFtPerUnit:0},12)');
assertThrows('saveGarden({...input,plants:[{...input.plants[0],bloomMonths:[13]}]},12)');
assert.deepEqual(run('floweringMonths("Early Spring; Late Summer; Winter")'),[1,2,3,8,12]);
assert.deepEqual(run('floweringMonths("Summer (peak July to early August in Minnesota)")'),[6,7,8]);
assert.deepEqual(run('floweringMonths("Indeterminate")'),[]);
assert.deepEqual(run('floweringMonths("Spring; unknown")'),[]);
cat.rows.push(['garden:daffodil','Daffodil','Narcissus','','','flower','','Spring','Extension','','','','','Extension']);
cat.rows.push(['usda:TEST1','ambiguous','Test a','','','flower','','Summer','USDA','','','','','USDA']);
cat.rows.push(['usda:TEST2','ambiguous','Test b','','','flower','','Winter','USDA','','','','','USDA']);
const query=[{id:'a',name:'redwood',catalogueId:'usda:SESE3'},{id:'b',name:'Daffodil'},{id:'c',name:'ambiguous'},{id:'d',name:'Daff'},{id:'e',name:'Daffodil',catalogueId:'usda:BAD'}];ctx.query=JSON.stringify(query);
const seasonal=run('JSON.parse(lookupFloweringJson(query))');
assert.deepEqual(seasonal.results.map(r=>r.months),[[1,2,12],[3,4,5],[],[],[]]);
assert.equal(seasonal.results[1].source,'Extension');
active='other@example.invalid';assertThrows('lookupFloweringJson(query)');active='owner@example.invalid';
assert.equal(run('readGarden()').revision,12);
console.log('PASS: seasonal matching, ambiguity, exact catalogue IDs, unsupported timing, manual overrides, shared calibration and authorization.');

ctx.input.features[1].heightFt=1.5;ctx.input.plants[0].heightFt=2;ctx.input.plants[0].spreadFt=1;
assert.deepEqual(run('saveGarden(input,12)'),{ok:true,revision:13});
assert.equal(run('readGarden()').data.features[1].heightFt,1.5);
assert.equal(run('readGarden()').data.plants[0].heightFt,2);
assert.equal(run('readGarden()').data.plants[0].spreadFt,1);
assertThrows('saveGarden({...input,plants:[{...input.plants[0],heightFt:0}]},13)');
assertThrows('saveGarden({...input,features:[{...input.features[0],heightFt:1},input.features[1]]},13)');
const info=run('JSON.parse(getAppInfoJson())');
assert.equal(info.build,run('PLANTD_BUILD'));
assert.equal(info.url,'https://script.google.com/macros/s/test-only/dev');
active='other@example.invalid';assertThrows('getAppInfoJson()');active='owner@example.invalid';
assert.equal(run('readGarden()').revision,13);
console.log('PASS: dimensions round trip, validation, owner-guarded version check without garden mutation.');

vm.runInContext(fs.readFileSync('apps-script/photos.gs','utf8'),ctx);
let serial=0,rootCreated=0,allFolders=new Map();
function iterator(array){let i=0;return {hasNext:()=>i<array.length,next:()=>array[i++]};}
class MockFile{
  constructor(blob){this.blob=blob;this.id='f'+(++serial);this.trashed=false;}
  getId(){return this.id;} getName(){return this.blob.name;} getMimeType(){return this.blob.mime;}
  getSize(){return this.blob.bytes.length;} getDateCreated(){return new Date('2027-01-01T12:00:00Z');}
  isTrashed(){return this.trashed;} setTrashed(v){this.trashed=v;} getBlob(){return {getBytes:()=>this.blob.bytes};}
}
class Folder{
  constructor(name){this.name=name;this.id='d'+(++serial);this.children=[];this.files=[];allFolders.set(this.id,this);}
  getId(){return this.id;} getFoldersByName(name){return iterator(this.children.filter(f=>f.name===name));}
  createFolder(name){const f=new Folder(name);this.children.push(f);return f;} getFiles(){return iterator(this.files);}
  createFile(blob){const f=new MockFile(blob);this.files.push(f);return f;}
}
ctx.DriveApp={getRootFolder:()=>({getId:()=> 'root'}),createFolder:name=>{rootCreated++;return new Folder(name);},getFolderById:id=>allFolders.get(id)};
ctx.Utilities={base64Decode:s=>Array.from(Buffer.from(s,'base64')),base64Encode:b=>Buffer.from(b).toString('base64'),newBlob:(bytes,mime,name)=>({bytes,mime,name}),getUuid:()=> 'test-'+(++serial)};
ctx.jpeg=Buffer.from([255,216,255,217]).toString('base64');
assert.deepEqual(run('JSON.parse(listPlantPhotosJson("plant1")).photos'),[]);
assert.equal(rootCreated,0);
assertThrows('uploadPlantPhotoJson("unknown",jpeg)');
assertThrows('uploadPlantPhotoJson("plant1","YWJjZA==")');
assert.equal(rootCreated,0);
let meta=run('JSON.parse(uploadPlantPhotoJson("plant1",jpeg)).photo');ctx.photo=meta.id;
assert.equal(rootCreated,1);
assert.equal(run('JSON.parse(listPlantPhotosJson("plant1")).photos.length'),1);
assert.equal(run('JSON.parse(readPlantPhotoJson("plant1",photo)).base64'),ctx.jpeg);
assert.equal(run('readGarden().revision'),13);
ctx.input.plants[0].startType='bulb';ctx.input.plants.push({...ctx.input.plants[0],id:'plant2'});
assert.deepEqual(run('saveGarden(input,13)'),{ok:true,revision:14});
assert.equal(run('readGarden().data.plants[0].startType'),'bulb');
assertThrows('saveGarden({...input,plants:[{...input.plants[0],startType:"invalid"}]},14)');
assertThrows('readPlantPhotoJson("plant2",photo)');
assertThrows('deletePlantPhotoJson("plant2",photo)');
assert.equal(run('JSON.parse(listPlantPhotosJson("plant2")).photos.length'),0);
active='other@example.invalid';
for(const expr of ['authorizePlantdPhotos()','listPlantPhotosJson("plant1")','uploadPlantPhotoJson("plant1",jpeg)','readPlantPhotoJson("plant1",photo)','deletePlantPhotoJson("plant1",photo)'])assertThrows(expr);
active='owner@example.invalid';
assert.deepEqual(run('JSON.parse(deletePlantPhotoJson("plant1",photo))'),{ok:true});
assert.equal(run('JSON.parse(listPlantPhotosJson("plant1")).photos.length'),0);
assertThrows('readPlantPhotoJson("plant1",photo)');
for(let i=0;i<30;i++)run('uploadPlantPhotoJson("plant1",jpeg)');
assertThrows('uploadPlantPhotoJson("plant1",jpeg)');
assert.equal(run('JSON.parse(listPlantPhotosJson("plant1")).photos.length'),30);
assert.equal(run('readGarden().revision'),14);
assert(!locked);assert.equal(rootCreated,1);
console.log('PASS: Drive photos lazy folder creation, upload, list, read, trash, per-plant and owner access, format/limits, optional growth method and no garden revision mutation.');

// A stricter upload cap must never hide photos stored by the old version.
const legacyBytes=Buffer.alloc(500000,42);legacyBytes[0]=255;legacyBytes[1]=216;legacyBytes[2]=255;legacyBytes[legacyBytes.length-2]=255;legacyBytes[legacyBytes.length-1]=217;
ctx.legacyBase64=legacyBytes.toString('base64');
assertThrows('uploadPlantPhotoJson("plant2",legacyBase64)');
const root=allFolders.get(props.get('PLANTD_PHOTO_FOLDER_ID')),legacyFolder=root.createFolder('plant-plant2');
const legacy=legacyFolder.createFile({bytes:Array.from(legacyBytes),mime:'image/jpeg',name:'plantd-legacy.jpg'});ctx.legacyId=legacy.getId();
assert.equal(run('JSON.parse(listPlantPhotosJson("plant2")).photos[0].bytes'),500000);
assert.equal(run('JSON.parse(readPlantPhotoJson("plant2",legacyId)).base64'),ctx.legacyBase64);
assert.equal(run('readGarden().revision'),14);
console.log('PASS: 300 KB upload ceiling and existing 800 KB photos remain accessible.');
