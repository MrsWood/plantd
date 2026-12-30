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
console.log('Catalogue:',run('catalogue.length'),'entries');
console.log('PASS: small adjustable pots, anchored plant resize, nearby pot tap, label preference, magnolia/redwood search.');
console.log('PASS: DOM-shim app initialization, v1 local migration, quick add, catalogue, quantities, relative location, clustering, duplicate, move, archive/restore, detach/undo, local persistence.');
