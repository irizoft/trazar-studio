// Distribución rectangular en la pieza virtual, sin modificar el diseño durante la vista previa.
const nestCanvas=$('nestCanvas'),nestEps=1e-7;
let nestZones=[],nestDrag=null,nestPreview=null;
function nestOverlap(a,b,gap=0){
 return a.x+a.w+gap>b.x+nestEps&&b.x+b.w+gap>a.x+nestEps&&
  a.y+a.h+gap>b.y+nestEps&&b.y+b.h+gap>a.y+nestEps
}
// Las franjas libres pueden solaparse. Cada colocación recorta todas las franjas.
function nestSubtract(free,box){
 const out=[];
 for(const r of free){
  if(!nestOverlap(r,box)){out.push(r);continue}
  const x=box.x+box.w,y=box.y+box.h;
  if(box.x>r.x+nestEps)out.push({...r,w:box.x-r.x});
  if(box.y>r.y+nestEps)out.push({...r,h:box.y-r.y});
  if(x<r.x+r.w-nestEps)out.push({...r,x,w:r.x+r.w-x});
  if(y<r.y+r.h-nestEps)out.push({...r,y,h:r.y+r.h-y})
 }
 // Eliminar franjas contenidas y acotar el coste en proyectos densos.
 out.sort((a,b)=>b.w*b.h-a.w*a.h);
 const kept=[];
 for(const a of out){
  if(!kept.some(b=>b.x<=a.x&&b.y<=a.y&&b.x+b.w>=a.x+a.w&&b.y+b.h>=a.y+a.h))kept.push(a);
  if(kept.length>=160)break
 }
 return kept
}
function nestUnits(one){
 const units=[],seen=new Set(),target=current();
 for(const o of project.objects){
  if(seen.has(o))continue;
  const items=members(o);items.forEach(v=>seen.add(v));
  const active=items.every(v=>included(layerFor(v)));
  const movable=active&&(!one||items.includes(target))&&!items.some(locked);
  if(active||items.some(v=>layerFor(v).visible))units.push({items,active,movable,...bounds(items)})
 }
 return units
}
function nestPack(request,free,gap,turn,compact){
 const placed=[];
 let bottom=0,right=0;
 for(const unit of request){
  let best=null,min=Infinity;
  for(const space of free){
   for(let rotate=0;rotate<=(turn?1:0);rotate++){
    const w=rotate?unit.h:unit.w,h=rotate?unit.w:unit.h;
    const dw=space.w-w-gap,dh=space.h-h-gap;
    if(Math.min(dw,dh)<-nestEps)continue;
    const score=compact?Math.min(dw,dh)*10000+Math.max(dw,dh):(space.y+h)*10000+space.x;
    if(score<min){min=score;best={unit,rotate,x:space.x,y:space.y,w,h}}
   }
  }
  if(!best)continue;
  placed.push(best);bottom=Math.max(bottom,best.y+best.h);right=Math.max(right,best.x+best.w);
  free=nestSubtract(free,{...best,w:best.w+gap,h:best.h+gap})
 }
 return {placed,bottom,right}
}
function nestPlan({count,gap,margin,one=false,turn=false,zones=[]}){
 const p={...project.piece,margin},fixed=[],placed=[];
 const fail=error=>({error,p,fixed,placed,total:0,percent:0,zones});
 if(!Number.isInteger(count)||count<1||count>500||!Number.isFinite(gap)||gap<0||gap>2000||
  !Number.isFinite(margin)||margin<0||margin>100||!pieceValid(p))
  return fail('Revisá la cantidad, la separación y el margen.');
 const units=nestUnits(one),moving=units.filter(u=>u.movable);
 fixed.push(...units.filter(u=>!u.movable));
 if(!moving.length)return fail('No hay piezas disponibles para distribuir.');
 const originals=moving.flatMap(u=>u.items);
 const limit='La propuesta supera los límites del proyecto. Reducí las copias.';
 if(project.objects.length+(count-1)*originals.length>500)return fail(limit);
 const nodes=items=>items.reduce((n,o)=>n+(o.nodes?.length||0),0);
 if(nodes(project.objects)+(count-1)*nodes(originals)>16000)return fail(limit);
 if(count>1&&originals.some(o=>o.type==='image')){
  const bytes=v=>new TextEncoder().encode(JSON.stringify(v,null,2)).length;
  if(bytes(portableProject())+(count-1)*bytes(originals)>29e6)return fail(limit)
 }
 const usable={x:p.x+margin,y:p.y+margin,w:p.w-2*margin,h:p.h-2*margin};
 let free=[{...usable,w:usable.w+gap,h:usable.h+gap}];
 const fixedParts=fixed.filter(u=>u.active);
 const conflict=fixedParts.some((u,i)=>!u.items.every(o=>objectFits(o,p))||
  zones.some(z=>nestOverlap(u,z,gap))||fixedParts.slice(i+1).some(b=>nestOverlap(u,b,gap)));
 for(const box of [...fixed,...zones])free=nestSubtract(free,{...box,w:box.w+gap,h:box.h+gap});
 const request=moving.flatMap(unit=>Array.from({length:count},(_,copy)=>({...unit,copy})));
 request.sort((a,b)=>b.w*b.h-a.w*a.h);
 const a=nestPack(request,free,gap,turn,true);
 request.sort((a,b)=>Math.max(b.w,b.h)-Math.max(a.w,a.h));
 const b=nestPack(request,free,gap,turn,false);
 const best=[a,b].sort((u,v)=>v.placed.length-u.placed.length||u.bottom-v.bottom||u.right-v.right)[0];
 const total=request.length,area=[...best.placed,...fixedParts].reduce((n,r)=>n+r.w*r.h,0);
 const error=conflict?'Revisá las piezas fijas y las zonas excluidas.':best.placed.length<total?'No se ubicaron todas las piezas. Ajustá la propuesta.':'';
 return {p,fixed,zones,placed:best.placed,total,percent:conflict?null:100*area/(usable.w*usable.h),error}
}
function nestObjects(slot){
 const {unit,rotate,x,y}=slot;
 return unit.items.map(o=>{
  const dx=o.x-unit.x,dy=o.y-unit.y;
  if(!rotate)return {...o,x:x+dx,y:y+dy};
  return {...o,x:x+unit.h-dy-geom(o).h,y:y+dx,angle:((o.angle||0)+90)%360}
 })
}
function nestApply(plan){
 if(mode!=='design'||!plan||plan.error||!plan.total||plan.placed.length!==plan.total)return false;
 const replacements=new Map(),copies=[];
 for(const slot of plan.placed){
  const group=slot.unit.copy&&slot.unit.items[0].group?id():null;
  for(const o of nestObjects(slot)){
   if(!objectFits(o,plan.p))return false;
   if(!slot.unit.copy)replacements.set(o.id,o);
   else{
    const copy=JSON.parse(JSON.stringify(o));copy.id=id();if(group)copy.group=group;
    copies.push(copy)
   }
  }
 }
 const objects=project.objects.map(o=>replacements.get(o.id)||o).concat(copies);
 TRAZAR_JOB.validateLayers({...project,objects});TRAZAR_JOB.validateVectors(objects);
 checkpoint();project.objects=objects;project.piece=plan.p;marked.clear();sync();status('Distribución aplicada');return true
}
function nestPaint(extra){
 const {p,placed,fixed,zones}=nestPreview,c=nestCanvas.getContext('2d');
 const scale=1100/Math.max(p.w,p.h);
 nestCanvas.width=Math.max(1,Math.round(p.w*scale));nestCanvas.height=Math.max(1,Math.round(p.h*scale));
 c.setTransform(scale,0,0,scale,-p.x*scale,-p.y*scale);
 function box(b,color){c.fillStyle=color;c.fillRect(b.x,b.y,b.w,b.h)}
 box(p,'#c3d0db');
 if(pieceValid(p))box({x:p.x+p.margin,y:p.y+p.margin,w:p.w-2*p.margin,h:p.h-2*p.margin},'#f8fbff');
 for(const f of fixed)box(f,'#8295aa');
 for(const b of placed){
  box(b,'#b8e4ed');c.strokeStyle='#168297';c.lineWidth=1.5/scale;c.strokeRect(b.x,b.y,b.w,b.h);
  for(const o of nestObjects(b))objectDraw(c,o,false)
 }
 for(const z of zones)box(z,'#d84f59bb');
 if(extra)box(extra,'#dc536299')
}
function nestRefresh(){
 const number=id=>String($(id).value).trim()===''?NaN:Number($(id).value);
 nestPreview=nestPlan({count:number('nestCount'),gap:number('nestGap'),margin:number('nestMargin'),
  one:$('nestOne').checked,turn:$('nestTurn').checked,zones:nestZones});
 const {error,placed,total,percent}=nestPreview;
 $('nestStats').textContent=tr('Piezas ubicadas')+' · '+placed.length+' / '+total+'\n'+tr('Ocupación estimada por cajas')+' · '+(percent===null?'—':percent.toFixed(1)+' %');
 $('nestError').textContent=tr(error);$('nestApply').disabled=!!error;
 $('nestRemove').disabled=!nestZones.length;nestPaint()
}
$('nestOpen').onclick=()=>{
 if(mode!=='design')return;
 nestZones=[];nestDrag=null;$('nestMargin').value=project.piece.margin;
 $('nestCount').value=1;$('nestGap').value=2;$('nestTurn').checked=false;
 $('nestOne').disabled=!current();$('nestOne').checked=false;
 nestRefresh();$('nestDialog').showModal()
};
for(const id of ['nestMargin','nestCount','nestGap','nestTurn','nestOne'])$(id).oninput=nestRefresh;
$('nestCancel').onclick=()=>$('nestDialog').close();
$('nestApply').onclick=()=>{nestRefresh();if(nestApply(nestPreview))$('nestDialog').close()};
$('nestRemove').onclick=()=>{nestZones.pop();nestRefresh()};
function nestPoint(e){
 const r=nestCanvas.getBoundingClientRect(),p=project.piece;
 return {x:p.x+p.w*clamp((e.clientX-r.left)/r.width,0,1),y:p.y+p.h*clamp((e.clientY-r.top)/r.height,0,1)}
}
function nestZone(e){
 const a=nestDrag,b=nestPoint(e);
 return {x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(b.x-a.x),h:Math.abs(b.y-a.y)}
}
nestCanvas.onpointerdown=e=>{
 if(e.button!==0||nestDrag)return;
 nestCanvas.setPointerCapture(e.pointerId);nestDrag={...nestPoint(e),id:e.pointerId}
};
nestCanvas.onpointermove=e=>{if(nestDrag?.id===e.pointerId)nestPaint(nestZone(e))};
nestCanvas.onpointerup=e=>{
 if(nestDrag?.id!==e.pointerId)return;
 const z=nestZone(e);nestDrag=null;
 if(z.w>.01&&z.h>.01)nestZones.push(z);
 nestRefresh()
};
nestCanvas.onlostpointercapture=()=>{if(nestDrag){nestDrag=null;nestPaint()}};
