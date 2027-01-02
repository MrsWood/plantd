const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
class Node {
  constructor(tag='div'){this.tag=tag;this.children=[];this.attributes={};this.dataset={};this.style={};this.hidden=false;this.value='';this.classList={toggle(){}};this.clientWidth=390;this.clientHeight=360;this.events={};}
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
vm.runInContext(['model.js','common-bloom.js','scene3d.js','growth.js','photos.js','garden.js'].map(p=>fs.readFileSync(p,'utf8')).join('\n'),ctx);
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
// Real-world scale UI and geometry are deliberately independent of the private property.
run("saveScale(100)");
assert.equal(state().scaleFtPerUnit,.2);
assert.equal(JSON.parse(storage.get('plantd.layout.demo.v1')).scaleFtPerUnit,.2);
assert.equal(nodes.get('map-scale').hidden,false);
assert.ok(parseFloat(nodes.get('map-scale-line').style.width)>0);
assert.match(run("featureMeasure({type:'bed',points:[[0,0],[10,0],[10,10],[0,10]]})"),/4 sq ft/);
run("el('scale-distance').value='10';setMode('measure');measurePoint({x:10,y:10});measurePoint({x:60,y:10})");
assert.equal(Number(nodes.get('scale-units').value),100);
run("setMode('view');el('add-plant').onclick();placePlant({x:400,y:400});el('plant-name').value='Test flower';el('plant-name').oninput();el('qty-plus').onclick()");
assert.equal(nodes.get('plant-form-wrap').hidden,false);
assert.equal(nodes.get('plant-scrim').hidden,false);
assert.equal(Number(nodes.get('plant-qty').value),2);
nodes.get('bloom-month-buttons').children[4].onclick();
nodes.get('bloom-month-buttons').children[5].onclick();
run("el('plant-form').onsubmit({preventDefault(){}})");
assert.deepEqual(state().plants.at(-1).bloomMonths,[5,6]);
assert.equal(nodes.get('plant-form-wrap').hidden,true);
run("el('season-toggle').onclick();setPreviewMonth(5)");
assert.equal(run("seasonState(data.plants.at(-1))"),'expected');
assert.equal(nodes.get('bloom-count').textContent,'1');
run("setPreviewMonth(12)");
assert.equal(run("seasonState(data.plants.at(-1))"),'outside-season');
run("el('month-next').onclick()");
assert.equal(run('previewMonth'),1);
assert.ok(Number(nodes.get('unknown-count').textContent)>=1);
run("el('season-toggle').onclick()");
assert.equal(nodes.get('season-panel').hidden,true);
// A touch drag over a feature pans rather than opening it; pinch must not place plants.
const mapNode=nodes.get('map'),touch=(id,x,y,type)=>({pointerType:'touch',pointerId:id,clientX:x,clientY:y,button:0,type,target:{dataset:{id:'p1'},closest:()=>null}});
run("setMode('view')");
mapNode.events.pointerdown(touch(1,100,100,'pointerdown'));
mapNode.events.pointermove(touch(1,120,120,'pointermove'));
mapNode.events.pointerup(touch(1,120,120,'pointerup'));
assert.equal(run('selected'),null);
run("el('add-plant').onclick()");
const priorZoom=run('v.w'),priorPlants=state().plants.length;
mapNode.events.pointerdown(touch(1,100,100,'pointerdown'));
mapNode.events.pointerdown(touch(2,200,100,'pointerdown'));
mapNode.events.pointermove(touch(2,250,100,'pointermove'));
assert.ok(run('v.w')<priorZoom);
mapNode.events.pointerup(touch(2,250,100,'pointerup'));
mapNode.events.pointerup(touch(1,100,100,'pointerup'));
assert.equal(state().plants.length,priorPlants);assert.equal(run('draft'),null);
run("setMode('view');el('fit').onclick()");
console.log('PASS: touch drag and pinch do not accidentally select or plant.');
// A mocked active Apps Script browser session checks load and save acknowledgements.
let reply=JSON.stringify({revision:12,data:state()});let saved=null;
const bridge={withSuccessHandler(fn){this.success=fn;return this;},withFailureHandler(fn){this.failure=fn;return this;},readGardenJson(){this.success(reply);},searchCatalogueJson(query){assert.equal(query,'coast redwood');this.success(JSON.stringify({ok:true,count:1,results:[{catalogueId:'usda:SESE3',name:'redwood',scientificName:'Sequoia sempervirens',category:'tree',bloom:'Winter',height:'200 - 250',plantingWindows:[]}]}));},saveGardenJson(json,rev){saved=JSON.parse(json);this.success(JSON.stringify({ok:true,revision:rev+1}));}};
const cloudCtx=vm.createContext({document,window:{innerWidth:390,addEventListener(){}},localStorage:{getItem:()=>null,setItem(){}},google:{script:{run:bridge}},console,confirm:()=>true,addedPot});
vm.runInContext(['model.js','common-bloom.js','scene3d.js','growth.js','photos.js','garden.js'].map(p=>fs.readFileSync(p,'utf8')).join('\n'),cloudCtx);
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

// Mock a cloud lookup following successful load, and confirm changing months is local.
let lookups=0;bridge.lookupFloweringJson=function(json){lookups++;const plants=JSON.parse(json);this.success(JSON.stringify({ok:true,results:plants.map(p=>({id:p.id,period:'Summer',source:'Test',months:[6,7,8]}))}));};
reply=JSON.stringify({revision:15,data:state()});
c('loadCloud()');c("el('season-toggle').onclick();setPreviewMonth(7)");
assert.equal(lookups,1);assert.equal(c('seasonActive'),true);
assert.ok(Number(nodes.get('bloom-count').textContent)>0);
c('setPreviewMonth(3)');assert.equal(lookups,1);
c("openPlant(data.plants.at(-1).id);el('bloom-auto').onclick();el('plant-form').onsubmit({preventDefault(){}})");
assert.equal(saved.plants.at(-1).bloomMonths,undefined);
assert.equal(saved.scaleFtPerUnit,.2);
console.log('PASS: shared scale, area calculation, measurement workflow, phone form visibility, quantity stepper, manual months, monthly rendering, cloud lookup and no month-change network calls.');

const cloudState=()=>JSON.parse(c("JSON.stringify(data)"));
// Common names infer months automatically, dimensions are optional, and 3D is read-only.
c("setMode('view');el('add-plant').onclick();placePlant({x:410,y:400});el('plant-name').value='Peony';el('plant-name').oninput()");
assert.match(nodes.get('automatic-bloom').textContent,/Automatic Midwest estimate: May, Jun/);
c("el('plant-height').value='2.5';el('plant-spread').value='3';el('plant-form').onsubmit({preventDefault(){}})");
assert.equal(cloudState().plants.at(-1).heightFt,2.5);
assert.equal(cloudState().plants.at(-1).spreadFt,3);
assert.equal(cloudState().plants.at(-1).bloomMonths,undefined);
assert.deepEqual(JSON.parse(c('JSON.stringify(bloomInfo(data.plants.at(-1)).months)')),[5,6]);
const before3d=JSON.stringify(cloudState());
c("el('scene-toggle').onclick();setPreviewMonth(5)");
assert.equal(c('sceneActive'),true);assert.equal(c('sceneModel.calibrated'),true);
assert.equal(nodes.get('scene-wrap').hidden,false);
assert.equal(nodes.get('month-calendar').children.length,12);
assert.equal(c('sceneModel.shown'),cloudState().plants.length);
const yaw=c('sceneCamera.yaw');c("el('scene-right').onclick()");
assert.ok(c('sceneCamera.yaw')>yaw);
c("for(let i=0;i<30;i++)el('scene-in').onclick()");
assert.equal(c('sceneCamera.zoom'),25);
c("el('scene-plant-scale').onchange({target:{value:'3'}})");
assert.equal(c('sceneModel.plantScale'),3);
c("el('scene-label-mode').onchange({target:{value:'all'}})");
assert.equal(c('sceneCamera.labels'),'all');
c("focusScenePlant(data.plants.at(-1).id)");
assert.equal(c('sceneCamera.selectedId'),cloudState().plants.at(-1).id);
assert.equal(c('sceneCamera.focusX'),c('sceneModel.tags.find(t=>t.id===sceneCamera.selectedId).point[0]'));
c("el('scene-expand').onclick()");
assert.equal(c('sceneExpanded'),true);
c("el('scene-next-month').onclick()");
assert.equal(c('previewMonth'),6);
c("el('scene-fit').onclick()");
assert.equal(c('sceneCamera.zoom'),1);
assert.equal(c('sceneCamera.selectedId'),null);

c("setPreviewMonth(1);el('view').onclick()");
assert.equal(nodes.get('scene-wrap').hidden,true);
assert.equal(c('sceneExpanded'),false);
assert.equal(JSON.stringify(cloudState()),before3d);
c("openPlant(data.plants.at(-1).id);el('plant-form').onsubmit({preventDefault(){}})");
assert.equal(cloudState().plants.at(-1).spreadFt,3);
bridge.getAppInfoJson=function(){this.success(JSON.stringify({build:'2027.01.01-DETAIL.1',url:'https://script.google.com/macros/s/test-only/dev'}));};
c("openAppInfo()");
assert.match(nodes.get('app-version-status').textContent,/matches/);
assert.match(nodes.get('app-reopen').href,/\/dev\?plantd_refresh=\d+$/);
console.log('PASS: automatic common-name timing, optional dimensions, 3D view/camera and no saved state change, version check.');

// UI age/method updates and lazy photo gallery. All photo data here is fictional.
(async()=>{
  const plantId=cloudState().plants.at(-1).id;
  c("openPlant(data.plants.at(-1).id);el('plant-date').value='2026-05-01';el('plant-date').onchange()");
  assert.match(nodes.get('growth-age').textContent,/days since planting/);
  c("el('plant-start').value='transplant';el('plant-start').onchange();el('plant-form').onsubmit({preventDefault(){}})");
  assert.equal(cloudState().plants.at(-1).startType,'transplant');
  let listed=0,read=0,removed=0;
  bridge.listPlantPhotosJson=function(id){assert.equal(id,plantId);listed++;this.success(JSON.stringify({ok:true,photos:removed?[]:[{id:'test-photo',created:'2027-01-01T12:00:00Z',bytes:4}]}));};
  bridge.readPlantPhotoJson=function(id,pid){assert.equal(id,plantId);assert.equal(pid,'test-photo');read++;this.success(JSON.stringify({ok:true,base64:'/9j/2Q=='}));};
  bridge.deletePlantPhotoJson=function(id,pid){assert.equal(id,plantId);assert.equal(pid,'test-photo');removed++;this.success(JSON.stringify({ok:true}));};
  c("openPlant(data.plants.at(-1).id)");
  assert.equal(listed,0);assert.equal(nodes.get('photo-panel').hidden,false);
  c("el('photo-panel').open=true;el('photo-panel').ontoggle()");
  await new Promise(r=>setImmediate(r));
  assert.equal(listed,1);assert.equal(read,1);assert.equal(nodes.get('photo-list').children.length,1);
  const tile=nodes.get('photo-list').children[0];assert.match(tile.children[0].src,/^data:image\/jpeg;base64,/);
  await tile.children[3].onclick();
  assert.equal(removed,1);assert.equal(listed,2);assert.equal(nodes.get('photo-list').children.length,0);
  assert.equal(cloudState().plants.at(-1).id,plantId);
  c("el('cancel-plant').onclick();el('add-plant').onclick();placePlant({x:300,y:300})");
  assert.equal(nodes.get('photo-input').disabled,true);assert.equal(nodes.get('photo-new-note').hidden,false);
  assert.equal(nodes.get('growth-age').textContent,'0 days · planted today');
  console.log('PASS: live form age/method changes and lazy authenticated photo gallery, image display, removal, new planting save requirement.');
})().catch(e=>{console.error(e);process.exitCode=1;});
