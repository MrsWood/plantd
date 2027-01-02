// Calendar days and approximate age-based growth guidance, not observations.
const PlantdGrowth=(()=>{
  const day=86400000, region='https://extension.umn.edu/agriculture/specialty-crops/vegetable-farming/climate-resilience-resources-for-vegetable-growers-in-minnesota';
  const planning='https://extension.umn.edu/vegetable-growing-guides-farmers/crop-and-field-planning-tools-vegetable-farmers';
  const trees='https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/watering-newly-planted-trees-and-shrubs';
  // Method-specific maturity ranges, with approximate intermediate stages derived
  // from these ranges. Seed/subsequent transplant dates are not interchangeable.
  const rows=[
    ['radish|radishes','seed',21,35],['carrot|carrots','seed',55,75],['beet|beets','seed',50,60],
    ['bush bean|green bean|green beans|bean|pole bean','seed',45,65],
    ['garden pea|snap pea|snow pea|pea|peas','seed',50,80],['leaf lettuce|lettuce|romaine','seed',40,60],
    ['spinach','seed',35,45],['kale','seed',40,65],['swiss chard','seed',40,60],
    ['arugula|mustard greens','seed',25,45],['turnip','seed',50,60],['sweet corn|corn','seed',60,100],
    ['cucumber','seed',50,60],['summer squash|zucchini','seed',50,65],
    ['potato|potatoes','bulb',50,100],['tomato|roma tomato','transplant',65,85],
    ['cherry tomato','transplant',50,70]
  ];
  const key=s=>String(s||'').toLowerCase().replace(/\s*\([^)]*\)\s*$/,'').replace(/[^a-z0-9]+/g,' ').trim();
  const map=new Map();for(const [names,method,min,max] of rows){for(const name of names.split('|'))map.set(name,{method,min,max,source:name==='radish'||name==='radishes'?'https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/growing-radishes':method==='transplant'||name==='potato'||name==='potatoes'||name==='arugula'||name==='radish'||name==='radishes'?planning:region});}
  function ordinal(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return null;const t=Date.parse(s+'T00:00:00Z');return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===s?t/day:null;}
  const methods={seed:'direct-sown seed',transplant:'transplant',bulb:'bulb / tuber / clove',established:'established plant'};
  function info(p,asOf){
    const start=ordinal(p.planted),now=ordinal(asOf),archive=ordinal(p.archived);
    if(start===null||now===null)return {days:null,age:'Planting date unknown',stage:p.archived?'Archived':'Stage unknown',detail:'Enter a planting date to calculate age.'};
    const end=archive===null?now:Math.min(now,archive),days=end-start;
    if(days<0)return {days,age:archive!==null?'Planting date is after archive date':'Planned in '+(-days)+' day'+(days===-1?'':'s'),stage:archive!==null?'Archived':'Planned',detail:archive!==null?'Check the saved dates.':'Growth estimates begin on the planting date.'};
    const age=days===0?'0 days'+(archive===null?' · planted today':' at archive'):days+' day'+(days===1?'':'s')+(archive===null?' since planting':' at archive');
    if(archive!==null)return {days,age,stage:'Archived',detail:'Age is frozen at the archive date.'};
    const name=key(p.name),profile=map.get(name),method=p.startType||profile?.method||'';
    const assumed=!p.startType&&profile?'Assumes '+methods[profile.method]+'. ':'';
    const month=Number(asOf.slice(5,7)),winter=month<=2||month===12;
    const type=p.category,woody=(['tree','shrub'].includes(type)||type==='fruit'&&/^(apple|apricot|cherry|fig|grape|peach|pear|plum)$/.test(name)||type==='berry'&&!/^strawberr(y|ies)$/.test(name))&&!profile;
    if(profile&&method===profile.method){
      const {min,max,source}=profile,detail=assumed+'Typical maturity window: '+min+'–'+max+' days from '+methods[method]+'. Intermediate stages are approximate. Weather, cultivar and conditions change timing.';
      if(winter)return {days,age,stage:'Seasonal growth uncertain',detail:'Outdoor growth may pause in winter. '+detail,source};
      const early=method==='seed'?Math.max(7,Math.round(min*.2)):Math.max(7,Math.round(min*.15));
      const mid=Math.round(min*.65);
      const developing=/^(tomato|roma tomato|cherry tomato|bush bean|green bean|green beans|bean|pole bean|garden pea|snap pea|snow pea|pea|peas|cucumber|summer squash|zucchini)$/.test(name)?'Flower / pod / fruit development window':/^(radish|radishes|carrot|carrots|beet|beets|turnip|potato|potatoes)$/.test(name)?'Root / tuber development window':'Developing toward maturity';
      const stage=days<early?(method==='seed'?'Germination / emergence window':'Establishment window'):days<mid?'Early growth':days<min?developing:days<=max?'Estimated maturity window':'Past typical maturity window';
      return {days,age,stage,detail,source,progress:Math.min(1,days/min)};
    }
    if(woody){
      return {days,age,stage:days<30?'Recently planted':days<365?'Establishment phase':'Long-term establishment / growth',detail:'Woody plants can take years to establish. Age since planting is not the tree or shrub’s biological age.',source:trees};
    }
    if(type==='garlic'||method==='bulb'||(type==='bulb'&&method!=='seed')){
      return {days,age,stage:winter?'Possible dormant / rooting phase':days<30?'Rooting / establishment window':'Seasonal growth phase',detail:'Bulbs, cloves and tubers depend on season and temperature. No harvest date is inferred.'};
    }
    if(winter)return {days,age,stage:'Seasonal growth uncertain',detail:'Outdoor growth may pause in winter; age is still exact.'};
    if(method==='seed')return {days,age,stage:days<14?'Germination / emergence window':days<42?'Early growth':'Ongoing growth',detail:'General age-based estimate; species-specific maturity timing is not available.'};
    return {days,age,stage:days<14?'Recently planted':days<60?'Establishment phase':'Ongoing growth',detail:'General age-based estimate, not observed maturity. Select planting method for more specific guidance where available.'};
  }
  return {info,ordinal,profileCount:rows.length};
})();
