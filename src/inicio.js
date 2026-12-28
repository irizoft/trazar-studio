// Inicio común. Los trazos de router y dibujo nunca entran al flujo láser.
const RECENT_KEY='trazar.inicio.v1',toolLabels={laser:'CNC láser',router:'Router CNC',draw:'Dibujo'};
let workspace='home',jobId='',jobTitle='',sk=null,skMode='Free',skFuture=[],stroke=null;
function newIdentity(name='',id=''){
 jobId=id||Date.now()+'-'+Math.random().toString(36).slice(2);
 jobTitle=name.replace(/\.(lasear|laserar|json|trazar)$/i,'').trim().slice(0,60)||tr('Sin título');
 $('laserTitle').value=$('skTitle').value=jobTitle;
}
function recentProjects(){
 const a=readStore(RECENT_KEY,[]);
 return Array.isArray(a)?a.filter(v=>v&&typeof v.id==='string'&&typeof v.title==='string'&&
  Object.hasOwn(toolLabels,v.tool)&&Number.isFinite(v.at)&&v.data).slice(0,12):[];
}
function remember(tool,data){
 if(!jobId)newIdentity();
 const title=String($(tool==='laser'?'laserTitle':'skTitle').value||'').trim().slice(0,60);
 jobTitle=title||tr('Sin título');
 const item={tool,data,title:jobTitle,id:jobId,at:Date.now()};
 return writeStore(RECENT_KEY,[item,...recentProjects().filter(v=>v.id!==jobId)].slice(0,12));
}
function rememberLaser(){return remember('laser',portableProject())}
function allRecent(){
 const a=recentProjects(),legacy=readStore(STORE.project,null);
 if(legacy&&!a.some(v=>v.tool==='laser'&&JSON.stringify(v.data)===JSON.stringify(legacy)))
  a.push({title:tr('Último proyecto local'),tool:'laser',data:legacy,at:0});
 jobHistory.forEach((v,index)=>a.push({title:v.name,tool:'laser',index,at:Date.parse(v.at)||0}));
 return a.sort((x,y)=>y.at-x.at);
}
function refreshHub(){
 $('hubLang').value=language;
 if(workspace!=='home')return;
 const list=$('recentList'),recent=allRecent();list.replaceChildren();
 if(!recent.length)list.append(node('p',tr('Tus trabajos aparecerán acá cuando guardes o vuelvas al inicio.')));
 for(const v of recent){
  const row=node('div',undefined,'recentRow '+v.tool),open=node('button');
  open.append(node('span',tr(toolLabels[v.tool])),node('strong',(v.index===undefined?'':'G-Code · ')+v.title),
   node('time',v.at?new Date(v.at).toLocaleString(language,{dateStyle:'short',timeStyle:'short'}):''));
  open.onclick=()=>{try{resumeJob(v)}catch{alert(tr('Archivo de trabajo inválido'))}};
  row.append(open);
  if(v.id){
   const del=node('button','×');del.title=tr('Borrar del inicio');
   del.onclick=()=>{if(confirm(tr('¿Eliminar esta copia local?'))){
    if(!writeStore(RECENT_KEY,recentProjects().filter(x=>x.id!==v.id)))alert(tr('No se pudo guardar localmente. Usá Guardar para descargar el archivo.'));
    refreshHub()
   }};
   row.append(del)
  }
  list.append(row)
 }
}
function showWorkspace(tool){
 workspace=tool;
 $('hub').classList.toggle('hidden',tool!=='home');
 $('sketch').classList.toggle('hidden',tool==='home'||tool==='laser');
 if(tool==='home')refreshHub();
 window.scrollTo?.(0,0)
}
function storeCurrent(){
 if(workspace==='home')return true;
 const hasContent=sk?sk.paths.length:project.objects.length;
 if(!hasContent&&!recentProjects().some(v=>v.id===jobId))return true;
 return sk?remember(sk.tool,sk):rememberLaser()
}
window.addEventListener('pagehide',storeCurrent);
function goHome(){
 if(!storeCurrent()){
  if(!confirm(tr('No se pudo guardar el historial. ¿Volver sin guardar?')))return
 }
 if(workspace==='laser'){invalidateProject();setMode('design')}
 sk=null;stroke=null;skFuture=[];showWorkspace('home')
}
function resumeJob(v){
 if(v.tool==='laser'){
  if(v.data?.format!==undefined)throw Error();
  const next=validate(v.data||{version:3,machineId:project.machineId,objects:[]});
  invalidateProject();jobInput=null;stopPrepared();marked.clear();activeLayer='base';
  project=next;selected=null;undoStack=[];redoStack=[];drag=null;
  virtual={connected:true,homed:true,alarm:false,obstacle:false,focus:false,protection:false};
  newIdentity(v.title,v.id);showWorkspace('laser');setMode('design');
  if(v.example)demo();else sync();
  status(v.data||v.example?'Proyecto abierto: '+jobTitle:'Proyecto nuevo');
  if(v.index!==undefined){openJob();$('jobHistory').value=String(v.index);$('jobLoadHistory').onclick()}
  return
 }
 const data=validateSketch(v.data||{format:'trazar-paths-1',tool:v.tool,bit:3,depth:3,step:1,width:0.6,ink:'#263957',paths:[]});
 if(data.tool!==v.tool)throw Error();
 newIdentity(v.title,v.id);sk=data;skFuture=[];stroke=null;
 showWorkspace(v.tool);$('skTool').textContent=tr(toolLabels[v.tool]);
 $('skMill').classList.toggle('hidden',v.tool!=='router');$('skPen').classList.toggle('hidden',v.tool!=='draw');
 for(const [id,key] of Object.entries(skFields))$(id).value=sk[key];
 $('skPreview').checked=false;chooseStroke(v.tool==='router'?'Rect':'Free');paintSketch()
}
for(const tool of Object.keys(toolLabels))$('start'+tool).onclick=()=>resumeJob({tool});
$('laserHome').onclick=$('skHome').onclick=goHome;
$('hubExample').onclick=()=>resumeJob({tool:'laser',example:true,title:tr('Ejemplo láser')});
// Plantillas editables. Cada apertura recibe su propia identidad y sus trazos.
function sketchExample(tool){
 const oval=(x,y,r)=>skShape('Oval',[x-r,y-r],[x+r,y+r]);
 const router=tool==='router';
 const paths=router?[
  ...[[62,45],[238,45],[238,155],[62,155]].map(([x,y])=>oval(x,y,6)),
  skShape('Rect',[85,60],[215,140]),skShape('Rect',[40,25],[260,175])
 ]:[
  oval(205,63,22),
  [[30,133],[100,49],[159,118],[183,94],[230,133]],
  [[65,91],[85,87],[98,99],[112,81],[140,96]],
  [[24,133],[276,133]],[[61,148],[230,148]],[[105,163],[190,163]],
  ...[55,78].map(x=>[[x-8,42],[x,47],[x+8,42]])
 ];
 resumeJob({tool,title:tr(router?'Ejemplo CNC':'Ejemplo de dibujo'),
  data:{format:'trazar-paths-1',tool,bit:3,depth:3,step:1,width:1.2,ink:'#166b80',paths}})
}
$('hubCnc').onclick=()=>sketchExample('router');
$('hubDraw').onclick=()=>sketchExample('draw');
for(const tool of Object.keys(toolLabels)){
 $('open'+tool).onclick=()=>{
  const input=$('hubFile');
  input.dataset.tool=tool;
  input.accept=(tool==='laser'?'.lasear,.laserAR':'.trazar')+',.json,application/json';
  input.click()
 }
}
$('hubFile').onchange=async e=>{
 const f=e.target.files[0],tool=e.target.dataset.tool;if(!f)return;e.target.value='';
 const origin=workspace,previousId=jobId;
 try{
  if(f.size>30e6)throw Error();
  const data=JSON.parse(await f.text());
  if(workspace!==origin||jobId!==previousId)return;
  const source=data.format===undefined?'laser':data.tool;
  if(!Object.hasOwn(toolLabels,source))throw Error();
  if(source!==tool){
   alert(tr('Abrí el archivo desde la herramienta correspondiente.')+' '+tr(toolLabels[source]));
   return
  }
  if(sk){
   validateSketch(data);
   if(!storeCurrent()){alert(tr('No se pudo guardar localmente. Usá Guardar para descargar el archivo.'));return}
  }
  resumeJob({tool,title:f.name,data})
 }catch{alert(tr('Archivo de trabajo inválido'))}
};
$('hubLogo').src=document.querySelector?.('header img.mark')?.src||'';
for(const opt of $('languageSelect').options||[])$('hubLang').append(opt.cloneNode(true));
$('hubLang').onchange=e=>updateLanguage(e.target.value);

