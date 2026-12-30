'use strict';
// The demo is fictional. Never add an actual private property or garden record here.
const NS='http://www.w3.org/2000/svg', KEY='plantd.layout.demo.v1';
const sample=()=>({version:1,features:[
  {id:'home',type:'house',name:'Garden house',points:[[345,425],[665,425],[665,620],[345,620]]},
  {id:'path',type:'path',name:'Path',points:[[255,405],[345,405],[345,435],[255,435],[255,620],[225,620],[225,405]]},
  {id:'deck',type:'deck',name:'Terrace',points:[[345,345],[665,345],[665,425],[345,425]]},
  {id:'border1',type:'bed',name:'North flower border',points:[[30,25],[870,25],[870,95],[777,106],[670,81],[555,116],[441,85],[312,111],[190,79],[92,115],[30,90]]},
  {id:'border2',type:'bed',name:'Woodland border',points:[[30,155],[91,128],[112,224],[78,285],[124,355],[89,433],[102,520],[30,570]]},
  {id:'island',type:'bed',name:'Perennial island',points:[[137,180],[229,144],[304,181],[325,239],[276,274],[185,253]]},
  {id:'raised1',type:'raised',name:'Raised bed 1',points:[[665,160],[820,160],[820,222],[665,222]]},
  {id:'raised2',type:'raised',name:'Raised bed 2',points:[[665,245],[820,245],[820,307],[665,307]]},
  {id:'pot1',type:'pot',name:'Pot 1',x:380,y:375,r:18},
  {id:'pot2',type:'pot',name:'Pot 2',x:625,y:375,r:18}
]});
const types={bed:['Planting bed','#a5bd91','#79996c'],raised:['Raised bed','#c9ab80','#987c54'],pot:['Pot','#b98363','#946248'],deck:['Deck / patio','#d5c4a9','#b69f80'],house:['Building','#bfc9c7','#899c99'],path:['Path','#d6d6ca','#b6b8a8']};
const el=id=>document.getElementById(id), map=el('map'), clone=x=>JSON.parse(JSON.stringify(x));
function valid(d){return d&&d.version===1&&Array.isArray(d.features)&&d.features.length<=2000&&d.features.every(f=>f&&typeof f.id==='string'&&typeof f.name==='string'&&Object.hasOwn(types,f.type)&&(f.type==='pot'? [f.x,f.y,f.r].every(Number.isFinite)&&f.r>0:Array.isArray(f.points)&&f.points.length>=3&&f.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))))&&new Set(d.features.map(f=>f.id)).size===d.features.length;}
let data=sample();
try{const saved=JSON.parse(localStorage.getItem(KEY));if(valid(saved))data=saved;}catch{}
let mode='view',selected=null,drawing=null,drag=null,history=[],v={x:0,y:0,w:900,h:660};
function snap(){history.push(clone(data));if(history.length>40)history.shift();el('undo').disabled=false;}
function persist(){try{localStorage.setItem(KEY,JSON.stringify(data));el('save-status').textContent='Saved on this device';}catch{el('save-status').textContent='Not saved — export a backup';}}
function svg(tag,attrs={},parent=map){const n=document.createElementNS(NS,tag);for(const [k,val] of Object.entries(attrs))n.setAttribute(k,val);parent.append(n);return n;}
function setView(){map.setAttribute('viewBox',[v.x,v.y,v.w,v.h].join(' '));}
function coord(e){const p=map.createSVGPoint();p.x=e.clientX;p.y=e.clientY;return p.matrixTransform(map.getScreenCTM().inverse());}
function center(f){return f.type==='pot'?[f.x,f.y]:[0,1].map(i=>f.points.reduce((s,p)=>s+p[i],0)/f.points.length);}
function render(){
  map.replaceChildren();setView();
  svg('rect',{x:0,y:0,width:900,height:660,rx:8,fill:'#e7eddf',stroke:'#aebda4','stroke-width':2});
  for(const f of data.features){
    const [label,fill,stroke]=types[f.type], attrs={fill,stroke,'stroke-width':2,'data-id':f.id,class:'feature'+(f.id===selected?' selected':'')};
    const n=f.type==='pot'?svg('circle',{...attrs,cx:f.x,cy:f.y,r:f.r}):svg('polygon',{...attrs,points:f.points.map(p=>p.join(',')).join(' ')});
    svg('title',{},n).textContent=f.name;
    if(f.type==='pot')svg('circle',{cx:f.x,cy:f.y,r:f.r*.63,fill:'#79996c','pointer-events':'none'});
    const [x,y]=center(f);
    if(f.type!=='pot'||v.w<780){svg('text',{x,y:f.type==='pot'?y+f.r+15:y+5,class:'map-label','font-size':f.type==='pot'?12:16}).textContent=f.name;}
    if(mode==='edit'&&selected===f.id&&f.type!=='pot')f.points.forEach((p,i)=>svg('circle',{cx:p[0],cy:p[1],r:Math.max(4,v.w/100),class:'handle','data-id':f.id,'data-vertex':i}));
  }
  if(drawing){svg('polyline',{points:drawing.points.map(p=>p.join(',')).join(' '),fill:'none',stroke:'#2f7b62','stroke-width':3,'stroke-dasharray':'7 4'});drawing.points.forEach(p=>svg('circle',{cx:p[0],cy:p[1],r:5,fill:'#fff',stroke:'#2f7b62','stroke-width':2}));}
  const f=data.features.find(x=>x.id===selected);el('selection').replaceChildren();
  const h=document.createElement('h2');h.textContent=f?types[f.type][0]:'Garden features';el('selection').append(h);
  const p=document.createElement('p');p.textContent=f?f.name:'Select a bed, pot or building on the map.';el('selection').append(p);
  el('selected-tools').hidden=!(mode==='edit'&&f&&!drawing);if(f&&document.activeElement!==el('feature-name'))el('feature-name').value=f.name;
  document.querySelector('.edit-only').hidden=mode!=='edit';el('draw-actions').hidden=!drawing;
  el('hint').textContent=drawing?'Tap the outline points, then Finish outline.':mode==='edit'?'Select a feature; drag it or its white boundary handles.':'Drag the map to pan. Select a feature to view it.';
  map.classList.toggle('editing',mode==='edit');map.classList.toggle('drawing',!!drawing);
  el('undo').disabled=!history.length;
}
function setMode(m){mode=m;drawing=null;el('view').setAttribute('aria-pressed',m==='view');el('edit').setAttribute('aria-pressed',m==='edit');render();}
el('view').onclick=()=>setMode('view');el('edit').onclick=()=>setMode('edit');
map.addEventListener('pointerdown',e=>{
  if(e.button!==0||drag)return;
  const p=coord(e),id=e.target.dataset.id;
  if(drawing){drawing.points.push([p.x,p.y]);render();return;}
  const f=data.features.find(x=>x.id===id);
  if(f){selected=id;
    if(mode==='edit'){snap();drag={pointer:e.pointerId,id,vertex:e.target.dataset.vertex,start:[p.x,p.y],original:clone(f)};map.setPointerCapture(e.pointerId);}
    render();return;
  }
  selected=null;drag={pointer:e.pointerId,pan:true,start:[p.x,p.y],client:[e.clientX,e.clientY],view:{...v}};map.setPointerCapture(e.pointerId);render();
});
map.addEventListener('pointermove',e=>{
  if(!drag||drag.pointer!==e.pointerId)return;
  if(drag.pan){const inv=map.getScreenCTM().inverse(), dx=e.clientX-drag.client[0],dy=e.clientY-drag.client[1];v.x=drag.view.x-dx*inv.a-dy*inv.c;v.y=drag.view.y-dx*inv.b-dy*inv.d;setView();return;}
  const p=coord(e),f=data.features.find(x=>x.id===drag.id);if(!f)return;const dx=p.x-drag.start[0],dy=p.y-drag.start[1],o=drag.original;
  if(f.type==='pot'){f.x=o.x+dx;f.y=o.y+dy;}else if(drag.vertex!==undefined){const i=Number(drag.vertex);f.points=o.points.map((q,j)=>j===i?[q[0]+dx,q[1]+dy]:q);}else f.points=o.points.map(q=>[q[0]+dx,q[1]+dy]);render();
});
function end(e){if(!drag||drag.pointer!==e.pointerId)return;if(!drag.pan)persist();drag=null;render();}
map.addEventListener('pointerup',end);map.addEventListener('pointercancel',end);map.addEventListener('lostpointercapture',end);
function zoom(factor,point={x:v.x+v.w/2,y:v.y+v.h/2}){const w=Math.max(150,Math.min(1500,v.w*factor)),h=w*660/900;v={x:point.x+(v.x-point.x)*w/v.w,y:point.y+(v.y-point.y)*h/v.h,w,h};render();}
el('plus').onclick=()=>zoom(.8);el('minus').onclick=()=>zoom(1.25);el('fit').onclick=()=>{v={x:0,y:0,w:900,h:660};render();};
map.addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY<0?.9:1.1,coord(e));},{passive:false});
function uid(){return globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);}
document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{
  const type=b.dataset.add;selected=null;
  if(type==='pot'){snap();const f={id:uid(),type,name:'New pot',x:v.x+v.w/2,y:v.y+v.h/2,r:20};data.features.push(f);selected=f.id;persist();render();return;}
  drawing={type,points:[]};render();
});
el('finish').onclick=()=>{if(!drawing||drawing.points.length<3){el('hint').textContent='Choose at least three outline points.';return;}snap();const f={id:uid(),type:drawing.type,name:'New '+types[drawing.type][0].toLowerCase(),points:drawing.points};data.features.push(f);selected=f.id;drawing=null;persist();render();};
el('cancel').onclick=()=>{drawing=null;render();};
el('feature-name').onchange=e=>{const f=data.features.find(x=>x.id===selected);if(f&&e.target.value.trim()){snap();f.name=e.target.value.trim();persist();render();}else render();};
el('delete').onclick=()=>{if(!selected||!confirm('Remove this feature? You can undo the change.'))return;snap();data.features=data.features.filter(f=>f.id!==selected);selected=null;persist();render();};
el('undo').onclick=()=>{if(!history.length)return;data=history.pop();selected=null;drawing=null;persist();render();};
el('reset').onclick=()=>{if(!confirm('Replace your local layout with the fictional sample? Export a backup first if needed.'))return;snap();data=sample();selected=null;drawing=null;persist();render();};
el('export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='plantd-layout.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
el('import').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>2000000)throw Error('Too large');const d=JSON.parse(await file.text());if(!valid(d))throw Error('Invalid layout');if(confirm('Replace this browser’s layout with the backup?')){snap();data=d;selected=null;drawing=null;persist();render();}}catch{el('save-status').textContent='Could not restore: invalid layout file';}finally{e.target.value='';}};
render();
