// Photos remain in the current storage adapter. Local demo uses IndexedDB;
// private app calls owner-checked Apps Script endpoints. No remote URLs are exposed.
const PlantdPhotos=(()=>{
  const LIMIT=30,MAX_BYTES=800000,UPLOAD_MAX_BYTES=300000,TARGET_BYTES=200000; // Older 800 KB images remain readable.
  function rpc(method,...args){return new Promise((resolve,reject)=>{
    google.script.run.withSuccessHandler(raw=>{try{const result=JSON.parse(raw);if(!result?.ok)throw Error('Photo operation failed.');resolve(result);}catch{reject(Error('Photo response could not be read.'));}})
      .withFailureHandler(err=>{const s=String(err?.message||'');const known=['Save the planting first','Maximum 30 photos per planting','Photo not found in this planting','Only compressed JPEG photos are supported','Invalid photo size or format'];reject(Error(known.find(x=>s.includes(x))||'Photo request failed. Check Drive authorization and storage, then retry.'));})[method](...args);
  });}
  let dbPromise;
  function db(){
    if(!globalThis.indexedDB)return Promise.reject(Error('Local photo storage is not available in this browser.'));
    if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
      const req=indexedDB.open('plantd-photos-v1',1);
      req.onupgradeneeded=()=>{const store=req.result.createObjectStore('photos',{keyPath:'key'});store.createIndex('plant','plantId');};
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>{dbPromise=null;reject(Error('Could not open local photo storage.'));};
      req.onblocked=()=>{dbPromise=null;reject(Error('Close other Plantd tabs and retry.'));};
    });
    return dbPromise;
  }
  function locals(mode,work){return db().then(d=>new Promise((resolve,reject)=>{
    const tx=d.transaction('photos',mode),store=tx.objectStore('photos');let result,error;
    tx.oncomplete=()=>resolve(result);tx.onabort=tx.onerror=()=>reject(error||Error('Local photo storage failed. Check available browser space.'));
    const set=v=>{result=v;},fail=e=>{error=e;try{tx.abort();}catch{}};
    try{work(store,set,fail);}catch(e){fail(e);}
  }));}
  function meta(p){return {id:p.id,created:p.created,bytes:p.bytes};}
  function localAdapter(){return {
    list:plantId=>locals('readonly',(s,set)=>{const req=s.index('plant').getAll(plantId);req.onsuccess=()=>set(req.result.map(meta).sort((a,b)=>b.created.localeCompare(a.created)));}),
    upload:(plantId,base64,bytes)=>locals('readwrite',(s,set,fail)=>{if(!validJpeg(base64)||byteLength(base64)>UPLOAD_MAX_BYTES||bytes!==byteLength(base64)){fail(Error('Invalid photo size or format.'));return;}const req=s.index('plant').count(plantId);req.onsuccess=()=>{
      if(req.result>=LIMIT){fail(Error('Maximum 30 photos per planting.'));return;}
      const id=globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2),p={key:plantId+'|'+id,plantId,id,created:new Date().toISOString(),base64,bytes};
      s.add(p);set(meta(p));
    };}),
    read:(plantId,id)=>locals('readonly',(s,set,fail)=>{const req=s.get(plantId+'|'+id);req.onsuccess=()=>req.result?set(req.result.base64):fail(Error('Photo not found.'));}),
    remove:(plantId,id)=>locals('readwrite',(s,set)=>{s.delete(plantId+'|'+id);set(true);})
  };}
  function adapter(cloud){return cloud?{
    list:async id=>(await rpc('listPlantPhotosJson',id)).photos,
    upload:async (id,b64)=>(await rpc('uploadPlantPhotoJson',id,b64)).photo,
    read:async (id,pid)=>(await rpc('readPlantPhotoJson',id,pid)).base64,
    remove:(id,pid)=>rpc('deletePlantPhotoJson',id,pid)
  }:localAdapter();}
  function byteLength(base64){return Math.floor(base64.length*3/4)-(base64.endsWith('==')?2:base64.endsWith('=')?1:0);}
  function validJpeg(base64){return typeof base64==='string'&&base64.startsWith('/9j/')&&byteLength(base64)<=MAX_BYTES&&/^[A-Za-z0-9+/]+={0,2}$/.test(base64);}
  async function compress(file){
    if(!file||file.size>30000000)throw Error('Choose an image under 30 MB.');
    const url=URL.createObjectURL(file);
    try{
      const img=await new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(Error('Could not open that image. Choose a JPEG, PNG, or a camera photo your browser can decode.'));i.src=url;});
      if(!img.naturalWidth||!img.naturalHeight)throw Error('Image is empty.');
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)throw Error('Image compression is unavailable.');
      let max=1280,best=null;
      // Prefer a sharp image within the target, then reduce quality/size only
      // as needed. The hard limit applies irrespective of the browser encoder.
      for(let step=0;step<5;step++,max=Math.round(max*.8)){
        const scale=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
        ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,canvas.width,canvas.height);
        for(const quality of [.80,.69,.57,.46]){const base64=canvas.toDataURL('image/jpeg',quality).split(',')[1];if(!validJpeg(base64))continue;const bytes=byteLength(base64);if(bytes<=TARGET_BYTES)return {base64,bytes};if(!best&&bytes<=UPLOAD_MAX_BYTES&&quality>=.57)best={base64,bytes};}
        // Prefer preserving detail when a 1280px photo is already reasonably small.
        if(best)return best;
      }
      throw Error('Photo could not be compressed under 300 KB. Try a smaller image.');
    }finally{URL.revokeObjectURL(url);}
  }
  function formatBytes(bytes){return bytes>=1000000?(bytes/1000000).toFixed(1)+' MB':Math.max(1,Math.round(bytes/1000))+' KB';}
  function journal({el,cloud,canUpload}){
    const backend=adapter(cloud),panel=el('photo-panel'),input=el('photo-input'),status=el('photo-status'),list=el('photo-list'),refresh=el('photo-refresh'),note=el('photo-storage-note');
    let id=null,version=0,loaded=false,busy=false,photos=[];
    const current=(plant,seq)=>id===plant&&version===seq;
    const showMessage=m=>{status.textContent=m;};
    function controls(){
      input.disabled=!id||busy||!canUpload()||photos.length>=LIMIT;
      refresh.disabled=!id||busy;
      el('photo-new-note').hidden=!!id;el('photo-actions').hidden=!id;
    }
    function setPlant(plant){
      if(id===plant&&plant!==null){controls();return;}
      id=plant;version++;busy=false;loaded=false;photos=[];panel.open=false;list.replaceChildren();showMessage('');input.value='';controls();
      note.textContent=cloud?'Private Google Drive · new photos automatically compressed (300 KB max).':'This browser only · photos compressed before saving; not synced or included in backups.';
    }
    async function loadTile(tile,photo,plant,seq,button,img){
      if(button.disabled)return;button.disabled=true;button.textContent='Loading…';
      try{
        const b64=await backend.read(plant,photo.id);
        if(!current(plant,seq))return;
        if(!validJpeg(b64))throw Error('Invalid stored image.');
        img.src='data:image/jpeg;base64,'+b64;img.hidden=false;button.hidden=true;
      }catch(e){if(current(plant,seq)){button.disabled=false;button.textContent='Retry photo';showMessage(e.message||'Could not load photo.');}}
    }
    function draw(plant,seq){
      list.replaceChildren();
      const auto=[];
      for(const photo of photos){
        const tile=document.createElement('div');tile.className='photo-tile';
        const date=document.createElement('small');const dt=new Date(photo.created);date.textContent=(Number.isNaN(dt.valueOf())?'Upload date unknown':dt.toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'}))+(Number.isFinite(photo.bytes)?' · '+formatBytes(photo.bytes):'');
        const img=document.createElement('img');img.alt='Plant photograph uploaded '+date.textContent;img.hidden=true;
        img.onclick=()=>tile.classList.toggle('expanded');
        const view=document.createElement('button');view.type='button';view.textContent='View photo';view.onclick=()=>loadTile(tile,photo,plant,seq,view,img);
        const remove=document.createElement('button');remove.type='button';remove.className='danger';remove.textContent='Remove photo';remove.onclick=async()=>{
          if(!current(plant,seq)||busy||!confirm('Remove this photograph? Your planting record will not change.'))return;
          busy=true;controls();
          try{await backend.remove(plant,photo.id);if(current(plant,seq)){busy=false;await load();}}
          catch(e){if(current(plant,seq)){busy=false;controls();showMessage(e.message||'Could not remove photo.');}}
        };
        tile.append(img,view,date,remove);list.append(tile);
        if(auto.length<3)auto.push(()=>loadTile(tile,photo,plant,seq,view,img));
      }
      // Only three photos fetched automatically, and never all at once.
      (async()=>{for(const fn of auto){if(!current(plant,seq))break;await fn();}})();
    }
    async function load(message=''){
      if(!id||busy)return;const plant=id,seq=++version;busy=true;controls();showMessage('Loading photos…');
      try{const result=await backend.list(plant);if(!current(plant,seq))return;
        if(!Array.isArray(result)||result.some(p=>!p||typeof p.id!=='string'||typeof p.created!=='string'))throw Error('Photo list could not be read.');
        photos=result;loaded=true;draw(plant,seq);showMessage((message?message+' · ':'')+(photos.length?photos.length+' photo'+(photos.length===1?'':'s')+' · '+formatBytes(photos.reduce((n,p)=>n+(Number.isFinite(p.bytes)?p.bytes:0),0))+' stored':'No photos yet.'));
      }catch(e){if(current(plant,seq))showMessage(e.message||'Could not load photos.');}
      finally{if(current(plant,seq)){busy=false;controls();}}
    }
    panel.ontoggle=()=>{if(panel.open&&id&&!loaded)load();};
    refresh.onclick=()=>load();
    input.onchange=async()=>{
      const file=input.files?.[0];input.value='';if(!file||!id||busy)return;
      if(!canUpload()){showMessage('Wait until the planting is saved, then retry.');return;}
      if(photos.length>=LIMIT){showMessage('Maximum 30 photos per planting.');return;}
      const plant=id,seq=version;busy=true;controls();showMessage('Preparing photo…');
      try{
        const {base64,bytes}=await compress(file);
        if(!current(plant,seq))return;
        showMessage(cloud?'Uploading to private Drive…':'Saving photo in this browser…');
        await backend.upload(plant,base64,bytes);
        if(current(plant,seq)){busy=false;const saving=file.size>bytes?' ('+Math.round((1-bytes/file.size)*100)+'% smaller)':'';await load('Saved '+formatBytes(bytes)+saving);}
      }catch(e){if(current(plant,seq))showMessage(e.message||'Could not save photo.');}
      finally{if(current(plant,seq)){busy=false;controls();}}
    };
    controls();
    return {setPlant,controls};
  }
  return {journal,adapter,compress,validJpeg,byteLength,formatBytes};
})();
