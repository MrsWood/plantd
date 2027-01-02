const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({console});
vm.runInContext(['model.js','common-bloom.js','scene3d.js'].map(p=>fs.readFileSync(p,'utf8')).join('\n'),ctx);
const run=s=>vm.runInContext(s,ctx);
const json=s=>JSON.parse(JSON.stringify(run(s)));
assert.deepEqual(json("COMMON_BLOOM.lookup({name:'Peonies'}).months"),[5,6]);
assert.deepEqual(json("COMMON_BLOOM.lookup({name:'Magnolia trees'}).months"),[3,4,5]);
assert.equal(run("COMMON_BLOOM.lookup({name:'Unidentified sample'})"),null);
assert.equal(run("COMMON_BLOOM.lookup({name:'Garlic'})"),null);
assert.ok(run('COMMON_BLOOM.count')>=70);
run(`
const fixture={version:2,scaleFtPerUnit:.2,features:[
{id:'b',type:'boundary',points:[[40,30],[800,30],[875,585],[50,630]]},
{id:'deck',type:'deck',points:[[200,300],[400,300],[400,400],[200,400]],heightFt:2},
{id:'h',type:'house',points:[[400,300],[600,300],[600,530],[400,530]]},
{id:'bed',type:'bed',points:[[50,50],[270,50],[230,180],[140,230],[50,160]]},
{id:'pot',type:'pot',x:260,y:350,r:4,heightFt:1}
],plants:[
{id:'peony',name:'Peony',category:'flower',x:120,y:125,quantity:3,heightFt:2,spreadFt:3},
{id:'pine',name:'Pine',category:'tree',x:95,y:280,quantity:1,heightFt:12},
{id:'potflower',name:'Tulip',category:'bulb',x:260,y:350,featureId:'pot',quantity:1},
{id:'gone',name:'Peony',category:'flower',x:500,y:100,quantity:1,archived:'2026-12-01'}
]};
const position=p=>[p.x,p.y],bloom=p=>COMMON_BLOOM.lookup(p)||{months:[]};
const before=JSON.stringify(fixture),may=Plantd3D.makeScene(fixture,fixture.plants,position,bloom,5),
jan=Plantd3D.makeScene(fixture,fixture.plants,position,bloom,1);
`);
assert.equal(run('may.calibrated'),true);
assert.equal(run('may.shown'),3);
assert.equal(run('jan.shown'),3);
assert.equal(run('JSON.stringify(fixture)'),run('before'));
assert.ok(run('may.objects.length')>run('jan.objects.length'));
assert.equal(run("may.objects.some(o=>o.kind==='ball'&&o.color==='#de7eae')"),true);
assert.equal(run("jan.objects.some(o=>o.kind==='ball'&&o.color==='#de7eae')"),false);
assert.equal(run("Plantd3D.plantSize(fixture.plants[0],bloom(fixture.plants[0]),.2).height"),10);
assert.equal(run("Plantd3D.featureZ(fixture.features[4],.2)"),5);
assert.notDeepEqual(json("Plantd3D.projector(390,360,{yaw:0,pitch:.75,zoom:1}).project([100,100,35])"),json("Plantd3D.projector(390,360,{yaw:1,pitch:.75,zoom:1}).project([100,100,35])"));
const calls={};const context={createLinearGradient:()=>({addColorStop(){}})};for(const name of ['setTransform','clearRect','fillRect','beginPath','moveTo','lineTo','closePath','fill','stroke','ellipse'])context[name]=()=>calls[name]=(calls[name]||0)+1;
ctx.canvas={clientWidth:390,clientHeight:320,getContext:()=>context};
assert.equal(run("Plantd3D.paint(canvas,may,{yaw:-.55,pitch:.75,zoom:1})"),true);
assert.ok(calls.fill>10&&calls.ellipse>5);
console.log('PASS:',run('COMMON_BLOOM.count'),'common flowering profiles, seasonal projection, calibrated dimensions, archive exclusion, renderer draw calls and no persistent mutation.');

// Every active planting has a tag, even when dormant; boosting geometry never
// changes the saved dimensions or the true-scale fit calculation.
run(`const boosted=Plantd3D.makeScene(fixture,fixture.plants,position,bloom,5,{plantScale:2}),dormantBoost=Plantd3D.makeScene(fixture,fixture.plants,position,bloom,1,{plantScale:3});`);
assert.equal(run('boosted.tags.length'),3);
assert.equal(run("boosted.tags.find(t=>t.id==='peony').height"),20);
assert.equal(run('boosted.fitHeight'),run('may.fitHeight'));
assert.equal(run('dormantBoost.tags.length'),3);
assert.equal(run('JSON.stringify(fixture)'),run('before'));
run(`const cam={yaw:.4,pitch:.75,zoom:25,focusX:120,focusY:125,focusZ:12,labels:'all'},projection=Plantd3D.projector(390,500,cam,boosted.fitHeight),point=projection.project([123,129,5]),inverted=projection.unproject(point.x,point.y,5);`);
assert.ok(Math.abs(run('inverted[0]')-123)<1e-7);
assert.ok(Math.abs(run('inverted[1]')-129)<1e-7);
const hitList=run("Plantd3D.layoutTags(boosted.tags,projection.project,390,500,cam,s=>s.length*7)");
assert(hitList.some(h=>h.id==='peony'&&h.rect));
const ht=hitList.find(h=>h.id==='peony');ctx.ht=ht;
assert.equal(run("Plantd3D.hitTest([ht],ht.rect.x+2,ht.rect.y+2)"),'peony');
run(`const crowded=Array.from({length:30},(_,i)=>({id:'tag'+i,name:'Long planting name '+i,quantity:1,point:[100,100,0],color:'#58885f'}));const smart=Plantd3D.layoutTags(crowded,()=>({x:100,y:100,depth:0}),320,250,{labels:'smart'},s=>s.length*7),all=Plantd3D.layoutTags(crowded,()=>({x:100,y:100,depth:0}),320,250,{labels:'all'},s=>s.length*7),off=Plantd3D.layoutTags(crowded,()=>({x:100,y:100,depth:0}),320,250,{labels:'off'},s=>s.length*7);`);
assert.equal(run('smart.length'),30);
assert.ok(run('smart.filter(h=>h.rect).length')<30);
assert.equal(run('all.filter(h=>h.rect).length'),30);
assert.equal(run('off.filter(h=>h.rect).length'),0);
console.log('PASS: true-scale fit, visual boost, tags for dormant plants, 25× reversible projection, tap hit testing and declutter modes.');