// Mesa de 300 × 200 mm. Coordenadas absolutas, origen superior izquierdo.
const skFields={skBit:'bit',skStep:'step',skDepth:'depth',skWidth:'width',skInk:'ink'};
function validateSketch(d){
 const range=(v,max)=>Number.isFinite(v)&&v>=0.1&&v<=max;
 if(d?.format!=='trazar-paths-1'||!['draw','router'].includes(d.tool)||!range(d.bit,50)||
  !range(d.depth,100)||!range(d.step,100)||!range(d.width,20)||typeof d.ink!=='string'||
  !/^#[0-9a-f]{6}$/i.test(d.ink)||!Array.isArray(d.paths)||d.paths.length>500)throw Error();
 let n=0;
 for(const path of d.paths){
  if(!Array.isArray(path)||path.length<2||(n+=path.length)>30000||
   !path.every(p=>Array.isArray(p)&&p.length===2&&p.every((v,i)=>Number.isFinite(v)&&v>=0&&v<=(i?200:300))))throw Error();
 }
 const {format,tool,bit,depth,step,width,ink,paths}=d;
 return {format,tool,bit,depth,step,width,ink,paths}
}
function skPlan(d){
 const router=d.tool==='router',width=router?d.bit:d.width;
 const count=router?Math.ceil(d.depth/d.step-1e-10):1;
 const depths=router?Array.from({length:count},(_,i)=>+Math.min(d.depth,(i+1)*d.step).toFixed(6)):[];
 const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 let travel=0,contact=0,last=null,outside=false;
 const moves=[];
 for(const path of d.paths){
  const start=path[0],end=path.at(-1);
  if(last){travel+=distance(last,start);moves.push([last,start])}
  for(let i=0;i<path.length;i++){
   const [x,y]=path[i];
   if(Math.min(x,y,300-x,200-y)<width/2)outside=true;
   if(i)contact+=distance(path[i-1],path[i])*count
  }
  if(count>1&&distance(end,start)){travel+=distance(end,start)*(count-1);moves.push([end,start])}
  last=end
 }
 return {width,depths,moves,travel,contact,outside}
}
function skShape(mode,a,b){
 const [x,y]=a,[u,v]=b;
 if(mode==='Rect')return [a,[u,y],b,[x,v],a];
 if(mode==='Oval'){
  const points=Array.from({length:96},(_,i)=>[(x+u+(x-u)*Math.cos(i*Math.PI/48))/2,(y+v+(y-v)*Math.sin(i*Math.PI/48))/2]);
  return [...points,points[0]]
 }
 return [a,b]
}
function chooseStroke(mode){
 skMode=mode;
 for(const m of ['Free','Line','Oval','Rect'])$('sk'+m).classList.toggle('selected',m===mode)
}
for(const m of ['Free','Line','Oval','Rect'])$('sk'+m).onclick=()=>chooseStroke(m);
function drawSketch(target,view){
 const c=target.getContext('2d'),plan=skPlan(sk);
 c.save();c.scale(5,5);c.clearRect(0,0,300,200);
 function line(path,color,width){
  c.beginPath();c.strokeStyle=color;c.lineWidth=width;c.moveTo(...path[0]);
  for(let i=1;i<path.length;i++)c.lineTo(...path[i]);c.stroke()
 }
 for(let i=0;i<=300;i+=10)line([[i,0],[i,200]],i%50?'#e9edf2':'#ccd7e3',.24);
 for(let i=0;i<=200;i+=10)line([[0,i],[300,i]],i%50?'#e9edf2':'#ccd7e3',.24);
 c.lineCap=c.lineJoin='round';
 for(const path of sk.paths){
  line(path,sk.tool==='router'?'#e7b479':sk.ink,plan.width);
  if(view||sk.tool==='router')line(path,'#174978',.32)
 }
 if(view){c.setLineDash([2,2]);for(const p of plan.moves)line(p,'#c13754',.45);c.setLineDash([])}
 if(stroke)line(stroke.path,'#1584c1',Math.max(.4,plan.width));
 c.restore();
 const stats=['300 × 200 mm',tr('Recorrido en contacto')+' · '+plan.contact.toFixed(1)+' mm',tr('Traslados')+' · '+plan.travel.toFixed(1)+' mm'];
 if(sk.tool==='router'&&sk.paths.length){
  stats.push(tr('Pasada')+' × '+plan.depths.length);
  if(view)stats.push('Z · −'+plan.depths.slice(0,8).join(' / −')+(plan.depths.length>8?' / … / −'+sk.depth:'')+' mm')
 }
 if(plan.outside)stats.push(tr('La herramienta excede la mesa.'));
 return {stats:stats.join('\n'),outside:plan.outside}
}
function paintSketch(){
 const {stats,outside}=drawSketch($('skCanvas'),$('skPreview').checked);
 $('skStats').textContent=stats;$('skUndo').disabled=!sk.paths.length;$('skRedo').disabled=!skFuture.length;
 $('skSend').disabled=$('skSvg').disabled=!sk.paths.length||outside;
}
$('skNew').onclick=()=>{
 if(!storeCurrent()){alert(tr('No se pudo guardar localmente. Usá Guardar para descargar el archivo.'));return}
 resumeJob({tool:sk.tool})
};
$('skOpen').onclick=()=>$('open'+sk.tool).click();
function reviewSketch(paths){
 if(!sk||paths&&(!sk.paths.length||skPlan(sk).outside))return;
 const tool=tr(toolLabels[sk.tool]),machine=tr('Máquina · Virtual');
 $('skHeading').textContent=paths?tr('Vista de trayectorias'):machine;
 $('skDescription').textContent=tool+' · '+(paths?$('skTitle').value||tr('Sin título'):tr('Mesa virtual'));
 $('skProof').classList.toggle('hidden',!paths);
 const details=sk.tool==='router'?
  [['Diámetro de fresa (mm)',sk.bit],['Profundidad total (mm)',sk.depth],['Máximo por pasada (mm)',sk.step]]:
  [['Grosor de trazo (mm)',sk.width],['Tinta',sk.ink]];
 const info=details.map(([label,value])=>tr(label)+' · '+value);
 info.unshift(paths?drawSketch($('skProof'),true).stats:'300 × 200 mm');
 $('skDetails').textContent=info.join('\n');
 $('skReview').showModal()
}
$('skMachine').onclick=()=>reviewSketch(false);
$('skSend').onclick=()=>reviewSketch(true);
$('skClose').onclick=()=>$('skReview').close();
for(const [id,key] of Object.entries(skFields))$(id).onchange=e=>{
 const value=key==='ink'?e.target.value:Number(e.target.value);
 try{sk=validateSketch({...sk,[key]:value})}catch{e.target.value=sk[key]}
 paintSketch()
};
$('skPreview').onchange=paintSketch;
function skUndo(redo){
 const [from,to]=redo?[skFuture,sk.paths]:[sk.paths,skFuture];
 if(from.length){to.push(from.pop());paintSketch()}
}
$('skUndo').onclick=()=>skUndo(false);$('skRedo').onclick=()=>skUndo(true);
function skShortcut(e){
 if(!sk||!e.ctrlKey||e.target.tagName==='INPUT'||!['z','y'].includes(e.key.toLowerCase()))return;
 e.preventDefault();skUndo(e.key.toLowerCase()==='y'||e.shiftKey)
}
const skCanvas=$('skCanvas');
function skPoint(e){
 const r=skCanvas.getBoundingClientRect();
 return [clamp((e.clientX-r.left)/r.width,0,1)*300,clamp((e.clientY-r.top)/r.height,0,1)*200].map(v=>+v.toFixed(2))
}
skCanvas.onpointerdown=e=>{
 if(!sk||stroke||e.button!==0)return;
 skCanvas.setPointerCapture(e.pointerId);stroke={id:e.pointerId,path:[skPoint(e)]}
};
skCanvas.onpointermove=e=>{
 if(!sk)return;
 const p=skPoint(e);$('skPosition').textContent=p.join(' × ')+' mm';
 if(stroke?.id!==e.pointerId)return;
 if(skMode==='Free'){
  const [x,y]=stroke.path.at(-1);
  if(Math.hypot(x-p[0],y-p[1])>=.1&&stroke.path.length<=30000)stroke.path.push(p)
 }else stroke.path=skShape(skMode,stroke.path[0],p);
 paintSketch()
};
skCanvas.onpointerup=e=>{
 if(stroke?.id!==e.pointerId)return;
 skCanvas.onpointermove(e);
 const path=stroke.path;stroke=null;
 if(path.some(([x,y])=>x!==path[0][0]||y!==path[0][1])){
  try{sk=validateSketch({...sk,paths:[...sk.paths,path]});skFuture=[]}catch{alert(tr('Límite de trazos alcanzado'))}
 }
 paintSketch()
};
skCanvas.onlostpointercapture=()=>{if(stroke){stroke=null;paintSketch()}};
function sketchSvg(d){
 const plan=skPlan(d);if(plan.outside||!d.paths.length)throw Error();
 return '<svg xmlns="http://www.w3.org/2000/svg" width="300mm" height="200mm" viewBox="0 0 300 200" fill="none" stroke="'+
  (d.tool==='router'?'#174978':d.ink)+'" stroke-width="'+plan.width+'" stroke-linecap="round" stroke-linejoin="round">'+
  d.paths.map(p=>'<polyline points="'+p.map(a=>a.join(',')).join(' ')+'"/>').join('')+'</svg>'
}
$('skSave').onclick=()=>{
 const ok=remember(sk.tool,sk);
 download(new Blob([JSON.stringify(sk)],{type:'application/json'}),jobTitle+'.trazar');
 if(!ok)alert(tr('No se pudo guardar localmente. Usá Guardar para descargar el archivo.'))
};
$('skSvg').onclick=()=>{
 const svg=sketchSvg(sk);
 remember(sk.tool,sk);download(new Blob([svg],{type:'image/svg+xml'}),jobTitle+'.svg')
};
