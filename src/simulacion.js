// Reproductor local. La lectura no modifica la aprobación ni comparte su animación.
let routeReview=null;
const routeColors={engrave:'#49d7bd',mark:'#c59bff',cut:'#ff8069',work:'#f7cf69',travel:'#8bb4df'};
const routeLabels={engrave:'Grabado',mark:'Marcado vectorial',cut:'Corte',work:'Trabajo',travel:'Movimientos sin grabado'};
function routeName(id){
 const i=project.objects.findIndex(o=>o.id===id);
 if(i<0)return '';
 const o=project.objects[i];
 return '#'+(i+1)+' '+(o.type==='text'?o.text:tr(label[o.type]))+' · '+layerName(layerFor(o))
}
function routePlan(p,result=null){
 const blocks=[];let seconds=0,total=0,air=0,last={x:0,y:0};
 function append(a,b,travel,feed,source,code='',power=null){
  const len=a&&b?Math.hypot(b.x-a.x,b.y-a.y):0;
  if(!code&&len<1e-8)return;
  const speed=feed??p.speed,start=seconds,offset=total;
  if(!Number.isFinite(speed)||speed<=0)throw Error('Ingresá límites y parámetros de trabajo válidos.');
  seconds+=len*60/speed;total+=len;if(travel)air+=len;
  blocks.push({a,b,len,start,end:seconds,offset,op:travel?'travel':source?.operation||'work',source,code,feed:speed,power})
 }
 if(result){
  // El primer G0 fija la posición inicial. No se inventa el recorrido anterior.
  const byBlock=new Map(result.segments.map(s=>[s.block,s]));
  const first=result.segments[0];last=first?{x:first.x,y:p.height-first.y}:null;
  let positioned=false;
  result.lines.forEach((code,i)=>{
   const s=byBlock.get(i);
   if(!s){
    if(/[XY]/.test(code))positioned=true;
    const known=positioned?last:null;
    append(known,known,true,null,null,code);return
   }
   last={x:s.nx,y:p.height-s.ny};
   append({x:s.x,y:p.height-s.y},last,!s.emitting,s.feed,s.source,code,s.power)
  })
 }else{
  for(const o of planned(p)){
   const points=objectPoints(o),passes=o.settings.passes??p.passes;
   for(let pass=1;pass<=passes;pass++){
    const src={id:o.id,operation:o.operation,pass,passes};
    for(const [i,point] of points.entries()){
     append(last,point,i===0,i===0?null:o.settings.feed,src);last=point
    }
   }
  }
 }
 const seen=new Set(),repeated=[];
 for(const [i,b] of blocks.entries()){
  if(!b.len||b.op==='travel'||b.source?.pass>1)continue;
  const key=segmentKey(b.a,b.b);
  if(!key)continue;
  if(seen.has(key))repeated.push(i);else seen.add(key)
 }
 return {blocks,seconds,total,air,repeated}
}
function routePosition(plan,time,index){
 const t=clamp(time,0,plan.seconds),bs=plan.blocks;
 if(!bs.length)return null;
 if(index===undefined){
  let lo=0,hi=bs.length-1;
  while(lo<hi){const mid=(lo+hi)>>1;if(bs[mid].end<=t)lo=mid+1;else hi=mid}
  index=t===0?0:lo
 }
 const s=bs[index],fraction=s.end>s.start?clamp((t-s.start)/(s.end-s.start),0,1):1;
 return {index,s,t,mm:s.offset+s.len*fraction,point:s.a?{x:s.a.x+(s.b.x-s.a.x)*fraction,y:s.a.y+(s.b.y-s.a.y)*fraction}:null}
}
function routeClock(seconds){
 const n=Math.round(seconds*10);
 return [Math.floor(n/36000),Math.floor(n/600)%60,Math.floor(n/10)%60].map(v=>String(v).padStart(2,'0')).join(':')+'.'+n%10
}
function routeStroke(c,s,end,scale,done){
 if(!s.len||s.op==='travel'&&!$('routeTravel').checked)return;
 c.strokeStyle=routeColors[s.op];c.lineWidth=(done?3.8:1.8)/scale;
 c.setLineDash(s.op==='travel'?[7/scale,5/scale]:[]);
 c.beginPath();c.moveTo(s.a.x,s.a.y);c.lineTo(end.x,end.y);c.stroke()
}
function routeBackground(r){
 const canvas=$('routeCanvas'),bg=document.createElement('canvas');
 bg.width=canvas.width;bg.height=canvas.height;
 const c=bg.getContext('2d'),{width:w,height:h,piece:p}=project;
 const scale=Math.min((bg.width-44)/w,(bg.height-44)/h);
 const matrix=[scale,0,0,scale,(bg.width-w*scale)/2,(bg.height-h*scale)/2];
 c.setTransform(...matrix);c.fillStyle='#192738';c.fillRect(0,0,w,h);
 c.fillStyle='#24384a';c.fillRect(p.x,p.y,p.w,p.h);
 c.lineWidth=1.6/scale;c.strokeStyle='#73cbac';c.setLineDash([6/scale,4/scale]);
 if(pieceValid())c.strokeRect(p.x+p.margin,p.y+p.margin,p.w-2*p.margin,p.h-2*p.margin);
 c.setLineDash([]);
 if(!r.imported&&$('routeDesign').checked){
  c.save();c.fillStyle='#c3d3e0';c.fillRect(p.x,p.y,p.w,p.h);
  for(const o of planned())objectDraw(c,o,false);
  c.fillStyle='#122537a6';c.fillRect(0,0,w,h);c.restore();
  c.strokeStyle='#73cbac';if(pieceValid())c.strokeRect(p.x+p.margin,p.y+p.margin,p.w-2*p.margin,p.h-2*p.margin)
 }
 c.globalAlpha=.28;
 if($('routeFuture').checked)for(const s of r.plan.blocks)routeStroke(c,s,s.b,scale,false);
 const ink=document.createElement('canvas');ink.width=bg.width;ink.height=bg.height;
 Object.assign(r,{bg,ink,matrix,scale,drawn:0})
}
// La flecha indica el sentido del bloque activo, incluso en pasadas superpuestas.
function drawHead(c,{point,s},scale){
 c.save();c.translate(point.x,point.y);c.scale(1/scale,1/scale);
 c.setLineDash([]);c.fillStyle='#fff';c.strokeStyle='#081420';c.lineWidth=3;
 if(s.len){
  c.rotate(Math.atan2(s.b.y-s.a.y,s.b.x-s.a.x));
  c.beginPath();c.moveTo(19,0);c.lineTo(9,-7);c.lineTo(9,7);c.closePath();c.fill();c.stroke()
 }
 c.beginPath();c.arc(0,0,9,0,Math.PI*2);c.fill();c.stroke();
 c.fillStyle=routeColors[s.op];c.beginPath();c.arc(0,0,5,0,Math.PI*2);c.fill();c.restore()
}
function drawRoute(r,pos){
 const {scale,matrix,ink,bg}=r,c=$('routeCanvas').getContext('2d'),paint=ink.getContext('2d');
 if(pos.index<r.drawn){paint.setTransform(1,0,0,1,0,0);paint.clearRect(0,0,ink.width,ink.height);r.drawn=0}
 paint.setTransform(...matrix);
 while(r.drawn<pos.index){const s=r.plan.blocks[r.drawn++];routeStroke(paint,s,s.b,scale,true)}
 c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,bg.width,bg.height);c.drawImage(bg,0,0);c.drawImage(ink,0,0);
 c.setTransform(...matrix);
 if(pos.point){
  routeStroke(c,pos.s,pos.point,scale,true);
  drawHead(c,pos,scale)
 }
}
function showRoute(time,index){
 const r=routeReview;if(!r)return;
 const pos=routePosition(r.plan,time,index);if(!pos)return;
 const {s,t,point}=pos;r.pos=pos;
 $('routeBlock').textContent=tr('Bloque')+' '+(pos.index+1)+' / '+r.plan.blocks.length;
 $('routeTime').textContent=tr('Recorrido del cabezal')+' · '+Math.floor(100*pos.mm/r.plan.total)+'% · '+mm(pos.mm)+' mm · '+routeClock(t);
 $('routeSeek').value=Math.round(t/r.plan.seconds*10000);
 $('routePrev').disabled=pos.index===0&&t===0;
 $('routeNext').disabled=pos.index===r.plan.blocks.length-1&&t===r.plan.seconds;
 $('routePlay').textContent=tr(r.playing?'Pausar':'Reproducir');
 const details=[tr(s.len||s.a&&/[XY]/.test(s.code)?routeLabels[s.op]:'Preparación sin movimiento')];
 if(s.source)details.push(routeName(s.source.id),tr('Pasada')+' '+s.source.pass+'/'+s.source.passes);
 if(point&&(s.len||/[XY]/.test(s.code)))details.push('X '+mm(point.x)+' · Y '+mm(point.y)+' mm');
 if(s.len)details.push('F '+mm(s.feed)+(s.power!=null?' · S '+s.power:''));
 $('routeDetail').textContent=details.join(' · ');$('routeCode').textContent=s.code;
 drawRoute(r,pos)
}
function pauseReview(){
 const r=routeReview;if(!r)return;
 r.playing=false;r.last=null;if(r.frame!=null)cancelAnimationFrame(r.frame);r.frame=null;
 $('routePlay').textContent=tr('Reproducir')
}
function closeReview(){
 pauseReview();routeReview=null;if($('routeDialog').open)$('routeDialog').close()
}
function reviewTick(now){
 const r=routeReview;if(!r?.playing)return;
 if(r.revision!==revision||r.job&&(!jobCurrent()||r.job!==jobPrepared)){closeReview();return}
 const next=r.pos.t+clamp(now-(r.last??now),0,200)/1000*Number($('routeRate').value);
 r.last=now;
 if(next>=r.plan.seconds)pauseReview();
 showRoute(next);
 if(r.playing)r.frame=requestAnimationFrame(reviewTick)
}
function stepReview(by){
 const r=routeReview;if(!r)return;
 pauseReview();
 const i=by>0&&r.pos.t<r.pos.s.end?r.pos.index:clamp(r.pos.index+by,0,r.plan.blocks.length-1);
 if(by<0&&r.pos.index===0)showRoute(0,0);
 else showRoute(r.plan.blocks[i].end,i)
}
function openReview(fromJob=false){
 if(routeReview||trialActive()||framing||mode==='run'&&running?.state==='running')return false;
 if(fromJob&&(!jobCurrent()||jobBusy))return false;
 const job=fromJob?jobPrepared:null,plan=routePlan(project,job?.result);
 if(!plan.seconds)return false;
 const imported=!!(job&&jobInput);
 const r=routeReview={plan,revision,job,imported,playing:false};
 $('routeSource').textContent=job?tr('G-Code validado')+' · '+job.name:tr('Diseño aproximado');
 $('routeHint').classList.toggle('hidden',!!job);
 $('routeDesign').disabled=imported;$('routeDesign').checked=!imported;
 $('routeTravel').checked=true;$('routeFuture').checked=false;
 $('routeLength').textContent=mm(plan.total)+' mm';$('routeDuration').textContent=routeClock(plan.seconds);
 $('routeAir').textContent=mm(plan.air)+' mm · G0 ≈ '+mm(project.speed)+' mm/min';
 $('routeRepeat').textContent=tr('Segmentos repetidos')+' · '+plan.repeated.length+' →';
 $('routeRepeat').classList.toggle('hidden',!plan.repeated.length);
 routeBackground(r);showRoute(0);$('routeDialog').showModal();return true
}
$('reviewDesign').onclick=()=>openReview();
$('animateHead').onclick=()=>{if(openReview())$('routePlay').onclick()};
$('routeRepeat').onclick=()=>{
 const r=routeReview;if(!r?.plan.repeated.length)return;
 pauseReview();
 const i=r.plan.repeated.find(j=>j>r.pos.index)??r.plan.repeated[0];
 showRoute(r.plan.blocks[i].end,i)
};
$('reviewJob').onclick=()=>openReview(true);
$('routePrev').textContent='◀';$('routeNext').textContent='▶';
$('routePrev').onclick=()=>stepReview(-1);$('routeNext').onclick=()=>stepReview(1);
$('routeBack').onclick=closeReview;$('routeDialog').onclose=()=>{if(!$('routeDialog').open)closeReview()};
for(const rate of [.25,.5,1,2,5,10,25,100]){const opt=node('option',rate+'×');opt.value=rate;$('routeRate').append(opt)}
$('routeRate').value='1';
$('routeSeek').oninput=e=>{pauseReview();if(routeReview)showRoute(routeReview.plan.seconds*Number(e.target.value)/10000)};
for(const key of ['routeTravel','routeDesign','routeFuture'])$(key).onchange=()=>{if(routeReview){routeBackground(routeReview);showRoute(routeReview.pos.t,routeReview.pos.index)}};
$('routePlay').onclick=()=>{
 const r=routeReview;if(!r)return;
 if(r.playing){pauseReview();return}
 if(r.pos.t>=r.plan.seconds)showRoute(0);
 r.playing=true;r.last=null;r.frame=requestAnimationFrame(reviewTick);$('routePlay').textContent=tr('Pausar')
};

