// Mesa manual: las referencias visuales nunca escriben en el puerto.
const geom=TRAZAR_JOB.geometry;
const desk={step:10,snap:true,rulers:true,guides:{}};
const mm=v=>Number(v.toFixed(3));
const anchors=['Arriba a la izquierda','Arriba al centro','Arriba a la derecha','Centro a la izquierda','Centro de la pieza','Centro a la derecha','Abajo a la izquierda','Abajo al centro','Abajo a la derecha'];
function scopeObjects(){return current()?members(current()):editableObjects()}
function place(index){
 const items=scopeObjects(),b=bounds(items),p=project.piece;
 if(mode!=='design'||!b||items.some(locked)||!pieceValid()||!Number.isInteger(index)||index<0||index>8)return false;
 const freeX=p.w-2*p.margin-b.w,freeY=p.h-2*p.margin-b.h;
 if(Math.min(freeX,freeY)<-1e-7){status('El diseño no entra. Ampliá la pieza o reducí el diseño.');return false}
 const dx=p.x+p.margin+Math.max(0,freeX)*(index%3)/2-b.x;
 const dy=p.y+p.margin+Math.max(0,freeY)*Math.floor(index/3)/2-b.y;
 if(Math.hypot(dx,dy)<1e-8)return true;
 checkpoint();
 for(const o of items){o.x=Math.max(0,o.x+dx);o.y=Math.max(0,o.y+dy)}
 sync();status('Posición virtual actualizada');return true
}
function changeGeometry(o,k,v){
 if(o.locked||String(v).trim()===''||!Number.isFinite(Number(v))){syncProps();syncDesk();return false}
 const prev=geom(o),next={...o,[k]:Number(v)};
 if(k==='angle')next.angle=next.angle%360;
 if(k==='w'||k==='h')next[k]=clamp(next[k],o.type==='vector'?.01:1,2000);
 const g=geom(next);
 if(k==='angle'){next.x=prev.cx-g.w/2;next.y=prev.cy-g.h/2}
 if(g.w>project.width+1e-7||g.h>project.height+1e-7){
  status('El objeto supera la mesa.');syncProps();syncDesk();return false
 }
 next.x=clamp(next.x,0,Math.max(0,project.width-g.w));next.y=clamp(next.y,0,Math.max(0,project.height-g.h));
 checkpoint();Object.assign(o,next);sync();return true
}
function snapAxis(value,size,axis,skip=false){
 const width=axis==='x'?'w':'h',limit=axis==='x'?project.width:project.height;
 const max=Math.max(0,limit-size),raw=clamp(value,0,max);
 delete desk.guides[axis];
 if(skip||!desk.snap)return raw;
 const p=project.piece,scale=canvas.clientWidth/project.width||1;
 let best=6/scale,result=raw;
 function offer(target,offset){
  const pos=target-offset,d=Math.abs(pos-raw);
  if(pos>=-1e-7&&pos<=max+1e-7&&d<best){result=clamp(pos,0,max);best=d;desk.guides[axis]=target}
 }
 const offsets=[0,size/2,size];
 if(pieceValid())offsets.forEach((off,i)=>offer(p[axis]+p.margin+(p[width]-2*p.margin)*i/2,off));
 const moving=new Set(members(current()));
 for(const o of editableObjects()){
  if(moving.has(o))continue;
  const span=geom(o)[width];
  offsets.forEach((off,i)=>offer(o[axis]+span*i/2,off));
  offer(o[axis]+span,0);offer(o[axis],size);
 }
 if(desk.step)offer(Math.round(raw/desk.step)*desk.step,0);
 return result
}
function edgeGaps(b,p){
 return [b.x-p.x,b.y-p.y,p.x+p.w-b.x-b.w,p.y+p.h-b.y-b.h].map(mm)
}
function nearestGap(b){
 let min=Infinity;
 const moving=new Set(members(current()));
 for(const other of editableObjects()){
  if(moving.has(other))continue;
  const r=geom(other);
  min=Math.min(min,Math.hypot(Math.max(0,r.x-b.x-b.w,b.x-r.x-r.w),Math.max(0,r.y-b.y-b.h,b.y-r.y-r.h)));
 }
 return Number.isFinite(min)?mm(min)+' mm':'—'
}
function syncDesk(){
 const o=current(),items=scopeObjects(),b=bounds(items),fixed=items.some(locked);
 $('deskTools').classList.toggle('hidden',mode!=='design');
 $('deskPanel').classList.toggle('hidden',mode!=='design');
 $('deskTarget').textContent=tr(o?.group?'Grupo':o?'Objeto seleccionado':'Diseño completo');
 $('deskGrid').value=String(desk.step);$('deskSnap').checked=desk.snap;$('deskRulers').checked=desk.rulers;
 $('objAngle').value=o?mm(o.angle||0):0;$('objLock').checked=!!o?.locked;
 for(const id of ['objX','objY','objW','objH','objAngle'])$(id).disabled=fixed||!!o?.group&&!['objX','objY'].includes(id);
 $('centerDesign').disabled=!editableObjects().length||!pieceValid()||editableObjects().some(locked);
 $('deskLocked').classList.toggle('hidden',!fixed);
 anchors.forEach((s,i)=>{
  const btn=$('anchor'+i);btn.disabled=!b||fixed||!pieceValid();
  btn.title=tr(s);btn.setAttribute?.('aria-label',btn.title);
 });
 const gaps=b?edgeGaps(b,project.piece):[];
 $('edgeValues').textContent=b?gaps.map((v,i)=>['←','↑','→','↓'][i]+'\u00a0'+v).join('  '):'—';
 $('edgeValues').classList.toggle('outside',gaps.some(v=>v<project.piece.margin-1e-7));
 $('nearestGap').textContent=o?nearestGap(b):'—';
}
function drawRulers(w,h,d){
 const show=desk.rulers&&mode==='design';
 for(const vertical of [false,true]){
  const el=$(vertical?'ruleY':'ruleX');
  el.classList.toggle('hidden',!show);if(!show)continue;
  const length=vertical?h:w,extent=vertical?project.height:project.width,scale=length/extent;
  el.style.width=(vertical?22:w)+'px';el.style.height=(vertical?h:22)+'px';
  el.width=Math.max(1,Math.round((vertical?22:w)*d));el.height=Math.max(1,Math.round((vertical?h:22)*d));
  const c=el.getContext('2d');c.setTransform(d,0,0,d,0,0);
  if(vertical){c.translate(22,0);c.rotate(Math.PI/2)}
  c.fillStyle='#243543';c.fillRect(0,0,length,22);
  const step=[1,2,5,10,20,25,50,100,200,500,1000,2000].find(n=>n*scale>=40)||2000;
  c.font='10px monospace';
  for(let i=0;i<=extent*5/step;i++){
   const x=Math.round(i*step*scale/5);
   c.fillStyle=i%5?'#7790a4':'#bce7ff';
   c.fillRect(x,vertical?0:(i%5?18:14),1,i%5?4:8);
   if(i%5===0&&x<length-17)c.fillText(String(i*step/5),x+3,vertical?17:11)
  }
 }
}
function drawGuides(c){
 const {x,y}=desk.guides;
 if(x===undefined&&y===undefined)return;
 c.save();c.strokeStyle='#a62385';c.lineWidth=1/(canvas.clientWidth/project.width||1);c.beginPath();
 if(x!==undefined){c.moveTo(x,0);c.lineTo(x,project.height)}
 if(y!==undefined){c.moveTo(0,y);c.lineTo(project.width,y)}
 c.stroke();c.restore()
}
$('deskRulers').onchange=e=>{desk.rulers=e.target.checked;sizeCanvas()};
$('deskSnap').onchange=e=>{desk.snap=e.target.checked};
$('deskGrid').onchange=e=>{const n=Number(e.target.value);if([0,1,5,10,20,50].includes(n))desk.step=n;render()};
$('objLock').onchange=e=>{const o=current();if(!o)return;checkpoint();o.locked=e.target.checked;sync()};
$('objAngle').onchange=e=>updateProp('angle',e.target.value);
anchors.forEach((_,i)=>$('anchor'+i).onclick=()=>place(i));
function portableProject(){
 if(project.objects.some(o=>o.type==='vector'))return {...project,layers:listOf(),version:6};
 if(project.layers||project.objects.some(o=>o.group))return {...project,layers:listOf(),version:5};
 return {...project,version:project.objects.some(o=>o.angle||o.locked)?4:3}
}
