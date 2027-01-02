// Shared browser / Apps Script validation and schema migration.
const PLANTD_BUILD='2027.01.01-DETAIL.1';
const MAX_FEATURES=2000, MAX_PLANTS=5000;
const FEATURE_TYPES=['bed','raised','pot','deck','house','path','boundary'];
const PLANT_CATEGORIES=['flower','bulb','garlic','tomato','pepper','leaf','root','pea','bean','squash','herb','berry','fruit','tree','shrub','grass','other'];
// Translate only recognized northern-hemisphere season descriptions into approximate months.
function floweringMonths(period){
  if(typeof period!=='string'||!period.trim())return [];
  const seasons={spring:[3,4,5],summer:[6,7,8],fall:[9,10,11],autumn:[9,10,11],winter:[12,1,2]};
  const months=new Set();
  for(let token of period.toLowerCase().split(';')){
    token=token.trim();
    if(token==='summer (peak july to early august in minnesota)')token='summer';
    if(/^(year[ -]round|all year)$/.test(token)){for(let m=1;m<=12;m++)months.add(m);continue;}
    const match=token.match(/^(?:(early|mid|late)[ -])?(spring|summer|fall|autumn|winter)$/);
    if(!match)return []; // Do not silently discard unrecognized timing.
    const values=seasons[match[2]];
    if(match[1])months.add(values[['early','mid','late'].indexOf(match[1])]);else values.forEach(m=>months.add(m));
  }
  return [...months].sort((a,b)=>a-b);
}
const FLOWER_COLORS=['','yellow','pink','white','purple','red','orange','blue'];
function normalizeGarden(data){
  if(!data||![1,2].includes(data.version)||!Array.isArray(data.features)||data.features.length>MAX_FEATURES||
     (data.version===2&&!Array.isArray(data.plants)))throw Error('Invalid garden format.');
  const ids=new Set(),num=n=>Number.isFinite(n)&&Math.abs(n)<=100000,idOK=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(id);
  const str=(s,max,required=false)=>typeof s==='string'&&s.length<=max&&(!required||s.trim());
  const date=s=>s===''||(typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s);
  const features=data.features.map(f=>{
    if(!f||!idOK(f.id)||ids.has(f.id)||!FEATURE_TYPES.includes(f.type)||!str(f.name,80,true))throw Error('Invalid garden feature.');
    ids.add(f.id);
    const out={id:f.id,type:f.type,name:f.name.trim()};
    if(f.type==='pot'){
      if(!num(f.x)||!num(f.y)||!num(f.r)||f.r<1||f.r>20000)throw Error('Invalid pot.');
      Object.assign(out,{x:f.x,y:f.y,r:f.r});
    }else{
      if(!Array.isArray(f.points)||f.points.length<3||f.points.length>500||!f.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(num)))throw Error('Invalid outline.');
      out.points=f.points.map(p=>[p[0],p[1]]);
    }
    if(f.heightFt!==undefined){
      if(!['house','raised','deck','pot'].includes(f.type)||!Number.isFinite(f.heightFt)||f.heightFt<.05||f.heightFt>300)throw Error('Invalid feature height.');
      out.heightFt=f.heightFt;
    }
    return out;
  });
  const plantIds=new Set(),anchors=new Set(features.filter(f=>['bed','raised','pot'].includes(f.type)).map(f=>f.id));
  if(data.version===1&&data.plants!==undefined)throw Error('Invalid version 1 backup.');
  const raw=data.version===1?[]:data.plants;
  if(raw.length>MAX_PLANTS)throw Error('Too many plantings.');
  const plants=raw.map(p=>{
    if(!p||!idOK(p.id)||plantIds.has(p.id)||!str(p.name,80,true)||!PLANT_CATEGORIES.includes(p.category)||
       !str(p.variety,80)||!str(p.notes,500)||!FLOWER_COLORS.includes(p.color)||!Number.isInteger(p.quantity)||p.quantity<1||p.quantity>10000||
       !date(p.planted)||!date(p.archived)||!num(p.x)||!num(p.y)||(p.featureId!==null&&!anchors.has(p.featureId)))throw Error('Invalid planting.');
    plantIds.add(p.id);
    const out={id:p.id,name:p.name.trim(),category:p.category,variety:p.variety.trim(),notes:p.notes.trim(),color:p.color,quantity:p.quantity,
      planted:p.planted,archived:p.archived,featureId:p.featureId,x:p.x,y:p.y};
    // A reference is optional; existing garden backups remain valid.
    if(p.startType!==undefined){
      if(!['seed','transplant','bulb','established'].includes(p.startType))throw Error('Invalid planting method.');
      out.startType=p.startType;
    }
    if(p.catalogueId!==undefined){
      if(!str(p.catalogueId,100,true)||!/^(usda|garden):[A-Za-z0-9_-]+$/.test(p.catalogueId)||!str(p.scientificName,220))throw Error('Invalid plant catalogue reference.');
      out.catalogueId=p.catalogueId;out.scientificName=p.scientificName;
    }
    for(const field of ['heightFt','spreadFt'])if(p[field]!==undefined){if(!Number.isFinite(p[field])||p[field]<.05||p[field]>350)throw Error('Invalid plant dimensions.');out[field]=p[field];}
    if(p.bloomMonths!==undefined){
      if(!Array.isArray(p.bloomMonths)||p.bloomMonths.length>12||!p.bloomMonths.every(m=>Number.isInteger(m)&&m>=1&&m<=12))throw Error('Invalid flowering months.');
      if(p.bloomMonths.length)out.bloomMonths=[...new Set(p.bloomMonths)].sort((a,b)=>a-b);
    }
    return out;
  });
  const out={version:2,features,plants};
  if(data.scaleFtPerUnit!==undefined){
    if(!Number.isFinite(data.scaleFtPerUnit)||data.scaleFtPerUnit<.0001||data.scaleFtPerUnit>1000)throw Error('Invalid garden scale.');
    out.scaleFtPerUnit=data.scaleFtPerUnit;
  }
  if(JSON.stringify(out).length>1500000)throw Error('Garden exceeds size limit.');
  return out;
}
