const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
class Node {
  constructor(tag='div'){this.tag=tag;this.children=[];this.attributes={};this.dataset={};this.hidden=false;this.value='';this.classList={toggle(){}};this.clientWidth=390;this.clientHeight=360;this.events={};}
  append(...nodes){this.children.push(...nodes);if(this.tag==='select'&&!this.value&&nodes[0]?.value)this.value=nodes[0].value;}
  replaceChildren(...nodes){this.children=[...nodes];}
  setAttribute(k,v){this.attributes[k]=String(v);if(k==='data-id')this.dataset.id=String(v);if(k==='data-marker')this.dataset.marker=String(v);}
  addEventListener(k,fn){this.events[k]=fn;}
  scrollIntoView(){} focus(){} click(){this.onclick?.();} reportValidity(){return true;}
  setPointerCapture(){} getScreenCTM(){return {inverse:()=>({a:1,b:0,c:0,d:1})};}
  createSVGPoint(){return {matrixTransform(){return {x:this.x,y:this.y};}};}
}
const html=fs.readFileSync('index.html','utf8'),nodes=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node()]));
for(const id of ['plant-category','plant-color','plant-filter'])nodes.get(id).tag='select';
nodes.get('plant-filter').value='active';
const storage=new Map(),old={version:1,features:[{id:'p1',type:'pot',name:'Test container',x:100,y:100,r:20}]};
storage.set('plantd.layout.demo.v1',JSON.stringify(old));
const addedPot=new Node('button');addedPot.dataset.add='pot';
const document={getElementById:id=>{assert(nodes.has(id),id);return nodes.get(id);},createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t),querySelector:()=>new Node(),querySelectorAll:()=>[addedPot]};
const ctx=vm.createContext({document,window:{innerWidth:390,addEventListener(){}},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},console,confirm:()=>true,addedPot});
vm.runInContext(fs.readFileSync('model.js','utf8')+'\n'+fs.readFileSync('garden.js','utf8'),ctx);
const run=s=>vm.runInContext(s,ctx),state=()=>JSON.parse(run('JSON.stringify(data)'));
assert.equal(state().version,2);assert.equal(state().features[0].name,'Test container');assert.deepEqual(state().plants,[]);
run("el('add-plant').onclick(); placePlant({x:104,y:105}); el('plant-name').value='Garlic'; chooseSuggestions(); el('plant-qty').value=6; el('plant-form').onsubmit({preventDefault(){}});");
let p=state().plants[0];assert.equal(p.name,'Garlic');assert.equal(p.category,'garlic');assert.equal(p.quantity,6);assert.equal(p.featureId,'p1');assert.equal(p.x,4);assert.equal(p.y,5);
assert.equal(JSON.parse(storage.get('plantd.layout.demo.v1')).plants[0].id,p.id);
assert.equal(run('clusterMap.size'),1);
run("data.features[0].x+=50;");assert.equal(run('plantPosition(data.plants[0])[0]'),154);
run("openPlant(data.plants[0].id); el('duplicate-plant').onclick(); placePlant({x:155,y:105}); el('plant-form').onsubmit({preventDefault(){}});");
assert.equal(state().plants.length,2);assert.equal(run('clusterMap.size'),1);
run("openPlant(data.plants[0].id); el('move-plant').onclick(); placePlant({x:350,y:350});");
assert.equal(state().plants[0].featureId,null);assert.equal(state().plants[0].x,350);
run("openPlant(data.plants[0].id); el('archive-plant').onclick();");assert(state().plants[0].archived);assert.equal(run('listPlants().length'),1);
run("openPlant(data.plants[0].id); el('archive-plant').onclick();");assert.equal(state().plants[0].archived,'');
run("setMode('edit');selected='p1';el('delete').onclick();");assert.equal(state().features.length,0);assert.equal(state().plants[1].featureId,null);assert.equal(state().plants[1].x,155);
run("el('undo').onclick()");assert.equal(state().features.length,1);assert.equal(state().plants[1].featureId,'p1');
// Labels default to off, but selection keeps a single name visible.
const labelCount=()=>nodes.get('map').children.filter(n=>n.attributes.class==='map-label').length;
assert.equal(labelCount(),0);
run("el('map-label-toggle').onclick()");assert.equal(storage.get('plantd.preferences.labels.v1'),'true');
run("el('map-label-toggle').onclick()");assert.equal(labelCount(),0);
run("setMode('edit');selected='p1';render()");assert.equal(labelCount(),1);assert.equal(nodes.get('pot-size-tools').hidden,false);
run("el('pot-small').onclick()");assert.equal(state().features[0].r,2);assert.equal(state().plants[1].featureId,'p1');assert.equal(state().plants[1].x,.5);
assert.equal(run('nearPot({x:160,y:100}).id'),'p1');
assert.equal(run('locationAt({x:160,y:100}).featureId'),'p1');
run("addedPot.onclick()");assert.equal(state().features.at(-1).r,3);
run("el('plant-name').value='magnolia trees';chooseSuggestions()");assert(nodes.get('suggestions').children.some(b=>b.textContent.includes('Magnolia')));
run("el('plant-name').value='redwood trees';chooseSuggestions()");assert(nodes.get('suggestions').children.some(b=>b.textContent.includes('Redwood')||b.textContent.includes('redwood')));
// Test the JSON transport parser without mutating garden state.
assert.equal(run('decodeGardenReply(JSON.stringify({revision:0,data:null})).data'),null);
assert.equal(run('decodeGardenReply(JSON.stringify({revision:12,data})).data.plants.length'),state().plants.length);
assert.throws(()=>run('decodeGardenReply({revision:12,data})'),/Unexpected response format/);
assert.throws(()=>run('decodeGardenReply(JSON.stringify({revision:12,data:null}))'),/Missing saved garden/);
assert.throws(()=>run('decodeGardenReply(JSON.stringify({revision:12,data:{version:2,features:[]}}))'),/Invalid garden format/);
assert.equal(run('loadErrorMessage({message:"Error: Stored garden metadata is invalid. Do not overwrite it."})'),'Stored garden metadata is invalid.');
assert.equal(run('loadErrorMessage({message:"Unrecognized backend exception containing private details"})'),'The Google Sheets request failed. Check the script execution log.');
// A mocked active Apps Script browser session checks load and save acknowledgements.
let reply=JSON.stringify({revision:12,data:state()});let saved=null;
const bridge={withSuccessHandler(fn){this.success=fn;return this;},withFailureHandler(fn){this.failure=fn;return this;},readGardenJson(){this.success(reply);},searchCatalogueJson(query){assert.equal(query,'coast redwood');this.success(JSON.stringify({ok:true,count:1,results:[{catalogueId:'usda:SESE3',name:'redwood',scientificName:'Sequoia sempervirens',category:'tree',bloom:'Winter',height:'200 - 250',plantingWindows:[]}]}));},saveGardenJson(json,rev){saved=JSON.parse(json);this.success(JSON.stringify({ok:true,revision:rev+1}));}};
const cloudCtx=vm.createContext({document,window:{innerWidth:390,addEventListener(){}},localStorage:{getItem:()=>null,setItem(){}},google:{script:{run:bridge}},console,confirm:()=>true,addedPot});
vm.runInContext(fs.readFileSync('model.js','utf8')+'\n'+fs.readFileSync('garden.js','utf8'),cloudCtx);
const c=s=>vm.runInContext(s,cloudCtx);
assert.equal(c('cloudReady'),true);assert.equal(c('revision'),12);assert.equal(c('data.features.length'),state().features.length);
c("setMode('edit');selected=data.features.find(f=>f.type==='pot').id;resizePot(6)");
assert.equal(c('revision'),13);assert(saved.features.some(f=>f.type==='pot'&&f.r===6));
c("el('add-plant').onclick();placePlant({x:400,y:400});el('plant-name').value='coast redwood';el('plant-name').oninput();el('catalogue-search').onclick()");
assert.equal(nodes.get('catalogue-results').children.length,1);
nodes.get('catalogue-results').children[0].onclick();
assert.match(nodes.get('catalogue-season').textContent,/200 - 250/);
c("el('plant-form').onsubmit({preventDefault(){}})");
assert.equal(c('revision'),14);assert.equal(saved.plants.at(-1).catalogueId,'usda:SESE3');
assert.equal(saved.plants.at(-1).scientificName,'Sequoia sempervirens');
c("openPlant(data.plants.at(-1).id);el('plant-name').value='Custom tree';el('plant-name').oninput();el('plant-form').onsubmit({preventDefault(){}})");
assert.equal(saved.plants.at(-1).catalogueId,undefined);
assert.equal(c('revision'),15);
console.log('PASS: catalogue result selection, seasonal details, linked save and unlink on custom rename.');
reply=JSON.stringify({revision:15,data:{version:2,features:[]}});
c('loadCloud()');assert.equal(c('cloudReady'),false);assert.equal(c("el('add-plant').disabled"),true);assert.equal(c("el('undo').disabled"),true);
assert.match(nodes.get('save-status').textContent,/Invalid garden format/);
console.log('PASS: JSON transport, mocked live load and save, invalid response diagnostics and read-only failure.');
console.log('Catalogue:',run('catalogue.length'),'entries');
console.log('PASS: small adjustable pots, anchored plant resize, nearby pot tap, label preference, magnolia/redwood search.');
console.log('PASS: DOM-shim app initialization, v1 local migration, quick add, catalogue, quantities, relative location, clustering, duplicate, move, archive/restore, detach/undo, local persistence.');
