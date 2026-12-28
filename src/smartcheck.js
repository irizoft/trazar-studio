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
 const report=designReport(),prior=reviewBaseline(report);
 $('saveBaseline').textContent=tr(prior?'Actualizar referencia':'Guardar referencia');
 $('smartBaseline').textContent=prior?tr('Referencia → actual')+' · '+new Date(prior.date).toLocaleString(language):'';

 for(const [title,{count,ids}] of report){
  const row=node(count?'details':'div');
  const caption=reviewCaption(title,count,prior);
  if(!count)row.textContent=caption;
  else{
   const summary=node('summary',(title==='Fuera del área útil'?'⛔ ':'⚠ ')+caption);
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

function reviewKey(){return 'trazar.smartcheck.v1.'+project.machineId}
function reviewBaseline(report){
 const data=readStore(reviewKey(),null);
 if(!data||!Number.isSafeInteger(data.date)||!Number.isFinite(new Date(data.date).getTime()))return null;
 return [...report.keys()].every(k=>Number.isSafeInteger(data.counts?.[k])&&data.counts[k]>=0)?data:null
}
function reviewCaption(title,count,prior){
 return tr(title)+' · '+(prior?prior.counts[title]+' → ':'')+count
}
function reviewText(){
 const report=designReport(),prior=reviewBaseline(report),profile=profileById(project.machineId);
 const clean=s=>String(s).replace(/[\r\n\t]/g,' ');
 const rows=['TRAZAR STUDIO · '+tr('SmartCheck virtual')+' · '+new Date().toLocaleString(language),
  tr('Ejecución física deshabilitada.'),tr('Posición de la pieza, foco y protecciones sin comprobar.'),
  clean(jobTitle),tr('Perfil y área nominal declarados')+' · '+(profile?clean(profileDisplayName(profile)):'—')+' · '+project.width+' × '+project.height+' mm',
  '',tr('Revisión del diseño')];
 if(prior)rows.push(tr('Referencia → actual')+' · '+new Date(prior.date).toLocaleString(language));
 for(const [title,{count,ids}] of report){
  rows.push(reviewCaption(title,count,prior));
  for(const id of ids)rows.push('  '+clean(routeName(id)))
 }
 rows.push('',tr('Verificaciones virtuales'));
 for(const c of baseChecks())rows.push((c.ok?'[✓] ':'[×] ')+tr(c.label)+(c.ok?'':' · '+tr(c.why)));
 rows.push('',tr('Las advertencias son orientativas. La preparación valida el archivo por separado.'),tr('Ejecución física deshabilitada.'));
 return rows.join('\r\n')
}
$('saveBaseline').onclick=()=>{
 const counts=Object.fromEntries([...designReport()].map(([k,v])=>[k,v.count]));
 if(writeStore(reviewKey(),{date:Date.now(),counts}))renderSmart(true);
 else $('smartBaseline').textContent=tr('No se pudo guardar la referencia.')
};
$('exportReview').onclick=()=>download(new Blob(['\uFEFF',reviewText()],{type:'text/plain;charset=utf-8'}),'TRAZAR-SmartCheck.txt');
