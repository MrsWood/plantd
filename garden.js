'use strict';
// The demo is fictional. Never add an actual private property or garden record here.
const NS='http://www.w3.org/2000/svg', KEY='plantd.layout.demo.v1', LABEL_KEY='plantd.preferences.labels.v1', DEFAULT_POT_RADIUS=3;
const sample=()=>({version:2,plants:[],features:[
  {id:'home',type:'house',name:'Garden house',points:[[345,425],[665,425],[665,620],[345,620]]},
  {id:'path',type:'path',name:'Path',points:[[255,405],[345,405],[345,435],[255,435],[255,620],[225,620],[225,405]]},
  {id:'deck',type:'deck',name:'Terrace',points:[[345,345],[665,345],[665,425],[345,425]]},
  {id:'border1',type:'bed',name:'North flower border',points:[[30,25],[870,25],[870,95],[777,106],[670,81],[555,116],[441,85],[312,111],[190,79],[92,115],[30,90]]},
  {id:'border2',type:'bed',name:'Woodland border',points:[[30,155],[91,128],[112,224],[78,285],[124,355],[89,433],[102,520],[30,570]]},
  {id:'island',type:'bed',name:'Perennial island',points:[[137,180],[229,144],[304,181],[325,239],[276,274],[185,253]]},
  {id:'raised1',type:'raised',name:'Raised bed 1',points:[[665,160],[820,160],[820,222],[665,222]]},
  {id:'raised2',type:'raised',name:'Raised bed 2',points:[[665,245],[820,245],[820,307],[665,307]]},
  {id:'pot1',type:'pot',name:'Pot 1',x:380,y:375,r:DEFAULT_POT_RADIUS},
  {id:'pot2',type:'pot',name:'Pot 2',x:625,y:375,r:DEFAULT_POT_RADIUS}
]});
const types={bed:['Planting bed','#a5bd91','#79996c'],raised:['Raised bed','#c9ab80','#987c54'],pot:['Pot','#b98363','#946248'],deck:['Deck / patio','#d5c4a9','#b69f80'],house:['Building','#bfc9c7','#899c99'],path:['Path','#d6d3ce','#b4b1aa'],boundary:['Property outline','#dce8d3','#718668']};
const el=id=>document.getElementById(id), map=el('map'), clone=x=>JSON.parse(JSON.stringify(x));
function valid(d){try{normalizeGarden(d);return true;}catch{return false;}}
const cloud = typeof google !== 'undefined' && !!google.script?.run;
let data=cloud?{version:2,features:[],plants:[]}:sample(), cloudReady=!cloud, revision=0, pending=null, saving=false, blocked=false, conflict=false;
const photoJournal=PlantdPhotos.journal({el,cloud,canUpload:()=>cloudReady&&!saving&&!pending&&!blocked});
if(!cloud){try{const saved=JSON.parse(localStorage.getItem(KEY));if(valid(saved))data=normalizeGarden(saved);}catch{}}
let showLabels=false;try{showLabels=localStorage.getItem(LABEL_KEY)==='true';}catch{}
let sceneActive=false,sceneModel=null,sceneDrag=null,seasonPlayTimer=null;
const scenePointers=new Map();
const sceneCamera={yaw:-.55,pitch:.75,zoom:1,focusX:450,focusY:330,focusZ:null,labels:'smart',selectedId:null};
let scenePlantScale=2,scenePanning=false,sceneExpanded=false,sceneHits=[],sceneFocusKey='',sceneTap=null;
const SCENE_PREFS='plantd.preferences.scene.v1';
try{const prefs=JSON.parse(localStorage.getItem(SCENE_PREFS));if([1,2,3].includes(prefs?.plantScale))scenePlantScale=prefs.plantScale;if(['smart','all','off'].includes(prefs?.labels))sceneCamera.labels=prefs.labels;}catch{}
function rememberScenePreferences(){try{localStorage.setItem(SCENE_PREFS,JSON.stringify({plantScale:scenePlantScale,labels:sceneCamera.labels}));}catch{}}
let seasonActive=false,previewMonth=new Date().getMonth()+1,bloomCache=new Map(),bloomRequest=0,bloomMessage='',measurePoints=[];
const monthNames=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
el('season-month').value=String(previewMonth);
let touches=new Map(),pinch=null;
let mode='view',selected=null,drawing=null,drag=null,history=[],draft=null,nearby=null,clusterMap=new Map(),v={x:0,y:0,w:900,h:660};
function snap(){history.push(clone(data));if(history.length>40)history.shift();el('undo').disabled=false;}
function status(message){el('save-status').textContent=message;}
el('build-label').textContent='Build '+PLANTD_BUILD;
function openAppInfo(){
  el('map-options').open=false;el('app-info').hidden=false;el('app-version-status').textContent='This page: '+PLANTD_BUILD;
  el('app-info').scrollIntoView({block:'nearest'});checkAppVersion();
}
function checkAppVersion(){
  const msg=el('app-version-status'),link=el('app-reopen');
  msg.textContent='This page: '+PLANTD_BUILD+(cloud?' · Checking server…':' · Local demo');
  link.hidden=true;
  if(!cloud){
    if(typeof location!=='undefined'){link.href=location.href;link.hidden=false;}
    return;
  }
  google.script.run.withSuccessHandler(raw=>{
    let info;try{info=JSON.parse(raw);}catch{}
    if(!info||typeof info.build!=='string'){msg.textContent='This page: '+PLANTD_BUILD+' · Server version unavailable.';return;}
    msg.textContent='This page: '+PLANTD_BUILD+' · Server: '+info.build+(info.build===PLANTD_BUILD?' (matches)':' (newer or different version — reopen)');
    if(typeof info.url==='string'&&/^https:\/\/script\.google\.com\/[A-Za-z0-9_./-]+\/(?:dev|exec)$/.test(info.url)){
      link.href=info.url+'?plantd_refresh='+Date.now();link.hidden=false;
    }
  }).withFailureHandler(()=>{msg.textContent='This page: '+PLANTD_BUILD+' · Server check failed. Reopen the original deployment URL.';}).getAppInfoJson();
}
el('build-label').onclick=openAppInfo;el('app-info-open').onclick=openAppInfo;
el('app-version-check').onclick=checkAppVersion;
el('app-info-close').onclick=()=>{el('app-info').hidden=true;};
el('app-reopen').onclick=e=>{if(saving||pending||draft){e.preventDefault();el('app-version-status').textContent='Save or cancel the planting and wait for Google Sheets before reopening.';}};

