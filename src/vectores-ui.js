// El diálogo trabaja con una copia. Solo Aplicar genera un cambio en el historial.
let vectorDraft=null;
const vectorInvalid='Archivo vectorial incompatible o demasiado complejo. Revisá las entidades y las unidades.';
const vectorLarge='Los trazados superan la mesa. Ajustá la escala.';
function vectorPaths(){
 const d=vectorDraft;
 if(d.object)return d.paths;
 const scale=Number($('vectorScale').value)/100;
 if(!(scale>=.00001&&scale<=1000))throw Error(vectorInvalid);
 if(d.root)return VECTORES.svg(d.root,scale);
 return VECTORES.dxf(d.source,Number($('vectorUnit').value),scale).paths
}
function repeatedPaths(paths){
 const seen=new Set();
 for(const {points,closed} of paths){
  const seq=points.map(p=>p.map(mm).join(','));
  const key=closed+'|'+seq.join(' ');
  if(seen.has(key))return true;
  seen.add(key);seen.add(closed+'|'+seq.reverse().join(' '))
 }
 return false
}
function prepareVectors(paths,object=null){
 const shapes=paths.map(VECTORES.shape);
 if(!shapes.length||project.objects.length+shapes.length-(object?1:0)>500)throw Error(vectorInvalid);
 const b=VECTORES.box(paths.flatMap(p=>p.points));
 if(b.w>project.width+1e-7||b.h>project.height+1e-7)throw Error(vectorLarge);
 if(!object){
  const p=project.piece;
  const dx=clamp(p.x+(p.w-b.w)/2,0,Math.max(0,project.width-b.w))-b.x;
  const dy=clamp(p.y+(p.h-b.h)/2,0,Math.max(0,project.height-b.h))-b.y;
  for(const s of shapes){s.x+=dx;s.y+=dy}
 }
 for(const s of shapes){
  if(s.x< -1e-7||s.y< -1e-7||s.x+s.w>project.width+1e-7||s.y+s.h>project.height+1e-7)throw Error(vectorLarge);
  s.x=Math.max(0,s.x);s.y=Math.max(0,s.y)
 }
 TRAZAR_JOB.validateVectors([...project.objects.filter(o=>o!==object),...shapes]);
 return shapes
}
function commitVectors(paths,object=null){
 if(mode!=='design'||active().locked||!active().visible)return false;
 if(object&&(current()!==object||locked(object)||object.group||paths.length!==1))return false;
 const shapes=prepareVectors(paths,object);
 if(object){
  checkpoint();Object.assign(object,shapes[0],{angle:0})
 }else{
  const group=shapes.length>1?id():null;
  const items=shapes.map(shape=>defaults('vector',{...shape,layer:active().id,...(group?{group}:{})}));
  checkpoint();project.objects.push(...items);selected=items[0].id;status('Trazados importados')
 }
 marked.clear();sync();return true
}
function previewVectors(){
 const d=vectorDraft,canvas=$('vectorCanvas'),c=canvas.getContext('2d');
 c.clearRect(0,0,canvas.width,canvas.height);$('vectorError').textContent='';$('vectorStats').textContent='';
 $('vectorApply').disabled=true;
 try{
  const paths=vectorPaths(),points=paths.flatMap(p=>p.points),b=VECTORES.box(points);
  const scale=Math.min(900/Math.max(.01,b.w),340/Math.max(.01,b.h));
  const xy=([x,y])=>[480+(x-b.x-b.w/2)*scale,200+(y-b.y-b.h/2)*scale];
  $('vectorStats').textContent=mm(b.w)+' × '+mm(b.h)+' mm  ·  '+tr('Trazados')+' '+paths.length+'  ·  '+tr('Nodos')+' '+points.length;
  c.lineWidth=3;c.strokeStyle='#155c75';c.lineJoin='round';
  for(const path of paths){
   c.beginPath();path.points.forEach((p,i)=>i?c.lineTo(...xy(p)):c.moveTo(...xy(p)));
   if(path.closed)c.closePath();c.stroke()
  }
  if(d.object){
   const i=d.index,p=points[i];
   d.screen=points.map(xy);
   for(const [x,y] of d.screen){c.fillStyle='#137984';c.fillRect(x-4,y-4,8,8)}
   c.beginPath();c.arc(...d.screen[i],10,0,Math.PI*2);c.fillStyle='#db4d24';c.fill();
   $('nodeIndex').max=points.length;$('nodeIndex').value=i+1;
   $('nodeX').value=mm(p[0]);$('nodeY').value=mm(p[1]);
   $('nodeClose').checked=paths[0].closed;$('nodeClose').disabled=points.length<3;
   $('nodeRemove').disabled=points.length<=(paths[0].closed?3:2);
   $('nodeAdd').disabled=points.length>=16000||(!paths[0].closed&&i===points.length-1)
  }
  prepareVectors(paths,d.object);
  if(repeatedPaths(paths))$('vectorError').textContent=tr('Hay trazados repetidos. Revisá el archivo antes de importar.');
  $('vectorApply').disabled=false
 }catch(e){$('vectorError').textContent=tr(e.message===vectorLarge?vectorLarge:vectorInvalid)}
}
function showVectors(d){
 vectorDraft={...d,index:0,revision,layer:active().id};
 $('vectorScale').value=100;$('vectorUnit').value='1';
 for(const key of ['vectorHint','importTools'])$(key).classList.toggle('hidden',!!d.object);
 for(const key of ['nodeHint','nodeTools'])$(key).classList.toggle('hidden',!d.object);
 $('unitLabel').classList.toggle('hidden',!d.unitless);
 $('vectorTitle').textContent=tr(d.object?'Editar nodos':'Vista previa vectorial');
 $('vectorApply').textContent=tr(d.object?'Aplicar cambios':'Incorporar al diseño');
 previewVectors();$('vectorDialog').showModal()
}
$('importVector').onclick=()=>{
 if(mode!=='design'||active().locked||!active().visible)return status('Elegí una capa visible y desbloqueada.');
 $('vectorFile').click()
};
$('vectorFile').onchange=async e=>{
 const f=e.target.files?.[0];e.target.value='';if(!f)return;
 const before=revision,layer=active().id;
 try{
  if(f.size>500000||!/[.](svg|dxf)$/i.test(f.name))throw Error();
  const source=await f.text();
  if(before!==revision||mode!=='design'||active().id!==layer)return;
  if(/[.]svg$/i.test(f.name))showVectors({root:safeSvg(source,true)});
  else{const {declared}=VECTORES.dxf(source);showVectors({unitless:!declared,source})}
 }catch{status(vectorInvalid)}
};
$('vectorUnit').onchange=previewVectors;$('vectorScale').oninput=previewVectors;
$('vectorCancel').onclick=()=>$('vectorDialog').close();
$('vectorDialog').onclose=()=>{vectorDraft=null};
$('vectorApply').onclick=()=>{
 const d=vectorDraft;
 try{
  if(d.revision!==revision||d.layer!==active().id||!commitVectors(vectorPaths(),d.object))throw Error();
  $('vectorDialog').close()
 }catch{$('vectorError').textContent=tr(vectorInvalid)}
};
function editablePath(o){
 const closed=o.type==='vector'?o.closed:o.type!=='line';
 const points=objectPoints({...o,operation:'mark',fill:'outline'}).map(p=>[p.x,p.y]);
 if(closed)points.pop();
 return {points,closed}
}
$('editNodes').onclick=()=>{
 const o=current();if(!o||locked(o)||o.group||mode!=='design'||!['vector','line','rect','ellipse'].includes(o.type))return;
 showVectors({object:o,paths:[editablePath(o)]})
};
function nodeAction(action,value){
 const d=vectorDraft,path=d.paths[0],pts=path.points,i=d.index;
 if(action==='select'&&Number.isInteger(value)&&pts[value])d.index=value;
 if((action==='x'||action==='y')&&Number.isFinite(value))pts[i][action==='x'?0:1]=value;
 if(action==='insert'&&(path.closed||i<pts.length-1)&&pts.length<16000){
  const next=pts[(i+1)%pts.length];pts.splice(i+1,0,pts[i].map((v,j)=>(v+next[j])/2));d.index++
 }
 if(action==='remove'&&pts.length>(path.closed?3:2)){pts.splice(i,1);d.index=Math.min(i,pts.length-1)}
 if(action==='close'&&pts.length>=3)path.closed=value;
 if(action==='reverse'){pts.reverse();d.index=pts.length-1-i}
 if(action==='mirrorX'||action==='mirrorY'){
  const b=VECTORES.box(pts),k=action==='mirrorX'?0:1,axis=k?2*b.y+b.h:2*b.x+b.w;
  for(const p of pts)p[k]=axis-p[k]
 }
 previewVectors()
}
$('nodeIndex').onchange=e=>nodeAction('select',Number(e.target.value)-1);
$('nodeX').onchange=e=>nodeAction('x',e.target.valueAsNumber);
$('nodeY').onchange=e=>nodeAction('y',e.target.valueAsNumber);
$('nodeClose').onchange=e=>nodeAction('close',e.target.checked);
for(const [key,action] of Object.entries({nodeAdd:'insert',nodeRemove:'remove',mirrorX:'mirrorX',mirrorY:'mirrorY',reversePath:'reverse'}))$(key).onclick=()=>nodeAction(action);
$('vectorCanvas').onclick=e=>{
 const d=vectorDraft;if(!d?.object)return;
 const r=e.currentTarget.getBoundingClientRect(),x=960*(e.clientX-r.left)/r.width,y=400*(e.clientY-r.top)/r.height;
 let best=Infinity,index=0;
 d.screen.forEach(([u,v],i)=>{const dist=Math.hypot(x-u,y-v);if(dist<best){best=dist;index=i}});
 nodeAction('select',index)
};
