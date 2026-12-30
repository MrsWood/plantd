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
vm.runInContext(fs.readFileSync('apps-script/backend.gs','utf8'),ctx);
const run=s=>JSON.parse(JSON.stringify(vm.runInContext(s,ctx)));
const assertThrows=s=>assert.throws(()=>vm.runInContext(s,ctx));
vm.runInContext('setupPlantd()',ctx);
assert.deepEqual(run('readGarden()'),{revision:0,data:null});
const layout={version:1,features:[{id:'b1',type:'bed',name:'Test bed',points:[[1,2],[3,4],[5,6]]},{id:'p1',type:'pot',name:'Test pot',x:1,y:2,r:10}]};
ctx.input=layout;
assert.deepEqual(run('saveGarden(input,0)'),{ok:true,revision:1});
assert.deepEqual(run('readGarden()'),{revision:1,data:layout});
assert.deepEqual(run('saveGarden(input,0)'),{ok:false,conflict:true,revision:1});
assert.deepEqual(run('saveGarden({version:1,features:[]},1)'),{ok:true,revision:2});
assert.deepEqual(run('readGarden()'),{revision:2,data:{version:1,features:[]}});
assert.equal(sheets.get('Garden Layout').getLastRow(),1);
active='other@example.invalid';
assertThrows('readGarden()');assertThrows('saveGarden(input,2)');
active='';assertThrows('readGarden()');
active='owner@example.invalid';
assertThrows('saveGarden({version:1,features:[{id:"b1",type:"bed",name:"Bad",points:[[1,2]]}]},2)');
assertThrows('saveGarden({version:1,features:[{id:"a",type:"pot",name:"bad",x:1,y:2,r:-3}]},2)');
assertThrows('saveGarden({version:1,features:[input.features[0],input.features[0]]},2)');
assert.deepEqual(run('readGarden()'),{revision:2,data:{version:1,features:[]}});
assert(!locked);
console.log('PASS: setup, empty load, save, read back, stale revision, deletion, forbidden accounts, invalid inputs, lock release.');