function decodeGardenReply(raw){
  if(typeof raw!=='string')throw Error('Unexpected response format. Refresh the app.');
  let result;try{result=JSON.parse(raw);}catch{throw Error('Unreadable server response.');}
  if(!result||!Number.isSafeInteger(result.revision)||result.revision<0)throw Error('Missing or invalid garden revision.');
  if(!Object.hasOwn(result,'data'))throw Error('Missing garden data in the server response.');
  if(result.data===null){
    if(result.revision!==0)throw Error('Missing saved garden data.');
  }else{
    try{result.data=normalizeGarden(result.data);}catch(e){throw Error(e.message);}
  }
  return result;
}
function loadErrorMessage(error){
  const message=String(error?.message||'');
  // Recognize only known messages; avoid exposing sheet identifiers or arbitrary server details.
  for(const known of ['Access denied','Plantd is not set up','Stored garden metadata is invalid','Invalid garden format','Invalid garden feature','Invalid pot','Invalid outline','Invalid version 1 backup','Too many plantings','Invalid planting','Invalid flowering months','Invalid garden scale','Invalid plant dimensions','Invalid feature height','Garden exceeds size limit']){
    if(message.includes(known))return known+'.';
  }
  if(message.includes('readGardenJson'))return 'The editor and server are out of sync. Refresh the app.';
  return 'The Google Sheets request failed. Check the script execution log.';
}
function setCloudControls(){
  photoJournal.controls();
  el('sync').hidden=!cloud;
  el('retry').hidden=!(cloud&&cloudReady&&blocked&&!conflict);
  if(blocked)el('data-menu').open=true;
  el('sync').disabled=saving;
  el('undo').disabled=!cloudReady||!history.length;
  for(const id of ['edit','add-plant','season-toggle','scene-toggle','scale-toggle','scale-save','scale-measure','import','reset','blank','export','export-csv'])el(id).disabled=!cloudReady;
}
function persist(){
  if(!valid(data)){status('Garden exceeds the supported limits — change or undo before saving.');return;}
  if(!cloud){try{localStorage.setItem(KEY,JSON.stringify(data));status('Saved on this device');}catch{status('Not saved — export a backup');}return;}
  pending=clone(data);if(blocked){status(conflict?'Not saved — another device updated. Export, then reload.':'Not saved — retry or export a backup.');return;}
  pump();
}
function pump(){
  if(!cloudReady||saving||blocked||!pending)return;
  const payload=pending;pending=null;saving=true;status('Saving to Google Sheets…');setCloudControls();
  google.script.run.withSuccessHandler(raw=>{
    saving=false;
    let result;try{result=typeof raw==='string'?JSON.parse(raw):null;}catch{}
    if(!result||!Number.isSafeInteger(result.revision)||result.revision<0||typeof result.ok!=='boolean'){
      pending=pending||payload;blocked=true;conflict=false;status('Save response unreadable — export a backup before reloading.');setCloudControls();return;
    }
    if(!result.ok){pending=pending||payload;blocked=true;conflict=!!result.conflict;status(conflict?'Not saved — another device updated. Export, then reload.':'Not saved — retry or export a backup.');setCloudControls();return;}
    if(result.revision!==revision+1){pending=pending||payload;blocked=true;conflict=false;status('Save revision unexpected — export a backup before reloading.');setCloudControls();return;}
    revision=result.revision;setCloudControls();if(pending)pump();else status('Saved to Google Sheets');
  }).withFailureHandler(()=>{
    saving=false;pending=pending||payload;blocked=true;conflict=false;status('Not saved — retry or export a backup.');setCloudControls();
  }).saveGardenJson(JSON.stringify(payload),revision);
}
function loadCloud(){
  if(!cloud||saving)return;
  cloudReady=false;status('Loading from Google Sheets…');setCloudControls();setMode('view');
  google.script.run.withSuccessHandler(raw=>{
    let result;
    try{result=decodeGardenReply(raw);}catch(error){
      status('Could not load stored garden — '+error.message+' Editing disabled.');setCloudControls();return;
    }
    bloomCache.clear();data=result.data===null?sample():result.data;revision=result.revision;pending=null;blocked=false;conflict=false;cloudReady=true;history=[];selected=null;drawing=null;draft=null;nearby=null;
    el('garden-subtitle').textContent=result.data===null?'Fictional sample — edit or import your own layout.':'Your private garden and plantings.';
    status(result.data===null?'No saved layout yet':'Loaded from Google Sheets');setCloudControls();render();
  }).withFailureHandler(error=>{
    status('Could not load stored garden — '+loadErrorMessage(error)+' Editing disabled.');setCloudControls();
  }).readGardenJson();
}
el('garden-subtitle').textContent=cloud?'Private Google Sheets garden':'Fictional sample — explore and reshape it.';
el('storage-note').textContent=cloud?'Private garden. Changes are saved to your Google spreadsheet. If a save conflicts, export before reloading.':'Prototype: changes save in this browser only. The garden shown is fictional. This public demo has no cloud connection.';
el('sync').onclick=()=>{if(pending&&!confirm('Reload the saved garden and discard unsaved changes? Export a backup first.'))return;loadCloud();};
el('retry').onclick=()=>{if(blocked&&!conflict){blocked=false;setCloudControls();pump();}};
window.addEventListener('beforeunload',e=>{if(cloud&&(saving||pending)){e.preventDefault();e.returnValue='';}});
function svg(tag,attrs={},parent=map){const n=document.createElementNS(NS,tag);for(const [k,val] of Object.entries(attrs))n.setAttribute(k,val);parent.append(n);return n;}
function setView(){map.setAttribute('viewBox',[v.x,v.y,v.w,v.h].join(' '));updateScaleBar();}
function coord(e){const p=map.createSVGPoint();p.x=e.clientX;p.y=e.clientY;return p.matrixTransform(map.getScreenCTM().inverse());}
function center(f){return f.type==='pot'?[f.x,f.y]:[0,1].map(i=>f.points.reduce((s,p)=>s+p[i],0)/f.points.length);}
function mapScale(){return Math.max(v.w/Math.max(1,map.clientWidth),v.h/Math.max(1,map.clientHeight));}
function updateScaleBar(){
  const scale=data.scaleFtPerUnit,bar=el('map-scale');
  bar.hidden=!scale;
  if(!scale)return;
  const ftPerPixel=scale*mapScale(),target=85*ftPerPixel,power=10**Math.floor(Math.log10(target));
  const feet=[1,2,5,10].map(n=>n*power).filter(n=>n<=target).at(-1)||power;
  el('map-scale-line').style.width=Math.max(1,feet/ftPerPixel)+'px';
  el('map-scale-label').textContent='≈ '+Number(feet.toPrecision(3))+' ft';
}
function featureMeasure(f){
  if(!data.scaleFtPerUnit)return '';
  const scale=data.scaleFtPerUnit;
  const area=f.type==='pot'?Math.PI*f.r*f.r:Math.abs(f.points.reduce((sum,p,i)=>{const q=f.points[(i+1)%f.points.length];return sum+p[0]*q[1]-q[0]*p[1];},0))/2;
  const sqft=area*scale*scale,format=n=>Number(n.toPrecision(2)).toLocaleString('en-US');
  return f.type==='pot'?'Approx. '+format(f.r*2*scale)+' ft diameter · '+format(sqft)+' sq ft':'Approx. '+format(sqft)+' sq ft area';
}
function saveScale(units){
  const value=20/units;
  if(!cloudReady||!Number.isFinite(value)||value<.0001||value>1000){el('scale-status').textContent='Enter a valid positive map-unit distance.';return;}
  if(data.scaleFtPerUnit!==value){snap();data=normalizeGarden({...data,scaleFtPerUnit:value});persist();}
  measurePoints=[];setMode('view');el('scale-status').textContent='Scale saved: about '+Number(value.toPrecision(4))+' feet per map unit.';render();
}
el('scale-toggle').onclick=()=>{
  el('map-options').open=false;el('scale-panel').hidden=false;el('scale-units').value=data.scaleFtPerUnit?String(Number((20/data.scaleFtPerUnit).toPrecision(5))):'';el('scale-status').textContent='';el('scale-panel').scrollIntoView({block:'nearest'});
};
el('scale-save').onclick=()=>saveScale(Number(el('scale-units').value));
el('scale-close').onclick=()=>{el('scale-panel').hidden=true;if(mode==='measure')setMode('view');};
el('scale-measure').onclick=()=>{
  if(!cloudReady)return;setMode('measure');measurePoints=[];el('scale-status').textContent='Tap the first endpoint, then the second. Drag to pan.';render();
};
function measurePoint(p){
  if(measurePoints.length===2)measurePoints=[];
  measurePoints.push([p.x,p.y]);
  if(measurePoints.length===1){el('scale-status').textContent='Now tap the second endpoint.';render();return;}
  const [a,b]=measurePoints,d=Math.hypot(a[0]-b[0],a[1]-b[1]),feet=Number(el('scale-distance').value);
  if(!Number.isFinite(feet)||feet<=0||!Number.isFinite(d)||d===0){measurePoints=[];el('scale-status').textContent='Enter a positive known distance and choose distinct endpoints.';render();return;}
  el('scale-units').value=String(Number((d*20/feet).toPrecision(5)));el('scale-status').textContent='Distance measured. Tap Save scale to apply it.';render();
}
function bloomKey(p){return p.id+'|'+(p.catalogueId||'')+'|'+p.name;}
function bloomInfo(p){
  const common=COMMON_BLOOM.lookup(p),cached=bloomCache.get(bloomKey(p));
  if(p.bloomMonths?.length)return {...common,months:p.bloomMonths,period:'Your selected months',source:'Manual override',kind:'manual'};
  // A linked taxon's known timing is more specific; otherwise use the immediate
  // regional common-name profile, then unique catalogue lookups.
  if(p.catalogueId&&cached?.months?.length)return {...common,...cached,kind:'catalogue'};
  if(common)return common;
  return cached?{...cached,kind:'catalogue'}:{months:[],period:'',source:''};
}
function seasonState(p){
  if(p.archived)return 'outside-season';
  const months=bloomInfo(p).months;
  return !months.length?'unknown-season':months.includes(previewMonth)?'expected':'outside-season';
}
function updateSeasonPanel(){
  el('season-toggle').setAttribute('aria-pressed',seasonActive&&!sceneActive);el('scene-toggle').setAttribute('aria-pressed',sceneActive);el('view').setAttribute('aria-pressed',mode==='view'&&!seasonActive);
  el('season-panel').hidden=!seasonActive;el('plant-filter').disabled=seasonActive;
  if(!seasonActive)return;
  const counts={expected:0,'outside-season':0,'unknown-season':0};
  const calendar=Array(12).fill(0);
  for(const p of listPlants()){counts[seasonState(p)]++;for(const m of bloomInfo(p).months)calendar[m-1]++;}
  const calendarEl=el('month-calendar');calendarEl.replaceChildren();const max=Math.max(1,...calendar);
  calendar.forEach((n,i)=>{const b=document.createElement('button'),bar=document.createElement('i');b.type='button';bar.className='month-bar';bar.style.height=(2+Math.round(n/max*23))+'px';b.append(bar);const label=document.createElement('span');label.textContent=monthNames[i];b.append(label);b.setAttribute('aria-label',monthNames[i]+': '+n+' expected planting records');b.setAttribute('title',monthNames[i]+': '+n);b.setAttribute('aria-pressed',i+1===previewMonth);b.onclick=()=>setPreviewMonth(i+1);calendarEl.append(b);});
  el('bloom-count').textContent=String(counts.expected);el('dormant-count').textContent=String(counts['outside-season']);el('unknown-count').textContent=String(counts['unknown-season']);
  el('season-status').textContent=bloomMessage;
}
function refreshBloom(){
  const request=++bloomRequest;
  const plants=data.plants.filter(p=>!p.archived&&!p.bloomMonths?.length&&(p.catalogueId||!COMMON_BLOOM.lookup(p)));
  if(!plants.length||!cloud){bloomMessage=cloud?'':'Common plant timing is built in. Other catalogue timing is available in the private app.';render();return;}
  bloomMessage='Looking up flowering timing…';render();
  const keys=new Map(plants.map(p=>[p.id,bloomKey(p)]));
  google.script.run.withSuccessHandler(raw=>{
    if(request!==bloomRequest||!seasonActive)return;
    let result;try{result=JSON.parse(raw);}catch{}
    if(!result?.ok||!Array.isArray(result.results)){bloomMessage=result?.code==='not_installed'?'Common estimates work now. Import Plant Catalogue for other taxa.':'Catalogue unavailable. Common estimates and manual months still work.';render();return;}
    for(const r of result.results)if(keys.has(r.id)&&Array.isArray(r.months)&&r.months.every(m=>Number.isInteger(m)&&m>=1&&m<=12))bloomCache.set(keys.get(r.id),r);
    bloomMessage='';render();
  }).withFailureHandler(()=>{if(request===bloomRequest&&seasonActive){bloomMessage='Could not load catalogue timing. Common estimates and manual months still work.';render();}}).lookupFloweringJson(JSON.stringify(plants.map(p=>({id:p.id,name:p.name,catalogueId:p.catalogueId}))));
}
function setPreviewMonth(m){
  previewMonth=((m-1+12)%12)+1;el('season-month').value=String(previewMonth);render();
}
el('season-toggle').onclick=()=>{
  if(!cloudReady)return;
  if(seasonActive&&!sceneActive){setMode('view');return;}
  if(sceneActive){sceneActive=false;scenePointers.clear();sceneDrag=null;render();return;}
  setMode('view');seasonActive=true;el('plant-filter').value='active';refreshBloom();
};
el('season-month').onchange=e=>setPreviewMonth(Number(e.target.value));
el('month-prev').onclick=()=>setPreviewMonth(previewMonth-1);
el('month-next').onclick=()=>setPreviewMonth(previewMonth+1);
function stopSeasonPlay(){if(seasonPlayTimer!==null){clearInterval(seasonPlayTimer);seasonPlayTimer=null;}el('season-play').textContent='▶ Play year';el('season-play').setAttribute('aria-pressed','false');}
el('season-play').onclick=()=>{
  if(seasonPlayTimer!==null){stopSeasonPlay();return;}if(!seasonActive)return;
  el('season-play').textContent='Ⅱ Pause';el('season-play').setAttribute('aria-pressed','true');
  seasonPlayTimer=setInterval(()=>setPreviewMonth(previewMonth+1),1500);
};
document.addEventListener?.('visibilitychange',()=>{if(document.hidden)stopSeasonPlay();});
el('scene-toggle').onclick=()=>{
  if(!cloudReady)return;
  if(sceneActive){sceneActive=false;scenePointers.clear();sceneDrag=null;render();return;}
  if(!seasonActive){setMode('view');seasonActive=true;sceneActive=true;el('plant-filter').value='active';refreshBloom();}
  else{sceneActive=true;draft=null;selected=null;nearby=null;render();}
};
const canvas3d=el('scene-canvas');
function sceneDimensions(){return [Math.max(1,canvas3d.clientWidth),Math.max(1,canvas3d.clientHeight)];}
function sceneProjection(){return Plantd3D.projector(...sceneDimensions(),sceneCamera,sceneModel?.fitHeight??0);}
function canvasPoint(clientX,clientY){const r=canvas3d.getBoundingClientRect?.()||{left:0,top:0};return {x:clientX-r.left,y:clientY-r.top};}
function paintScene(){
  if(!sceneActive||!sceneModel)return;
  sceneHits=[];
  const ok=Plantd3D.paint(canvas3d,sceneModel,sceneCamera,sceneHits);
  const scale=sceneModel.calibrated?'Calibrated ground':'Estimated ground scale';
  el('scene-zoom-level').value=String(sceneCamera.zoom);el('scene-zoom-readout').textContent=Number(sceneCamera.zoom.toFixed(1))+'×';
  el('scene-month-display').value=String(previewMonth);
  const count=sceneHits.filter(h=>h.rect).length;
  el('scene-tag-count').textContent=sceneCamera.labels==='off'?'Labels off':count+' labels'+(sceneCamera.labels==='smart'&&count<sceneHits.length?' · zoom for more':'');
  el('scene-note').textContent=ok?(scale+' · '+(scenePlantScale===1?'True plant scale':'Plants enlarged for clarity')+' · '+(scenePanning?'Drag to pan':'Drag to orbit')+' · Tap a tag to open plant'+(sceneModel.shown<sceneModel.total?' · Showing '+sceneModel.shown+' of '+sceneModel.total:'')+'.'):'3D canvas unavailable. Return to the 2D map.';
}
function setSceneExpanded(value){
  sceneExpanded=!!value&&sceneActive;el('scene-wrap').classList.toggle('expanded',sceneExpanded);document.body?.classList.toggle('scene-expanded',sceneExpanded);
  el('scene-expand').setAttribute('aria-pressed',String(sceneExpanded));el('scene-expand').textContent=sceneExpanded?'✕':'⛶';el('scene-expand').setAttribute('aria-label',sceneExpanded?'Exit expanded view':'Expand 3D view');
  if(sceneActive){paintScene();if(typeof requestAnimationFrame==='function')requestAnimationFrame(()=>paintScene());}
}
function renderScene(){
  el('scene-wrap').hidden=!sceneActive;map.style.visibility=sceneActive?'hidden':'';el('scene-wrap').parentElement?.classList.toggle('scene-mode',sceneActive);
  el('map-zoom').hidden=sceneActive;el('hint').hidden=sceneActive;
  if(!sceneActive){if(sceneExpanded)setSceneExpanded(false);sceneTap=null;return;}
  el('map-scale').hidden=true;sceneModel=Plantd3D.makeScene(data,listPlants(),plantPosition,bloomInfo,previewMonth,{plantScale:scenePlantScale});
  const tags=sceneModel.tags,signature=JSON.stringify(tags.map(t=>[t.id,t.name,t.quantity,t.location,t.variety]));
  if(signature!==sceneFocusKey){
    sceneFocusKey=signature;
    const select=el('scene-focus');select.replaceChildren();const empty=document.createElement('option');empty.value='';empty.textContent='Find plant…';select.append(empty);
    for(const t of [...tags].sort((a,b)=>a.name.localeCompare(b.name))){const opt=document.createElement('option');opt.value=t.id;opt.textContent=t.name+(t.variety?' · '+t.variety:'')+(t.quantity>1?' ×'+t.quantity:'')+' — '+t.location;select.append(opt);}
    if(!tags.some(t=>t.id===sceneCamera.selectedId))sceneCamera.selectedId=null;
  }
  el('scene-focus').value=sceneCamera.selectedId||'';paintScene();
}
function focusOffset(dx,dy){
  // Keep the previously projected world point under the moving finger or cursor.
  const projection=sceneProjection(),[w,h]=sceneDimensions(),a=projection.unproject(w*.5,h*.53),b=projection.unproject(w*.5+dx,h*.53+dy);
  sceneCamera.focusX-=b[0]-a[0];sceneCamera.focusY-=b[1]-a[1];
}
function zoomScene(factor,point=null,previousPoint=point){
  const before=sceneProjection(),[w,h]=sceneDimensions(),p=point||{x:w*.5,y:h*.53},old=previousPoint||p;
  const a=before.unproject(old.x,old.y,sceneCamera.focusZ??0);
  sceneCamera.zoom=Math.max(.6,Math.min(25,sceneCamera.zoom*factor));
  const b=sceneProjection().unproject(p.x,p.y,sceneCamera.focusZ??0);
  sceneCamera.focusX+=a[0]-b[0];sceneCamera.focusY+=a[1]-b[1];
}
function adjustCamera(dyaw,dpitch,factor=1){sceneCamera.yaw+=dyaw;sceneCamera.pitch=Math.max(.24,Math.min(1.48,sceneCamera.pitch+dpitch));if(factor!==1)zoomScene(factor);paintScene();}
el('scene-left').onclick=()=>adjustCamera(-Math.PI/12,0);el('scene-right').onclick=()=>adjustCamera(Math.PI/12,0);
el('scene-high').onclick=()=>adjustCamera(0,.15);el('scene-low').onclick=()=>adjustCamera(0,-.15);
el('scene-in').onclick=()=>adjustCamera(0,0,1.35);el('scene-out').onclick=()=>adjustCamera(0,0,1/1.35);
el('scene-fit').onclick=()=>{Object.assign(sceneCamera,{yaw:-.55,pitch:.75,zoom:1,focusX:450,focusY:330,focusZ:null,selectedId:null});el('scene-focus').value='';paintScene();};
el('scene-pan').onclick=()=>{scenePanning=!scenePanning;el('scene-pan').setAttribute('aria-pressed',String(scenePanning));canvas3d.style.cursor=scenePanning?'move':'grab';paintScene();};
el('scene-expand').onclick=()=>setSceneExpanded(!sceneExpanded);
document.addEventListener?.('keydown',e=>{if(e.key==='Escape'&&sceneExpanded)setSceneExpanded(false);});
el('scene-label-mode').value=sceneCamera.labels;el('scene-label-mode').onchange=e=>{sceneCamera.labels=e.target.value;rememberScenePreferences();paintScene();};
el('scene-plant-scale').value=String(scenePlantScale);el('scene-plant-scale').onchange=e=>{scenePlantScale=Number(e.target.value);rememberScenePreferences();renderScene();};
el('scene-zoom-level').oninput=e=>{zoomScene(Number(e.target.value)/sceneCamera.zoom);paintScene();};
el('scene-prev-month').onclick=()=>setPreviewMonth(previewMonth-1);
el('scene-next-month').onclick=()=>setPreviewMonth(previewMonth+1);
el('scene-month-display').onchange=e=>setPreviewMonth(Number(e.target.value));
function focusScenePlant(id){
  const tag=sceneModel?.tags.find(t=>t.id===id);if(!tag){sceneCamera.selectedId=null;paintScene();return;}
  sceneCamera.selectedId=id;sceneCamera.focusX=tag.point[0];sceneCamera.focusY=tag.point[1];sceneCamera.focusZ=(tag.point[2]+tag.ground[2])/2;
  sceneCamera.zoom=Math.max(2.5,Math.min(25,1150/Math.max(45,tag.height*5)));paintScene();
}
el('scene-focus').onchange=e=>focusScenePlant(e.target.value);
function scenePair(){const [a,b]=scenePointers.values();return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};}
canvas3d.addEventListener('pointerdown',e=>{
  if(!sceneActive||e.button!==0||scenePointers.size>=2)return;
  const p=canvasPoint(e.clientX,e.clientY);scenePointers.set(e.pointerId,p);
  sceneDrag=scenePointers.size===2?scenePair():p;
  sceneTap=scenePointers.size===1?{id:e.pointerId,x:p.x,y:p.y}:null;
  canvas3d.setPointerCapture(e.pointerId);
});
canvas3d.addEventListener('pointermove',e=>{
  if(!sceneDrag||!scenePointers.has(e.pointerId))return;
  const p=canvasPoint(e.clientX,e.clientY);scenePointers.set(e.pointerId,p);
  if(sceneTap&&Math.hypot(p.x-sceneTap.x,p.y-sceneTap.y)>6)sceneTap=null;
  if(scenePointers.size===2){const now=scenePair();zoomScene(now.d/sceneDrag.d,now,sceneDrag);sceneDrag=now;paintScene();return;}
  if(sceneTap)return; // Tiny movements are taps, not accidental orbit.
  const dx=p.x-sceneDrag.x,dy=p.y-sceneDrag.y;sceneDrag=p;
  if(scenePanning||e.shiftKey){focusOffset(dx,dy);paintScene();}else adjustCamera(dx*.008,-dy*.006);
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas3d.addEventListener(type,e=>{
  if(!scenePointers.delete(e.pointerId))return;
  if(type==='pointerup'&&sceneTap?.id===e.pointerId&&scenePointers.size===0){
    const p=canvasPoint(e.clientX,e.clientY);
    if(Math.hypot(p.x-sceneTap.x,p.y-sceneTap.y)<=6){
      const id=Plantd3D.hitTest(sceneHits,p.x,p.y);if(id){sceneCamera.selectedId=id;if(sceneExpanded)setSceneExpanded(false);openPlant(id,true);}
    }
  }
  sceneTap=null;sceneDrag=scenePointers.size===1?[...scenePointers.values()][0]:null;
});
canvas3d.addEventListener('wheel',e=>{e.preventDefault();zoomScene(e.deltaY<0?1.22:1/1.22,canvasPoint(e.clientX,e.clientY));paintScene();},{passive:false});


// Select a tiny container without inflating its physical footprint.
function nearPot(p,pixels=8){
  let closest=null,best=Infinity;
  for(const f of data.features){
    if(f.type!=='pot')continue;
    const d=Math.hypot(p.x-f.x,p.y-f.y);
    if(d<=Math.max(f.r,pixels*mapScale())&&d<best){closest=f;best=d;}
  }
  return closest;
}
function render(){
  map.replaceChildren();setView();
  el('map-label-toggle').setAttribute('aria-pressed',showLabels);
  el('map-label-toggle').textContent=showLabels?'Hide names':'Show names';
  svg('rect',{x:0,y:0,width:900,height:660,rx:8,fill:'#e7eddf',stroke:'#aebda4','stroke-width':2});
  const layer=f=>f.type==='boundary'?0:f.type==='pot'?2:1;
  for(const f of [...data.features].sort((a,b)=>layer(a)-layer(b))){
    const [label,fill,stroke]=types[f.type], attrs={fill,stroke,'stroke-width':f.type==='pot'?Math.min(1.3,f.r*.28):2,'data-id':f.id,class:'feature'+(f.type==='pot'?' pot-feature':'')+(f.id===selected?' selected':'')};
    const n=f.type==='pot'?svg('circle',{...attrs,cx:f.x,cy:f.y,r:f.r}):svg('polygon',{...attrs,points:f.points.map(p=>p.join(',')).join(' ')});
    svg('title',{},n).textContent=f.name;
    if(f.type==='pot'){
      svg('circle',{cx:f.x,cy:f.y,r:f.r*.63,fill:'#79996c','pointer-events':'none'});
      if(f.id===selected)svg('circle',{cx:f.x,cy:f.y,r:Math.max(f.r+2,8*mapScale()),fill:'none',stroke:'#2f7b62','stroke-width':1.5,'stroke-dasharray':'3 2','vector-effect':'non-scaling-stroke','pointer-events':'none'});
    }
    const [x,y]=center(f);
    if(selected===f.id||(showLabels&&f.type!=='boundary'&&(f.type!=='pot'||v.w<780))){svg('text',{x,y:f.type==='pot'?y+f.r+15:y+5,class:'map-label','font-size':f.type==='pot'?12:16}).textContent=f.name;}
    if(mode==='edit'&&selected===f.id&&f.type!=='pot')f.points.forEach((p,i)=>svg('circle',{cx:p[0],cy:p[1],r:Math.max(4,v.w/100),class:'handle','data-id':f.id,'data-vertex':i}));
  }
  renderMarkers();
  if(mode==='measure'&&measurePoints.length){for(const [x,y] of measurePoints)svg('circle',{cx:x,cy:y,r:5*mapScale(),fill:'#fff',stroke:'#315e46','stroke-width':2*mapScale(),'pointer-events':'none'});if(measurePoints.length===2)svg('polyline',{points:measurePoints.map(p=>p.join(',')).join(' '),stroke:'#315e46','stroke-width':2*mapScale(),'stroke-dasharray':'5 3',fill:'none','pointer-events':'none'});}
  if(drawing){svg('polyline',{points:drawing.points.map(p=>p.join(',')).join(' '),fill:'none',stroke:'#2f7b62','stroke-width':3,'stroke-dasharray':'7 4'});drawing.points.forEach(p=>svg('circle',{cx:p[0],cy:p[1],r:5,fill:'#fff',stroke:'#2f7b62','stroke-width':2}));}
  const f=data.features.find(x=>x.id===selected);el('selection').replaceChildren();
  const h=document.createElement('h2');h.textContent=f?types[f.type][0]:'Garden features';el('selection').append(h);
  const p=document.createElement('p');p.textContent=f?f.name:'Select a bed, pot or building on the map.';el('selection').append(p);
  if(f&&data.scaleFtPerUnit){const measure=document.createElement('p');measure.textContent=featureMeasure(f);el('selection').append(measure);}
  el('selected-tools').hidden=!(mode==='edit'&&f&&!drawing);if(f&&document.activeElement!==el('feature-name'))el('feature-name').value=f.name;
  el('pot-size-tools').hidden=!(mode==='edit'&&f?.type==='pot'&&!drawing);
  el('feature-height-tools').hidden=!(mode==='edit'&&f&&['house','raised','deck','pot'].includes(f.type)&&!drawing);
  if(f&&document.activeElement!==el('feature-height'))el('feature-height').value=String(f.heightFt??'');
  if(f?.type==='pot'){
    el('pot-size').max=String(Math.max(24,Math.ceil(f.r)));
    el('pot-size').value=String(f.r);
  }
  document.querySelector('.edit-only').hidden=mode!=='edit';el('draw-actions').hidden=!drawing;
  el('hint').textContent=mode==='measure'?'Tap two points a known distance apart.':seasonActive?'Choose a month to see expected flowering.':mode==='place'||mode==='move'?'Tap the desired planting location. Drag to pan.':drawing?'Tap the outline points, then Finish outline.':mode==='edit'?'Select and drag a feature; adjust pot size or bed handles.':'Drag the map to pan. Select a feature to view it.';
  map.classList.toggle('editing',mode==='edit');map.classList.toggle('drawing',!!drawing);map.classList.toggle('placing',mode==='place'||mode==='move');
  updatePlantPanel();updateSeasonPanel();renderScene();
  el('undo').disabled=!cloudReady||!history.length;
}
function setMode(m){
  if(m!=='view'&&!cloudReady)return;
  mode=m;touches.clear();pinch=null;drag=null;sceneActive=false;sceneDrag=null;scenePointers.clear();stopSeasonPlay();seasonActive=false;++bloomRequest;measurePoints=[];drawing=null;draft=null;nearby=null;selected=null;
  el('view').setAttribute('aria-pressed',m==='view');el('edit').setAttribute('aria-pressed',m==='edit');render();
}
el('view').onclick=()=>setMode('view');el('edit').onclick=()=>setMode('edit');
el('map-label-toggle').onclick=()=>{el('map-options').open=false;showLabels=!showLabels;try{localStorage.setItem(LABEL_KEY,String(showLabels));}catch{}render();};
el('add-plant').onclick=()=>{if(!cloudReady)return;if(mode==='place'||mode==='move'){setMode('view');return;}setMode('place');map.scrollIntoView({block:'nearest'});};
map.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch'&&['view','place','move','measure'].includes(mode)){
    touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(touches.size===2){
      const [a,b]=[...touches.values()],mid={clientX:(a.x+b.x)/2,clientY:(a.y+b.y)/2};
      pinch={distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),anchor:coord(mid),view:{...v},mid};
      drag=null;map.setPointerCapture(e.pointerId);return;
    }
    if(touches.size>2||pinch)return;
  }
  if(e.button!==0||drag)return;
  const p=coord(e),id=e.target.dataset.id;
  const marker=e.target.closest('[data-marker]');
  if(['view','place','move','measure'].includes(mode)){
    const f=data.features.find(x=>x.id===id),feature=nearPot(p)||f;
    drag={pointer:e.pointerId,pan:true,place:mode==='place'||mode==='move',measure:mode==='measure',tap:mode==='view',marker:marker?.dataset.marker,feature:feature?.id,start:[p.x,p.y],client:[e.clientX,e.clientY],view:{...v}};
    map.setPointerCapture(e.pointerId);return;
  }
  if(drawing){if(drawing.points.length>=500){el('hint').textContent='Maximum outline points reached. Finish or cancel.';return;}drawing.points.push([p.x,p.y]);render();return;}
  let f=data.features.find(x=>x.id===id);
  if(e.target.dataset.vertex===undefined&&f?.type!=='pot')f=nearPot(p)||f;
  if(f){selected=f.id;draft=null;nearby=null;
    if(mode==='edit'){drag={pointer:e.pointerId,id:f.id,vertex:e.target.dataset.vertex,start:[p.x,p.y],original:clone(f),plantOriginals:data.plants.filter(q=>q.featureId===f.id).map(clone),changed:false};map.setPointerCapture(e.pointerId);}
    render();return;
  }
  selected=null;drag={pointer:e.pointerId,pan:true,start:[p.x,p.y],client:[e.clientX,e.clientY],view:{...v}};map.setPointerCapture(e.pointerId);render();
});
map.addEventListener('pointermove',e=>{
  if(touches.has(e.pointerId))touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pinch){
    if(touches.size!==2)return;
    const [a,b]=[...touches.values()],mid={clientX:(a.x+b.x)/2,clientY:(a.y+b.y)/2},current=Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));
    const w=Math.max(150,Math.min(1500,pinch.view.w*pinch.distance/current)),h=w*660/900;
    // First scale about the original midpoint, then move the map anchor under today's midpoint.
    v={x:pinch.anchor.x+(pinch.view.x-pinch.anchor.x)*w/pinch.view.w,y:pinch.anchor.y+(pinch.view.y-pinch.anchor.y)*h/pinch.view.h,w,h};
    setView();const now=coord(mid);v.x+=pinch.anchor.x-now.x;v.y+=pinch.anchor.y-now.y;render();return;
  }
  if(!drag||drag.pointer!==e.pointerId)return;
  if(drag.pan){if((drag.place||drag.measure||drag.tap)&&Math.hypot(e.clientX-drag.client[0],e.clientY-drag.client[1])<8&&!drag.moved)return;drag.moved=true;const inv=map.getScreenCTM().inverse(), dx=e.clientX-drag.client[0],dy=e.clientY-drag.client[1];v.x=drag.view.x-dx*inv.a-dy*inv.c;v.y=drag.view.y-dx*inv.b-dy*inv.d;setView();return;}
  const p=coord(e),f=data.features.find(x=>x.id===drag.id);if(!f)return;const dx=p.x-drag.start[0],dy=p.y-drag.start[1],o=drag.original;if(!drag.changed){if(Math.hypot(dx,dy)<.5)return;snap();drag.changed=true;}
  if(f.type==='pot'){f.x=o.x+dx;f.y=o.y+dy;}else if(drag.vertex!==undefined){const i=Number(drag.vertex);f.points=o.points.map((q,j)=>j===i?[q[0]+dx,q[1]+dy]:q);const [ox,oy]=center(o),[nx,ny]=center(f);for(const old of drag.plantOriginals){const plant=data.plants.find(q=>q.id===old.id);plant.x=old.x+ox-nx;plant.y=old.y+oy-ny;}}else f.points=o.points.map(q=>[q[0]+dx,q[1]+dy]);render();
});
function end(e){
  if(touches.has(e.pointerId))touches.delete(e.pointerId);
  if(pinch){if(!touches.size)pinch=null;return;}
  if(!drag||drag.pointer!==e.pointerId)return;
  const d=drag;drag=null;
  if(!d.moved&&e.type==='pointerup'){
    if(d.place){placePlant(coord(e));return;}
    if(d.measure){measurePoint(coord(e));return;}
    if(d.tap){
      if(d.marker!==undefined){const ids=clusterMap.get(d.marker)||[];if(ids.length===1){openPlant(ids[0]);return;}nearby=ids;draft=null;selected=null;render();scrollPanel();return;}
      selected=d.feature||null;draft=null;nearby=null;
    }
  }
  if(!d.pan&&d.changed){if(valid(data))persist();else{data=history.pop();status('Move exceeds the garden limits.');}}
  render();
}
map.addEventListener('pointerup',end);map.addEventListener('pointercancel',end);map.addEventListener('lostpointercapture',end);
function zoom(factor,point={x:v.x+v.w/2,y:v.y+v.h/2}){const w=Math.max(150,Math.min(1500,v.w*factor)),h=w*660/900;v={x:point.x+(v.x-point.x)*w/v.w,y:point.y+(v.y-point.y)*h/v.h,w,h};render();}
el('plus').onclick=()=>zoom(.8);el('minus').onclick=()=>zoom(1.25);el('fit').onclick=()=>{v={x:0,y:0,w:900,h:660};render();};
map.addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY<0?.9:1.1,coord(e));},{passive:false});
function uid(){return globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);}
document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{
  if(data.features.length>=2000){status('Maximum feature count reached.');return;}const type=b.dataset.add;selected=null;
  if(type==='pot'){snap();const f={id:uid(),type,name:'New pot',x:v.x+v.w/2,y:v.y+v.h/2,r:DEFAULT_POT_RADIUS};data.features.push(f);selected=f.id;persist();render();return;}
  drawing={type,points:[]};render();
});
el('finish').onclick=()=>{if(!drawing||drawing.points.length<3){el('hint').textContent='Choose at least three outline points.';return;}snap();const f={id:uid(),type:drawing.type,name:'New '+types[drawing.type][0].toLowerCase(),points:drawing.points};data.features.push(f);selected=f.id;drawing=null;persist();render();};
el('cancel').onclick=()=>{drawing=null;render();};
el('feature-name').onchange=e=>{const f=data.features.find(x=>x.id===selected);if(f&&e.target.value.trim()){snap();f.name=e.target.value.trim();persist();render();}else render();};
el('feature-height').onchange=e=>{
  const f=data.features.find(f=>f.id===selected);if(!cloudReady||mode!=='edit'||!f||!['house','raised','deck','pot'].includes(f.type))return;
  const value=String(e.target.value).trim(),next=clone(data),feature=next.features.find(q=>q.id===f.id);
  if(value==='')delete feature.heightFt;else feature.heightFt=Number(value);
  if(!valid(next)){status('Enter a height between 0.05 and 300 feet.');render();return;}
  snap();data=normalizeGarden(next);persist();render();
};
function resizePot(radius){
  const f=data.features.find(x=>x.id===selected);
  if(!cloudReady||mode!=='edit'||f?.type!=='pot'||!Number.isFinite(radius)||radius<1||radius>20000||radius===f.r)return;
  const next=clone(data),pot=next.features.find(x=>x.id===f.id),factor=radius/pot.r;
  pot.r=radius;
  for(const plant of next.plants.filter(p=>p.featureId===pot.id)){plant.x*=factor;plant.y*=factor;}
  if(!valid(next)){status('Pot size exceeds garden limits.');render();return;}
  snap();data=normalizeGarden(next);persist();render();
}
el('pot-size').onchange=e=>resizePot(Number(e.target.value));
el('pot-small').onclick=()=>resizePot(2);
el('pot-medium').onclick=()=>resizePot(3);
el('pot-large').onclick=()=>resizePot(6);
el('delete').onclick=()=>{if(!selected||!confirm('Remove this feature? Its plants will stay in their current map positions. You can undo the change.'))return;snap();for(const p of data.plants.filter(p=>p.featureId===selected)){const [x,y]=plantPosition(p);p.x=x;p.y=y;p.featureId=null;}data.features=data.features.filter(f=>f.id!==selected);selected=null;persist();render();};
el('undo').onclick=()=>{el('map-options').open=false;sceneActive=false;stopSeasonPlay();seasonActive=false;++bloomRequest;if(!cloudReady||!history.length)return;data=history.pop();selected=null;drawing=null;draft=null;nearby=null;mode='view';el('view').setAttribute('aria-pressed','true');el('edit').setAttribute('aria-pressed','false');persist();render();};
el('blank').onclick=()=>{sceneActive=false;stopSeasonPlay();seasonActive=false;++bloomRequest;if(!cloudReady||!confirm('Start a blank garden? This removes all plants and layout features. Export a backup first if needed.'))return;snap();data={version:2,features:[],plants:[]};selected=null;drawing=null;draft=null;nearby=null;persist();render();};
el('reset').onclick=()=>{sceneActive=false;stopSeasonPlay();seasonActive=false;++bloomRequest;if(!cloudReady)return;if(!confirm('Replace your current garden (including plantings) with the fictional sample? Export a backup first if needed.'))return;snap();data=sample();selected=null;drawing=null;draft=null;nearby=null;persist();render();};
el('export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='plantd-garden.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
el('import').onchange=async e=>{if(!cloudReady){e.target.value='';return;}try{const file=e.target.files[0];if(!file)return;if(file.size>2000000)throw Error('Too large');const d=JSON.parse(await file.text());if(!valid(d))throw Error('Invalid garden');if(confirm('Replace the current garden (including plants) with the backup?')){snap();sceneActive=false;stopSeasonPlay();seasonActive=false;++bloomRequest;data=normalizeGarden(d);selected=null;drawing=null;draft=null;nearby=null;persist();render();}}catch{el('save-status').textContent='Could not restore: invalid garden file';}finally{e.target.value='';}};
// A small built-in catalogue. Custom entries and previous plantings work without internet APIs.
const icons={flower:['🌸','Flower'],bulb:['🧅','Onion / bulb'],garlic:['🧄','Garlic'],tomato:['🍅','Tomato'],pepper:['🌶️','Pepper'],leaf:['🥬','Leafy vegetable'],root:['🥕','Root crop'],pea:['🫛','Pea'],bean:['🫘','Bean'],squash:['🎃','Squash / cucumber'],herb:['🌿','Herb'],berry:['🫐','Berry'],fruit:['🍎','Fruit'],tree:['🌳','Tree'],shrub:['🌿','Shrub'],grass:['🌾','Grass'],other:['🌱','Other plant']};
const catalogue=Object.entries({
  flower:'Allium flower|Aster|Begonia|Black-eyed Susan|Clematis|Coneflower (Echinacea)|Cosmos|Crocus|Daffodil (Narcissus)|Dahlia|Daylily (Hemerocallis)|Delphinium|Foxglove (Digitalis)|Geranium|Gladiolus|Hellebore|Hibiscus|Hosta|Hydrangea|Iris|Lily (Lilium)|Lily of the valley|Marigold|Morning glory|Pansy|Peony (Paeonia)|Petunia|Phlox|Poppy|Rose (Rosa)|Salvia|Snapdragon|Snowdrop (Galanthus)|Sunflower|Sweet pea|Tulip (Tulipa)|Zinnia',
  bulb:'Onion (Allium cepa)|Shallot|Leek|Spring onion|Scallion|Chives',
  garlic:'Garlic (Allium sativum)',
  tomato:'Tomato (Solanum lycopersicum)|Cherry tomato|Roma tomato',
  pepper:'Bell pepper|Chili pepper|Jalapeño|Sweet pepper',
  leaf:'Arugula|Bok choy|Broccoli|Brussels sprouts|Cabbage|Cauliflower|Collard greens|Kale|Lettuce|Romaine|Spinach|Swiss chard',
  root:'Beet (Beta vulgaris)|Carrot (Daucus carota)|Parsnip|Potato|Radish|Rutabaga|Sweet potato|Turnip',
  pea:'Garden pea|Snap pea|Snow pea',bean:'Bush bean|Green bean|Pole bean|Runner bean',
  squash:'Cucumber|Butternut squash|Pumpkin|Summer squash|Zucchini|Acorn squash',
  herb:'Basil|Cilantro (Coriander)|Dill|Fennel|Lavender|Lemon balm|Mint|Oregano|Parsley|Rosemary|Sage|Thyme',
  berry:'Blueberry|Blackberry|Gooseberry|Raspberry|Strawberry (Fragaria)',
  fruit:'Apple|Apricot|Cherry|Fig|Grape|Melon|Peach|Pear|Plum|Watermelon',
  tree:'Alder|American beech|American elm|American linden|Arborvitae|Ash|Aspen|Bald cypress|Birch|Black walnut|Blue spruce|Buckeye|Catalpa|Cedar|Cedar of Lebanon|Coast redwood (Sequoia sempervirens)|Cottonwood|Crabapple|Dawn redwood (Metasequoia glyptostroboides)|Dogwood|Douglas fir|Eastern hemlock|Eastern red cedar|Elm|European beech|Fir|Giant sequoia (Sequoiadendron giganteum)|Ginkgo|Golden chain tree|Hackberry|Hawthorn|Hazel|Hemlock|Hickory|Honey locust|Horse chestnut|Japanese maple|Japanese snowbell|Katsura|Larch|Linden|Magnolia (Magnolia)|Maple|Mountain ash|Norway maple|Norway spruce|Oak|Paper birch|Pine|Poplar|Red maple|Redbud|Redwood|River birch|Saucer magnolia|Serviceberry|Silver maple|Southern magnolia|Spruce|Star magnolia|Sugar maple|Sweetbay magnolia|Sweetgum|Sycamore|Tulip tree|Weeping willow|White oak|White pine|Willow|Yew',
  shrub:'Azalea|Barberry|Beautyberry|Boxwood|Burning bush|Butterfly bush|Buttonbush|Chokeberry|Cotoneaster|Deutzia|Elderberry|Euonymus|Forsythia|Fothergilla|Holly|Juniper|Lilac|Mock orange|Ninebark|Potentilla|Privet|Rhododendron|Rose of Sharon|Smokebush|Spirea|Summersweet|Viburnum|Weigela|Winterberry|Witch hazel',
  grass:'Fescue|Fountain grass|Ornamental grass|Switchgrass',
  other:'Asparagus|Celery|Corn|Eggplant|Okra|Rhubarb'
}).flatMap(([category,names])=>names.split('|').map(full=>({name:full.split(' (')[0],full,category})));
const colorHex={yellow:'#f4c542',pink:'#e77fa9',white:'#fff',purple:'#9a6bc4',red:'#d95555',orange:'#ee9a43',blue:'#7297dc'};
for(const [value,[icon,label]] of Object.entries(icons)){const o=document.createElement('option');o.value=value;o.textContent=icon+' '+label;el('plant-category').append(o);}
function today(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
function plantPosition(p){const f=data.features.find(f=>f.id===p.featureId);const [x,y]=f?center(f):[0,0];return [x+p.x,y+p.y];}
function locationName(p){return data.features.find(f=>f.id===p.featureId)?.name||'Free map location';}
function containsPoint(f,p){
  if(f.type==='pot')return Math.hypot(p.x-f.x,p.y-f.y)<=f.r;
  let inside=false;for(let i=0,j=f.points.length-1;i<f.points.length;j=i++){
    const [a,b]=f.points[i],[c,d]=f.points[j];if((b>p.y)!==(d>p.y)&&p.x<(c-a)*(p.y-b)/(d-b)+a)inside=!inside;
  }return inside;
}
function locationAt(p){
  const pot=nearPot(p,6);
  // On a small screen, a near tap snaps to a pot's center rather than missing it.
  if(pot&&!containsPoint(pot,p))return {featureId:pot.id,x:0,y:0};
  const f=pot||[...data.features].reverse().find(f=>['raised','bed'].includes(f.type)&&containsPoint(f,p));
  const [x,y]=f?center(f):[0,0];return {featureId:f?.id||null,x:Math.round((p.x-x)*100)/100,y:Math.round((p.y-y)*100)/100};
}
function scrollPanel(){if(window.innerWidth<=720&&!draft)el('plant-panel').scrollIntoView({block:'start',behavior:'smooth'});}
function listPlants(){
  const filter=seasonActive?'active':el('plant-filter').value,q=el('plant-search').value.trim().toLowerCase();
  return data.plants.filter(p=>(filter==='all'||(filter==='archived'?!!p.archived:!p.archived))&&
    (!q||[p.name,p.scientificName||'',p.variety,p.notes,locationName(p)].some(s=>s.toLowerCase().includes(q))));
}
function renderMarkers(){
  clusterMap=new Map();
  const scale=mapScale();
  const size=Math.max(5,Math.min(75,scale*32)), step=size*1.14;
  // Group overlapping markers in nearby screen-space buckets; selected records stay individually visible.
  const bins=new Map(),groups=[];
  for(const p of listPlants()){
    const [x,y]=plantPosition(p);
    if(x<v.x-size||x>v.x+v.w+size||y<v.y-size||y>v.y+v.h+size)continue;
    const chosen=draft?.id===p.id;
    let g;const bx=Math.floor(x/step),by=Math.floor(y/step);
    if(!chosen){for(let dx=-1;dx<=1&&!g;dx++)for(let dy=-1;dy<=1&&!g;dy++){const found=bins.get((bx+dx)+','+(by+dy));if(found&&Math.hypot(found.x-x,found.y-y)<step)g=found;}}
    if(g){g.items.push(p);}else{g={x,y,items:[p],chosen};groups.push(g);if(!chosen)bins.set(bx+','+by,g);}
  }
  groups.sort((a,b)=>Number(a.chosen)-Number(b.chosen));
  for(const g of groups){
    const {x,y,items,chosen}=g,p=items[0],key=String(clusterMap.size);clusterMap.set(key,items.map(p=>p.id));
    const states=seasonActive?items.map(seasonState):[],seasonClass=seasonActive?(states.includes('expected')?' expected':states.includes('unknown-season')?' unknown-season':' outside-season'):'';
    const group=svg('g',{transform:'translate('+x+' '+y+') scale('+size/32+')',class:'plant-marker'+(chosen?' chosen':'')+(items.every(p=>p.archived)?' archived':'')+seasonClass,'data-marker':key,'pointer-events':mode==='view'?'auto':'none'});
    svg('circle',{r:15,class:'marker-bg'},group);
    if(items.length>1){
      svg('circle',{r:12,fill:'#dbead7'},group);svg('text',{'text-anchor':'middle',y:4,'font-size':12,'font-weight':700,fill:'#315e46'},group).textContent=items.length;
    }else{
      if(p.category==='flower'&&p.color){for(let i=0;i<5;i++){let t=i*2*Math.PI/5;svg('circle',{cx:Math.cos(t)*6,cy:Math.sin(t)*6,r:5.5,fill:colorHex[p.color],stroke:'#987b52','stroke-width':.35},group);}svg('circle',{r:3.5,fill:'#e6b83e'},group);}
      else svg('text',{'text-anchor':'middle',y:7,'font-size':21},group).textContent=icons[p.category][0];
      if(p.quantity>1){const badge=p.quantity>99?'99+':String(p.quantity);svg('rect',{x:5,y:5,width:badge.length>2?25:19,height:16,rx:7,fill:'#315e46',stroke:'white','stroke-width':1},group);svg('text',{x:badge.length>2?17.5:14.5,y:16,'font-size':10,'text-anchor':'middle',fill:'white'},group).textContent=badge;}
    }
    svg('title',{},group).textContent=items.length>1?items.length+' planting records — tap to see list':p.name+(p.quantity>1?' × '+p.quantity:'');
  }
  if(draft&&!data.plants.some(p=>p.id===draft.id)&&mode==='view'){
    const [x,y]=plantPosition(draft);svg('circle',{cx:x,cy:y,r:size*.45,fill:'#fff8',stroke:'#315e46','stroke-width':size*.07,'stroke-dasharray':'5 3','pointer-events':'none'});
  }
}
function updatePlantPanel(){
  const formVisible=!!draft&&mode==='view';
  el('plant-form-wrap').hidden=!formVisible;el('plant-scrim').hidden=!formVisible;
  if(!formVisible)photoJournal.setPlant(null);
  el('plant-panel').hidden=mode==='edit';
  el('selection').hidden=(mode==='view'&&!selected)||mode==='place'||mode==='move';
  el('add-plant').textContent=mode==='place'||mode==='move'?'Cancel placement':'+ Plant';
  const list=el('plant-list'),all=listPlants(),plants=nearby?all.filter(p=>nearby.includes(p.id)):all;
  el('clear-nearby').hidden=!nearby;el('plant-count').textContent=plants.length+' record'+(plants.length===1?'':'s');
  list.replaceChildren();
  if(!plants.length){const p=document.createElement('p');p.textContent=data.plants.length?'No matching plantings.':'Tap + Plant, then a spot on the map.';list.append(p);}
  for(const p of plants){
    const button=document.createElement('button');button.type='button';if(draft?.id===p.id)button.setAttribute('aria-pressed','true');
    const icon=document.createElement('span');icon.className='list-icon';icon.textContent=icons[p.category][0];
    const body=document.createElement('span');body.textContent=p.name+(p.variety?' · '+p.variety:'')+(p.quantity>1?' × '+p.quantity:'');
    const growth=PlantdGrowth.info(p,today());
    const small=document.createElement('small');small.textContent=locationName(p)+' · '+growth.age+' · '+growth.stage+(seasonActive?' · '+({'expected':'Expected flowering','outside-season':'Outside expected season','unknown-season':'Timing unknown'}[seasonState(p)]):'');body.append(small);
    button.append(icon,body);button.onclick=()=>openPlant(p.id,true);list.append(button);
  }
}
el('plant-search').oninput=()=>{nearby=null;render();};
el('plant-filter').onchange=()=>{nearby=null;render();};
el('clear-nearby').onclick=()=>{nearby=null;render();};
let catalogueRequest=0;
function renderBloomForm(){
  if(!draft)return;
  const info=bloomInfo({...draft,name:el('plant-name').value.trim()}),out=el('bloom-month-buttons');out.replaceChildren();
  const months=info.months.map(m=>monthNames[m-1]).join(', ');
  const label=info.kind==='manual'?'Manual':info.kind==='common'?'Automatic Midwest estimate':'Catalogue timing';
  el('bloom-form-status').textContent=months?label+': '+months:'No flowering months known. Select months to override.';
  el('automatic-bloom').hidden=!months;el('automatic-bloom').textContent=months?'✿ '+label+': '+months:'';
  const source=el('bloom-source-link');source.hidden=!/^https:\/\/[^\s]+$/.test(info.source||'');if(!source.hidden)source.href=info.source;

  for(let m=1;m<=12;m++){
    const b=document.createElement('button');b.type='button';b.textContent=monthNames[m-1];b.setAttribute('aria-pressed',!!draft.bloomMonths?.includes(m));b.onclick=()=>{
      const selected=new Set(draft.bloomMonths||[]);if(selected.has(m))selected.delete(m);else selected.add(m);
      if(selected.size)draft.bloomMonths=[...selected].sort((a,b)=>a-b);else delete draft.bloomMonths;
      renderBloomForm();
    };out.append(b);
  }
}
el('bloom-auto').onclick=()=>{if(draft){delete draft.bloomMonths;renderBloomForm();}};
function stepQty(delta){const input=el('plant-qty');input.value=String(Math.max(1,Math.min(10000,(Number(input.value)||1)+delta)));}
el('qty-minus').onclick=()=>stepQty(-1);el('qty-plus').onclick=()=>stepQty(1);

function resetCatalogueUI(){
  ++catalogueRequest;el('catalogue-results').replaceChildren();el('catalogue-status').textContent='';
  el('catalogue-search').hidden=!cloud;el('catalogue-search').disabled=!cloudReady||el('plant-name').value.trim().length<2;
  el('catalogue-season').hidden=!draft?.catalogueId;el('catalogue-season').textContent=draft?.catalogueId?(draft.scientificName||'Catalogue plant')+' · Linked catalogue record':'';
}
function renderGrowthForm(){
  if(!draft)return;
  const info=PlantdGrowth.info({...draft,name:el('plant-name').value,category:el('plant-category').value,planted:el('plant-date').value,startType:el('plant-start').value||undefined},today());
  el('growth-age').textContent=info.age;el('growth-stage').textContent=info.stage;el('growth-detail').textContent=info.detail;
  const bar=el('growth-progress');bar.hidden=typeof info.progress!=='number';bar.value=info.progress??0;
  const link=el('growth-source');link.hidden=!info.source;if(info.source)link.href=info.source;
}
for(const id of ['plant-date','plant-start','plant-category'])el(id).onchange=renderGrowthForm;
function fillForm(){
  const existing=data.plants.some(p=>p.id===draft.id);
  el('plant-form-title').textContent=existing?'Edit planting':'New planting';
  for(const [id,key] of [['name','name'],['category','category'],['qty','quantity'],['date','planted'],['variety','variety'],['color','color'],['notes','notes']])el('plant-'+id).value=draft[key];
  el('plant-location').textContent='Location: '+locationName(draft);
  el('plant-start').value=draft.startType||'';renderGrowthForm();
  el('photo-panel').hidden=false;photoJournal.setPlant(existing?draft.id:null);
  el('plant-height').value=String(draft.heightFt??'');el('plant-spread').value=String(draft.spreadFt??'');
  el('plant-more').open=!!(draft.variety||draft.color||draft.notes||draft.planted!==today()||draft.heightFt||draft.spreadFt||draft.startType);
  el('bloom-override').open=!!draft.bloomMonths?.length;renderBloomForm();
  el('plant-edit-actions').hidden=!existing;
  el('archive-plant').textContent=draft.archived?'Restore to growing':'Archive';
  el('suggestions').replaceChildren();resetCatalogueUI();
}
function openPlant(id,focusMap=false){
  if(!cloudReady)return;
  const p=data.plants.find(p=>p.id===id);if(!p)return;
  stopSeasonPlay();draft=clone(p);mode='view';selected=null;nearby=null;
  if(focusMap){const [x,y]=plantPosition(p);if(x<v.x||x>v.x+v.w||y<v.y||y>v.y+v.h){v.x=x-v.w/2;v.y=y-v.h/2;}}
  fillForm();render();scrollPanel();
}
function placePlant(p){
  if(!cloudReady)return;
  // Limit new placements to the editable garden canvas, not the map's padding.
  if(p.x<0||p.y<0||p.x>900||p.y>660){el('hint').textContent='Choose a spot inside the garden map.';return;}
  const loc=locationAt(p),moving=mode==='move';
  if(!draft)draft={id:uid(),name:'',category:'other',quantity:1,planted:today(),archived:'',variety:'',color:'',notes:'',...loc};
  else Object.assign(draft,loc);
  mode='view';el('view').setAttribute('aria-pressed','true');el('edit').setAttribute('aria-pressed','false');
  if(moving){commitPlant(draft);return;}
  fillForm();chooseSuggestions();render();scrollPanel();el('plant-name').focus({preventScroll:true});
}
function currentPlant(){
  const out={...draft,name:el('plant-name').value.trim(),category:el('plant-category').value,quantity:Number(el('plant-qty').value),planted:el('plant-date').value,
    variety:el('plant-variety').value.trim(),color:el('plant-color').value,notes:el('plant-notes').value.trim()};
  for(const [id,field] of [['plant-height','heightFt'],['plant-spread','spreadFt']]){const raw=String(el(id).value).trim();if(raw==='')delete out[field];else out[field]=Number(raw);}
  if(el('plant-start').value)out.startType=el('plant-start').value;else delete out.startType;
  return out;
}
function chooseSuggestions(){
  const query=el('plant-name').value.trim().toLowerCase(),out=el('suggestions');out.replaceChildren();
  const recent=[...data.plants].reverse().map(p=>({name:p.name,full:p.name,category:p.category,catalogueId:p.catalogueId,scientificName:p.scientificName,bloomMonths:p.bloomMonths}));
  if(!query){const seen=new Set();for(const c of recent){if(seen.has(c.name.toLowerCase()))continue;seen.add(c.name.toLowerCase());const b=document.createElement('button');b.type='button';b.textContent=icons[c.category][0]+' '+c.name;b.onclick=()=>selectCataloguePlant(c);out.append(b);if(seen.size===4)break;}return;}
  const candidates=[...recent,...catalogue];
  const shortened=query.replace(/\s+(trees?|plants?)$/,'').trim();
  const matchesFound=candidates.filter(c=>c.full.toLowerCase().includes(query));
  const names=new Set(),matches=(matchesFound.length?matchesFound:candidates.filter(c=>shortened&&shortened!==query&&c.full.toLowerCase().includes(shortened))).filter(c=>{const k=c.name.toLowerCase();if(names.has(k))return false;names.add(k);return true;});
  matches.sort((a,b)=>Number(b.name.toLowerCase().startsWith(query))-Number(a.name.toLowerCase().startsWith(query)));
  const exact=matches.find(c=>c.name.toLowerCase()===query);if(exact)el('plant-category').value=exact.category;else if(draft&&el('plant-category').value==='other'){const profile=COMMON_BLOOM.lookup({name:query});if(profile)el('plant-category').value=profile.form==='tree'?'tree':profile.form==='shrub'?'shrub':'flower';}
  for(const c of matches.slice(0,5)){const b=document.createElement('button');b.type='button';b.textContent=icons[c.category][0]+' '+c.full;b.onclick=()=>selectCataloguePlant(c);out.append(b);}
}
function selectCataloguePlant(c){
  if(!draft)return;
  el('plant-name').value=c.name.trim().slice(0,80);el('plant-category').value=PLANT_CATEGORIES.includes(c.category)?c.category:'other';
  delete draft.catalogueId;delete draft.scientificName;delete draft.bloomMonths;
  if(c.bloomMonths?.length)draft.bloomMonths=[...c.bloomMonths];
  if(c.catalogueId){draft.catalogueId=c.catalogueId;draft.scientificName=c.scientificName||'';}
  el('suggestions').replaceChildren();resetCatalogueUI();
  if(c.bloom)bloomCache.set(bloomKey({...draft,name:el('plant-name').value}),{months:floweringMonths(c.bloom),period:c.bloom,source:c.bloomSource||''});renderBloomForm();
  renderGrowthForm();
  if(c.catalogueId){
    const lines=[c.scientificName||'Linked catalogue record'];
    if(c.bloom)lines.push('Flowering / reproductive period: '+c.bloom);
    if(c.height)lines.push('Mature height: '+c.height+' ft (source range)');
    if(Array.isArray(c.plantingWindows)&&c.plantingWindows.length){
      if(c.region)lines.push('Planting guidance: '+c.region);
      for(const w of c.plantingWindows)if(w&&w.action&&w.timing)lines.push(w.action+': '+w.timing);
    }
    if(!c.bloom&&!c.height&&!c.plantingWindows?.length)lines.push('No seasonal or height data available for this record.');
    el('catalogue-season').textContent=lines.join('\n');el('catalogue-season').hidden=false;
  }
}
el('plant-name').oninput=()=>{
  if(draft){delete draft.catalogueId;delete draft.scientificName;delete draft.bloomMonths;renderBloomForm();}
  resetCatalogueUI();chooseSuggestions();renderGrowthForm();
};
el('catalogue-search').onclick=()=>{
  const query=el('plant-name').value.trim();
  if(!cloud||!cloudReady||!draft||query.length<2)return;
  const token=++catalogueRequest,activeDraft=draft;
  const out=el('catalogue-results'),message=el('catalogue-status'),button=el('catalogue-search');
  out.replaceChildren();message.textContent='Searching catalogue…';button.disabled=true;
  const active=()=>draft===activeDraft&&token===catalogueRequest&&query===el('plant-name').value.trim();
  google.script.run.withSuccessHandler(raw=>{
    if(!active())return;button.disabled=false;
    let result;try{result=JSON.parse(raw);}catch{message.textContent='Catalogue response unreadable. Try again or enter a custom name.';return;}
    if(!result?.ok||!Array.isArray(result.results)){
      message.textContent=result?.code==='not_installed'?'Import the catalogue CSV into a sheet named Plant Catalogue.':'Catalogue unavailable. You can still save any custom name.';return;
    }
    message.textContent=result.count?'Showing '+result.results.length+' of '+result.count+' matches.':'No matches. Try a shorter name or enter a custom plant.';
    el('suggestions').replaceChildren();
    for(const c of result.results){
      if(!c.name||!c.catalogueId)continue;
      const b=document.createElement('button');b.type='button';b.textContent=(icons[c.category]||icons.other)[0]+' '+c.name;
      if(c.scientificName){const detail=document.createElement('small');detail.textContent=c.scientificName;b.append(detail);}
      b.onclick=()=>selectCataloguePlant(c);out.append(b);
    }
  }).withFailureHandler(()=>{
    if(!active())return;button.disabled=false;message.textContent='Catalogue search failed. Try again or enter a custom name.';
  }).searchCatalogueJson(query);
};
function commitPlant(p){
  if(!cloudReady)return;
  const next=clone(data),index=next.plants.findIndex(q=>q.id===p.id);if(index>=0)next.plants[index]=p;else next.plants.push(p);
  if(!valid(next)){status('Could not save planting — check name, quantity or garden size.');return;}
  snap();data=normalizeGarden(next);draft=null;nearby=null;mode='view';
  el('plant-search').value='';el('plant-filter').value=p.archived&&!seasonActive?'archived':'active';
  persist();render();if(seasonActive)refreshBloom();
}
el('plant-form').onsubmit=e=>{e.preventDefault();if(draft&&el('plant-form').reportValidity())commitPlant(currentPlant());};
el('cancel-plant').onclick=()=>{draft=null;mode='view';render();};
el('move-plant').onclick=()=>{if(!draft||!el('plant-form').reportValidity())return;draft=currentPlant();sceneActive=false;stopSeasonPlay();seasonActive=false;++bloomRequest;mode='move';render();map.scrollIntoView({block:'center',behavior:'smooth'});};
el('duplicate-plant').onclick=()=>{if(!draft||!el('plant-form').reportValidity())return;draft={...currentPlant(),id:uid(),archived:'',planted:today()};sceneActive=false;stopSeasonPlay();seasonActive=false;++bloomRequest;mode='place';render();map.scrollIntoView({block:'center',behavior:'smooth'});};
el('archive-plant').onclick=()=>{if(!draft||!el('plant-form').reportValidity())return;commitPlant({...currentPlant(),archived:draft.archived?'':today()});};
// Quote every field and prevent spreadsheet formula interpretation in exports.
function csvCell(v){let s=String(v??'');if(/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
el('export-csv').onclick=()=>{
  const rows=[['Plant','Variety','Quantity','Icon category','Flower color','Planted','Archived','Location','Notes','Map X','Map Y','Catalogue ID','Scientific name','Height (ft)','Spread (ft)','Manual flowering months','Planting method','Days since planting / at archive','Estimated stage'],...data.plants.map(p=>[p.name,p.variety,p.quantity,p.category,p.color,p.planted,p.archived,locationName(p),p.notes,...plantPosition(p),p.catalogueId||'',p.scientificName||'',p.heightFt??'',p.spreadFt??'',p.bloomMonths?.join(';')||'',p.startType||'',PlantdGrowth.info(p,today()).days??'',PlantdGrowth.info(p,today()).stage])];
  const url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='plantd-plantings.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};

let lastAgeDate=today();
function refreshPlantAges(){const date=today();if(date!==lastAgeDate){lastAgeDate=date;updatePlantPanel();if(draft)renderGrowthForm();}}
window.addEventListener('focus',refreshPlantAges);document.addEventListener?.('visibilitychange',refreshPlantAges);
if(typeof setInterval==='function')setInterval(refreshPlantAges,60000);
window.addEventListener('resize',()=>render());
render();
setCloudControls();
if(cloud)loadCloud();else status('Sample garden · Local only');
