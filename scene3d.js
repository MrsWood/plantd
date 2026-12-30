// Dependency-free orthographic 3D scene. All geometry comes from the current
// garden in memory; this renderer never writes data or contacts a server.
const Plantd3D=(()=>{
  const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
  const palette={yellow:'#eac339',pink:'#de7eae',white:'#f8f5e8',purple:'#a17bd4',red:'#d55351',orange:'#e5a047',blue:'#719de0'};
  const seasonal=[null,'#b9c5b3','#c1cdb9','#b1c49c','#b1ce8c','#97bf72','#83b36a','#7cab60','#83af60','#a7b56d','#bcb27a','#b0aa89','#c1cbbf'];
  const crops=new Set(['tomato','pepper','leaf','root','pea','bean','squash','bulb','garlic']);
  const featureTop={boundary:'#93a875',bed:'#957950',raised:'#927048',pot:'#a47152',deck:'#bfaa85',house:'#9ba8ab',path:'#c5c4b9'};
  const hash=s=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;};
  function shade(hex,factor){
    const n=parseInt(hex.slice(1),16);
    if(!Number.isFinite(n))return hex;
    return '#'+[n>>16&255,n>>8&255,n&255].map(c=>Math.round(clamp(c*factor,0,255)).toString(16).padStart(2,'0')).join('');
  }
  function polygon(points,z){return points.map(([x,y])=>[x,y,z]);}
  function ring(x,y,r,n=14){return Array.from({length:n},(_,i)=>[x+r*Math.cos(i*2*Math.PI/n),y+r*Math.sin(i*2*Math.PI/n)]);}
  const featureHeight={house:18,deck:1.8,raised:1.5,path:.04,boundary:0,bed:.08};
  function featureZ(f,ft){
    if(!f)return 0;
    if(f.type==='pot')return (f.heightFt??Math.max(.4,Math.min(3,f.r*2*ft*.75)))/ft;
    return (f.heightFt??featureHeight[f.type]??0)/ft;
  }
  function plantSize(p,info,ft){
    const type=info?.form||p.category;
    const defaults=type==='tree'?[18,12]:type==='shrub'?[4,3.5]:type==='bulb'?[1.2,.9]:p.category==='grass'?[3,2]:crops.has(p.category)?[2,1.6]:[1.8,1.6];
    return {height:Math.max(.15,p.heightFt??defaults[0])/ft,spread:Math.max(.15,p.spreadFt??defaults[1])/ft,type};
  }
  function makeScene(data,plants,getPosition,getBloom,month){
    const ft=data.scaleFtPerUnit||.22,calibrated=!!data.scaleFtPerUnit;
    const winter=month===12||month<3,autumn=month===10||month===11;
    const faces=[],ground=[],objects=[],features=new Map(data.features.map(f=>[f.id,f]));
    let highest=0;
    function face(points,color,outline){faces.push({kind:'face',points,color,outline});for(const p of points)highest=Math.max(highest,p[2]);}
    function lower(points,color){ground.push({kind:'face',points,color});}
    function extrusion(points,z,top,side,base=0){
      for(let i=0;i<points.length;i++){
        const a=points[i],b=points[(i+1)%points.length];
        const light=.78+.20*(.5+.5*Math.sin(Math.atan2(b[1]-a[1],b[0]-a[0])));
        face([[...a,base],[...b,base],[...b,z],[...a,z]],shade(side,light));
      }
      face(polygon(points,z),top,shade(top,.78));
    }
    function ball(x,y,z,rx,rz,color){objects.push({kind:'ball',point:[x,y,z],rx,rz,color});highest=Math.max(highest,z+rz);}
    function line(a,b,color,width){objects.push({kind:'line',a,b,color,width});highest=Math.max(highest,a[2],b[2]);}
    const bounds=data.features.filter(f=>f.type==='boundary');
    // Show the owner's traced boundary, or an unobtrusive rectangular canvas if absent.
    const base=bounds.length?bounds.map(f=>f.points):[[[0,0],[900,0],[900,660],[0,660]]];
    for(const points of base){lower(polygon(points,-2),shade(seasonal[month]||seasonal[6],.75));lower(polygon(points,0),seasonal[month]||seasonal[6]);}
    const layers={boundary:0,path:1,bed:2,deck:3,raised:4,house:5,pot:6};
    for(const f of [...data.features].sort((a,b)=>(layers[a.type]??0)-(layers[b.type]??0))){
      if(f.type==='boundary')continue;
      const z=featureZ(f,ft),top=featureTop[f.type]||'#9bad85';
      if(f.type==='pot'){
        const points=ring(f.x,f.y,f.r,12);
        // A pot on a deck sits on the deck. The anchor's geometry remains unchanged.
        const deck=data.features.find(d=>d.type==='deck'&&pointInPolygon(f.x,f.y,d.points));
        const base=featureZ(deck,ft);
        extrusion(points,base+z,top,'#a46d4c',base);
        face(polygon(ring(f.x,f.y,f.r*.78,12),base+z+.01),'#68573d');
      }else if(f.type==='path'||f.type==='bed'){
        lower(polygon(f.points,z),winter?shade(top,1.12):top);
      }else if(f.type==='house'){
        // An intentionally schematic flat roof follows the exact footprint.
        extrusion(f.points,z,'#7d8e92','#dcdbd1');
      }else{
        extrusion(f.points,z,top,f.type==='raised'?'#a77c52':'#b19a76');
      }
    }
    let drawn=0;
    // Keep the scene responsive even for the maximum garden record count.
    // A group is represented by up to six stylized plants, not a literal position for every bulb.
    const visible=plants.filter(p=>!p.archived);
    const recordLimit=1200, detailLimit=1600;
    for(const p of visible.slice(0,recordLimit)){
      const [x,y]=getPosition(p),info=getBloom(p),size=plantSize(p,info,ft),feature=features.get(p.featureId);
      const h=size.height,w=size.spread/2,seed=hash(p.id),type=size.type;
      const deck=(!feature||feature.type==='pot')?data.features.find(d=>d.type==='deck'&&pointInPolygon(feature?.x??x,feature?.y??y,d.points)):null;
      const base=featureZ(feature,ft)+featureZ(deck,ft);
      const bloom=info?.months?.includes(month),blossom=palette[p.color||info?.color]||'#dc8aaf';
      const conifer=/\b(pine|spruce|fir|arborvitae|hemlock|cedar|juniper|yew|coast redwood|giant sequoia)\b/i.test(p.name);
      const evergreen=conifer||/\bboxwood\b/i.test(p.name);
      const tree=type==='tree'||p.category==='tree',shrub=!tree&&(type==='shrub'||p.category==='shrub');
      const num=Math.min(p.quantity||1,(tree||shrub)?1:6,Math.max(1,detailLimit-drawn));
      for(let j=0;j<num;j++){
        drawn++;
        const t=(seed%628)/100+j*2.39996,r=j?Math.min(w*1.15,feature?.type==='pot'?feature.r*.45:w*1.15)*Math.sqrt(j/num):0;
        const px=x+Math.cos(t)*r,py=y+Math.sin(t)*r;
        const leafy=!winter||evergreen||bloom,green=evergreen?'#416f58':autumn?['#bb8a48','#bb7951','#a69b4b'][seed%3]:'#55874d';
        if(tree||shrub){
          const trunkH=h*(tree ? .73 : .5);
          line([px,py,base],[px,py,base+trunkH],'#856849',Math.max(1,w*.13));
          if(!leafy){
            for(let k=0;k<4;k++){const a=t+k*Math.PI/2;line([px,py,base+trunkH*.6],[px+Math.cos(a)*w*.85,py+Math.sin(a)*w*.85,base+h*.91],'#8a7057',Math.max(.8,w*.045));}
          }else if(conifer){
            // Low-poly cone faces rather than an icon for conifers.
            for(let k=0;k<3;k++){
              const bottom=base+h*(.18+k*.2),radius=w*(1-k*.25),rim=ring(px,py,radius,9),tip=[px,py,base+h*(.60+k*.2)];
              for(let i=0;i<rim.length;i++)face([[...rim[i],bottom],[...rim[(i+1)%rim.length],bottom],tip],shade(green,.80+(i%5)*.07));
            }
          }else{
            ball(px,py,base+h*.70,w*.94,h*.30,green);
            ball(px-w*.35,py+w*.30,base+h*.65,w*.64,h*.23,shade(green,1.10));
            ball(px+w*.35,py-w*.30,base+h*.68,w*.62,h*.24,shade(green,.92));
            if(bloom)for(let k=0;k<5;k++){const a=t+k*2.4;ball(px+Math.cos(a)*w*.68,py+Math.sin(a)*w*.68,base+h*(.72+(k%2)*.13),w*.23,h*.10,blossom);}
          }
        }else{
          if(winter&&!bloom){
            // Dormant marker, not an assertion that a current planting was removed.
            line([px,py,base],[px,py,base+Math.max(1,h*.16)],'#958565',Math.max(.4,w*.10));
            continue;
          }
          const plantH=h*(bloom?1:.7);
          line([px,py,base],[px,py,base+plantH],green,Math.max(.5,w*.10));
          ball(px-w*.25,py,base+plantH*.48,w*.55,h*.19,shade(green,1.12));
          ball(px+w*.25,py,base+plantH*.58,w*.55,h*.17,green);
          if(bloom){
            const rr=Math.max(w*.27,.35);
            for(let k=0;k<5;k++){const a=k*2*Math.PI/5;ball(px+Math.cos(a)*rr,py+Math.sin(a)*rr,base+plantH,rr*.75,rr*.68,blossom);}
            ball(px,py,base+plantH+.03,rr*.65,rr*.42,'#e0ae42');
          }else ball(px,py,base+plantH*.8,w*.66,h*.2,green);
        }
      }
    }
    // All renderable records remain present; density details are simplified.
    return {ground,faces,objects,highest,calibrated,shown:Math.min(recordLimit,visible.length),total:visible.length,month};
  }
  function pointInPolygon(x,y,points){let inside=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const [a,b]=points[i],[c,d]=points[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside;}return inside;}
  function projector(width,height,camera,highest=0){
    const yaw=camera.yaw,pitch=clamp(camera.pitch,.24,1.48),sin=Math.sin(yaw),cos=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
    const k=Math.min(width/1150,height/(900*sp+highest*cp+100))*camera.zoom;
    function project([x,y,z]){
      const dx=x-450,dy=y-330,u=dx*cos-dy*sin,v=dx*sin+dy*cos;
      return {x:width*(.5+(camera.panX||0))+u*k,y:height*(.54+(camera.panY||0))+(v*sp-z*cp+highest*cp*.20)*k,depth:v*cp+z*sp};
    }
    return {project,k};
  }
  function paint(canvas,scene,camera){
    const ctx=canvas.getContext?.('2d');if(!ctx)return false;
    const w=Math.max(1,canvas.clientWidth||canvas.width||320),h=Math.max(1,canvas.clientHeight||canvas.height||320);
    const dpr=Math.min(2,globalThis.devicePixelRatio||1),aw=Math.round(w*dpr),ah=Math.round(h*dpr);
    if(canvas.width!==aw||canvas.height!==ah){canvas.width=aw;canvas.height=ah;}
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
    const grad=ctx.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#edf3ed');grad.addColorStop(1,'#dce5d9');ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
    const {project,k}=projector(w,h,camera,scene.highest);
    const center=f=>f.kind==='face'?f.points.reduce((r,p)=>[r[0]+p[0]/f.points.length,r[1]+p[1]/f.points.length,r[2]+p[2]/f.points.length],[0,0,0]):f.kind==='line'?f.a.map((v,i)=>(v+f.b[i])/2):f.point;
    function draw(f){
      if(f.kind==='face'){
        const pts=f.points.map(project);ctx.beginPath();ctx.moveTo(pts[0].x,pts[0].y);for(const p of pts.slice(1))ctx.lineTo(p.x,p.y);ctx.closePath();ctx.fillStyle=f.color;ctx.fill();
        if(f.outline){ctx.strokeStyle=f.outline;ctx.lineWidth=.7;ctx.stroke();}
      }else if(f.kind==='line'){
        const a=project(f.a),b=project(f.b);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.lineWidth=Math.max(.6,f.width*k);ctx.strokeStyle=f.color;ctx.lineCap='round';ctx.stroke();
      }else{
        const p=project(f.point),rx=Math.max(.8,f.rx*k),ry=Math.max(.8,(f.rz*.8+f.rx*.28)*k);
        ctx.beginPath();ctx.ellipse(p.x,p.y,rx,ry,0,0,Math.PI*2);
        const g=ctx.createLinearGradient(p.x-rx,p.y-ry,p.x+rx,p.y+ry);g.addColorStop(0,shade(f.color,1.16));g.addColorStop(1,shade(f.color,.78));ctx.fillStyle=g;ctx.fill();
      }
    }
    scene.ground.forEach(draw);
    [...scene.faces,...scene.objects].map(f=>({f,depth:project(center(f)).depth})).sort((a,b)=>a.depth-b.depth).forEach(x=>draw(x.f));
    return true;
  }
  return {makeScene,projector,paint,featureZ,plantSize};
})();
