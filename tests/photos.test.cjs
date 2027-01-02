const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const rows=new Map();
// Minimal asynchronous IndexedDB transport shim; not a browser implementation.
let createdStore=false,createdIndex=false,openCalls=0;
const fakeDB={createObjectStore(name,opt){assert.equal(name,'photos');assert.equal(opt.keyPath,'key');createdStore=true;return {createIndex(n,k){assert.equal(n,'plant');assert.equal(k,'plantId');createdIndex=true;}};},
  transaction(){
    let pending=0,done=false;const tx={};
    const finish=()=>queueMicrotask(()=>{if(pending===0&&!done){done=true;tx.oncomplete?.();}});
    const request=work=>{const req={};pending++;queueMicrotask(()=>{if(done)return;try{req.result=work();req.onsuccess?.();}catch{done=true;tx.onerror?.();}pending--;finish();});return req;};
    tx.abort=()=>{done=true;tx.onabort?.();};
    tx.objectStore=()=>({index:name=>{assert.equal(name,'plant');return {getAll:id=>request(()=>[...rows.values()].filter(p=>p.plantId===id)),count:id=>request(()=>[...rows.values()].filter(p=>p.plantId===id).length)};},get:key=>request(()=>rows.get(key)),add:p=>request(()=>{if(rows.has(p.key))throw Error('duplicate');rows.set(p.key,p);}),delete:key=>request(()=>rows.delete(key))});
    finish();return tx;
  }};
const indexedDB={open(name,ver){assert.equal(name,'plantd-photos-v1');assert.equal(ver,1);openCalls++;const req={result:fakeDB};queueMicrotask(()=>{req.onupgradeneeded?.();req.onsuccess?.();});return req;}};
let revoked=false,drawn=false,canvas,encode=null;
class Image{set src(url){assert.equal(url,'blob:fixture');this.naturalWidth=3200;this.naturalHeight=2000;queueMicrotask(()=>this.onload());}}
const ctx=vm.createContext({indexedDB,Image,URL:{createObjectURL:()=> 'blob:fixture',revokeObjectURL(){revoked=true;}},document:{createElement(tag){assert.equal(tag,'canvas');canvas={width:0,height:0,getContext:()=>({fillRect(){},drawImage(){drawn=true;}}),toDataURL:(type,q)=>encode?encode(canvas.width,q):'data:image/jpeg;base64,/9j/2Q=='};return canvas;}}});
vm.runInContext(fs.readFileSync('photos.js','utf8'),ctx);
const run=s=>vm.runInContext(s,ctx);
(async()=>{
  assert.equal(run("PlantdPhotos.validJpeg('/9j/2Q==')"),true);
  assert.equal(run("PlantdPhotos.validJpeg('YWJj')"),false);
  const compressed=await run('PlantdPhotos.compress({size:12345})');
  assert.equal(compressed.bytes,4);assert.equal(canvas.width,1280);assert.equal(canvas.height,800);assert(drawn&&revoked);
  await assert.rejects(run('PlantdPhotos.compress({size:30000001})'),/under 30 MB/);
  const makeJpeg=n=>{const b=Buffer.alloc(n,42);b[0]=255;b[1]=216;b[2]=255;b[n-2]=255;b[n-1]=217;return b.toString('base64');};
  // Force quality adaptation; older images above the new limit remain readable.
  encode=(w,q)=>'data:image/jpeg;base64,'+makeJpeg(q>.7?390000:190000);
  const adapted=await run('PlantdPhotos.compress({size:4000000})');
  assert.equal(adapted.bytes,190000);
  const legacy=makeJpeg(500000);ctx.legacy=legacy;
  assert.equal(run('PlantdPhotos.validJpeg(legacy)'),true);
  encode=null;
  const a=run('PlantdPhotos.adapter(false)');assert.equal((await a.list('p1')).length,0);
  const photo=await a.upload('p1',compressed.base64,compressed.bytes);assert.equal(photo.bytes,4);
  await assert.rejects(a.upload('p1',legacy,500000),/Invalid photo size or format/);
  assert.equal((await a.list('p1')).length,1);assert.equal((await a.list('p2')).length,0);
  assert.equal(await a.read('p1',photo.id),compressed.base64);
  await assert.rejects(a.read('p2',photo.id),/Photo not found/);
  await a.remove('p1',photo.id);assert.equal((await a.list('p1')).length,0);
  for(let i=0;i<30;i++)await a.upload('p1',compressed.base64,compressed.bytes);
  await assert.rejects(a.upload('p1',compressed.base64,compressed.bytes),/Maximum 30/);
  assert.equal(openCalls,1);assert(createdStore&&createdIndex);
  console.log('PASS: compressed image sizing/limits, local adapter persistence logic, lookup isolation, removal and upload limit (browser API shims).');
})().catch(e=>{console.error(e);process.exitCode=1;});
