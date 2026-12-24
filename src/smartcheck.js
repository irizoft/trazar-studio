// Revisiones del diseño incluido. Los avisos geométricos no certifican el equipo.
function segmentKey(a,b){
 const p=mm(a.x)+','+mm(a.y),q=mm(b.x)+','+mm(b.y);
 return p===q?null:p<q?p+'|'+q:q+'|'+p
}
function designReport(objects=planned(),raster=jobRaster,res=inputNumber('jobResolution')){
 const issues=new Map(),seen=new Map(),boxes=[];
 function record(title,...ids){
  const item=issues.get(title);item.count++;for(const id of ids)item.ids.add(id)
 }
 for(const title of ['Fuera del área útil','Segmentos repetidos','Contornos de corte abiertos','Posible superposición de cajas','Sin píxeles grabables','Raster sin verificar'])issues.set(title,{count:0,ids:new Set()});
 let pixels=0;
 for(const o of objects){
  if(!objectFits(o))record('Fuera del área útil',o.id);
  const {w,h}=geom(o);
  for(const b of boxes){
   if(Math.min(o.x+w,b.x+b.w)-Math.max(o.x,b.x)>1e-6&&Math.min(o.y+h,b.y+b.h)-Math.max(o.y,b.y)>1e-6)
    record('Posible superposición de cajas',b.id,o.id)
  }
  boxes.push({x:o.x,y:o.y,w,h,id:o.id});
  if(o.operation==='cut'&&(o.type==='line'||o.type==='vector'&&!o.closed))record('Contornos de corte abiertos',o.id);
  if(['text','image'].includes(o.type)||o.operation==='engrave'&&o.fill==='fill'&&o.type!=='line'){
   const nx=Math.ceil(o.w/res),ny=Math.ceil(o.h/res);
   if(!(res>=.25&&res<=2)||(pixels+=nx*ny)>TRAZAR_JOB.MAX_PIXELS){record('Raster sin verificar',o.id);continue}
   try{
    const mask=raster(o,nx,ny);
    if(!mask||mask.length!==nx*ny)record('Raster sin verificar',o.id);
    else if(!mask.some(Boolean))record('Sin píxeles grabables',o.id)
   }catch{record('Raster sin verificar',o.id)}
   continue
  }
  const points=objectPoints(o);
  for(let i=1;i<points.length;i++){
   const key=segmentKey(points[i-1],points[i]);if(!key)continue;
   if(seen.has(key))record('Segmentos repetidos',seen.get(key),o.id);
   else seen.set(key,o.id)
  }
 }
 return issues
}
function locateIssue(id){
 const o=project.objects.find(o=>o.id===id);
 if(!o||!included(layerFor(o)))return false;
 marked.clear();selected=o.id;activeLayer=layerFor(o).id;setMode('design');sync();
 $('canvas').scrollIntoView?.({block:'nearest'});return true
}
let smartCache=null;
function renderSmart(refresh=false){
 const key=[revision,language,inputNumber('jobResolution')].join('|');
 if(!refresh&&smartCache===key)return;
 smartCache=key;
 const list=$('smartList');list.replaceChildren();
 const profile=profileById(project.machineId);
 list.append(node('div',tr('Perfil y área nominal declarados')+' · '+(profile?profileDisplayName(profile):'—')+' · '+project.width+' × '+project.height+' mm','muted'));
 const report=designReport();
 for(const [title,{count,ids}] of report){
  const row=node(count?'details':'div');
  if(!count)row.textContent=tr(title)+' · 0';
  else{
   const summary=node('summary',(title==='Fuera del área útil'?'⛔ ':'⚠ ')+tr(title)+' · '+count);
   row.append(summary);
   for(const id of ids){
    const btn=node('button',tr('Localizar en el editor')+' · '+routeName(id));
    btn.onclick=()=>locateIssue(id);row.append(btn)
   }
  }
  list.append(row)
 }
}
$('smartVersion').textContent='2.0';
$('jobResolution').addEventListener('change',()=>{if(mode==='check')renderSmart(true)});