// La superficie conserva el fondo y los tramos terminados. El tramo en curso y el
// cabezal se dibujan aparte para no acumular marcas al pausar o cambiar de tamaño.
const runSurfaces=new WeakMap(),runLanguages=new WeakMap();
function virtualStroke(c,seg,end){
 c.beginPath();c.moveTo(seg.a.x,seg.a.y);c.lineTo(end.x,end.y);
 c.strokeStyle=seg.travel?'#8bb4df':'#55ffd3';c.setLineDash(seg.travel?[3,2]:[]);c.stroke()
}
function renderVirtualRun(c,w,h,r){
 const key=[w,h,language,revision,lowResource,virtual.obstacle].join('|');
 let layer=runSurfaces.get(r);
 if(!layer||layer.key!==key||r.distance<layer.distance){
  const img=document.createElement('canvas');img.width=w;img.height=h;
  const paint=img.getContext('2d');
  renderTo(paint,w,h,'run',true);
  layer={key,img,paint,drawn:0,distance:0};runSurfaces.set(r,layer)
 }
 const {paint,img}=layer,{segments}=r.plan;
 paint.save();paint.setTransform(w/project.width,0,0,h/project.height,0,0);
 paint.lineWidth=.9;paint.globalAlpha=.7;
 while(layer.drawn<segments.length&&segments[layer.drawn].end<=r.distance){
  const seg=segments[layer.drawn++];virtualStroke(paint,seg,seg.b)
 }
 paint.restore();layer.distance=r.distance;
 c.save();c.setTransform(1,0,0,1,0,0);c.drawImage(img,0,0);
 c.setTransform(w/project.width,0,0,h/project.height,0,0);
 const seg=segments[layer.drawn],pt=positionAt(r.plan,r.distance);
 if(seg&&r.distance>seg.offset){c.save();c.lineWidth=.9;c.globalAlpha=.7;virtualStroke(c,seg,pt);c.restore()}
 if(r.state!=='cancelled')headMarker(c,pt);
 c.restore()
}
