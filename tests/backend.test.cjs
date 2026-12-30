const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const sheets=new Map();
class Sheet {
  constructor(){this.rows=[];this.capacity=1000;}
  getLastRow(){return this.rows.findLastIndex(row=>row.some(v=>v!==''&&v!==undefined))+1;}
  getMaxRows(){return this.capacity;}
  insertRowsAfter(row,count){assert.equal(row,this.capacity);this.capacity+=count;}
  getRange(row,col,height,width){return {
    getValues:()=>Array.from({length:height},(_,r)=>Array.from({length:width},(_,c)=>this.rows[row-1+r]?.[col-1+c]??'')),
    setValues:values=>{assert.equal(values.length,height);for(let r=0;r<height;r++){this.rows[row-1+r]??=[];for(let c=0;c<width;c++)this.rows[row-1+r][col-1+c]=values[r][c];}}
  };}
}
const ss={getId:()=> 'local-test-only',getSheetByName:n=>sheets.get(n),insertSheet:n=>{const sheet=new Sheet();sheets.set(n,sheet);return sheet;}};
let active='owner@example.invalid',locked=false;const props=new Map();
const ctx=vm.createContext({console,SpreadsheetApp:{getActiveSpreadsheet:()=>ss,openById:id=>{assert.equal(id,'local-test-only');return ss;},flush:()=>{}},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.get(k),setProperty:(k,v)=>props.set(k,v)})},Session:{getActiveUser:()=>({getEmail:()=>active}),getEffectiveUser:()=>({getEmail:()=> 'owner@example.invalid'})},LockService:{getScriptLock:()=>({waitLock:()=>{assert(!locked);locked=true;},releaseLock:()=>{assert(locked);locked=false;}})}});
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
console.log('PASS: JSON transport, v1 migration, plant round trip, archive, stale revision, old client rejection, access, validation, deletion, lock release.');
