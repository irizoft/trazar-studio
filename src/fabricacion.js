/* TRAZAR STUDIO v0.4 · preparación offline · sin conexión de fabricación física.
 * Fuente embebida en dist/index.html por tools/embed.cjs. Sin dependencias. */
const TRAZAR_JOB=(()=>{
 const MAX_BYTES=500000,MAX_LINES=20000,MAX_PIXELS=350000;
 const err=(key,line=0)=>{const e=new Error(key);e.line=line;throw e};
 const num=n=>typeof n==='number'&&Number.isFinite(n);
 const within=(v,a,b)=>num(v)&&v>=a-1e-7&&v<=b+1e-7;
 const round=n=>Number(n.toFixed(3));
 const messages=Object.freeze({
  emptyRaster:'Un objeto quedó sin píxeles para grabar. Revisá el contraste y la resolución.',
  size:'Archivo demasiado grande o vacío.',syntax:'Comando G-Code no admitido.',setup:'Falta una configuración explícita y compatible.',limit:'Trayectoria fuera de los límites declarados.',power:'Potencia o velocidad fuera del límite declarado.',safe:'Secuencia de apagado o movimiento no admitida.',empty:'El trabajo no contiene una trayectoria de grabado o corte.',geometry:'Geometría o pieza incompatible.',raster:'Imagen no disponible o rasterizado demasiado grande.',params:'Ingresá límites y parámetros de trabajo válidos.'
 });
 function limits(c){
  if(!c||!within(c.width,1,2000)||!within(c.height,1,2000)||!within(c.sMax,1,100000)||!within(c.maxFeed,1,100000))err(messages.params);
  const p=c.piece;
  if(!p||!within(p.x,0,c.width)||!within(p.y,0,c.height)||!within(p.w,1,c.width-p.x)||!within(p.h,1,c.height-p.y)||!within(p.margin,0,100)||p.w<=2*p.margin||p.h<=2*p.margin)err(messages.geometry);
  // G-Code: origen de trabajo abajo a la izquierda; lienzo: arriba a la izquierda.
  return {width:c.width,height:c.height,sMax:c.sMax,maxFeed:c.maxFeed,area:{xmin:p.x+p.margin,xmax:p.x+p.w-p.margin,ymin:c.height-p.y-p.h+p.margin,ymax:c.height-p.y-p.margin}};
 }
 function normalizeBlock(raw,i){
  if(raw.length>256||/[^\x20-\x7e\t]/.test(raw))err(messages.syntax,i);
  let line=raw.split(';')[0];
  line=line.replace(/\([^()]*\)/g,'').trim().toUpperCase();
  if(!line)return [];
  if(/[()$%!~?]/.test(line))err(messages.syntax,i);
  let tokens=[],pos=0;
  while(pos<line.length){
   if(/\s/.test(line[pos])){pos++;continue}
   const m=/^([A-Z])([+-]?(?:\d+(?:\.\d*)?|\.\d+))/.exec(line.slice(pos));
   if(!m||m[2].length>15||!Number.isFinite(Number(m[2]))||Math.abs(Number(m[2]))>1000000||(m[2].split('.')[1]||'').length>6)err(messages.syntax,i);
   tokens.push([m[1],Number(m[2])]);pos+=m[0].length;
  }
  return tokens;
 }
 function inspect(code,config){
  const c=limits(config);
  if(typeof code!=='string'||!code.trim()||code.length>MAX_BYTES)err(messages.size);
  const raw=code.replace(/^\uFEFF/,'').split(/\r\n|\n|\r/);
  if(raw.length>MAX_LINES+1)err(messages.size);
  let mm=false,abs=false,plane=false,feedMode=false,explicitOff=false,dynamic=false,ended=false,x=null,y=null,feed=null,power=0,modal=null,lit=0,distance=0,lines=[],bounds=null,segments=[];
  const area=c.area;
  for(let k=0;k<raw.length;k++){
   const i=k+1,t=normalizeBlock(raw[k],i);if(!t.length)continue;
   if(lines.length>=MAX_LINES)err(messages.size,i);
   const scalars=new Map(),gs=[],ms=[];
   for(const [letter,value] of t){
    if(letter==='G'){if(![0,1,17,21,90,94].includes(value)||gs.includes(value))err(messages.syntax,i);gs.push(value)}
    else if(letter==='M'){if(![4,5].includes(value)||ms.length)err(messages.syntax,i);ms.push(value)}
    else{if(!['X','Y','F','S'].includes(letter)||scalars.has(letter))err(messages.syntax,i);scalars.set(letter,value)}
   }
   if(gs.filter(g=>g===0||g===1).length>1)err(messages.syntax,i);
   if(gs.includes(21))mm=true;if(gs.includes(90))abs=true;if(gs.includes(17))plane=true;if(gs.includes(94))feedMode=true;
   if(ms.includes(5)){if(scalars.has('X')||scalars.has('Y')||gs.some(g=>g===0||g===1))err(messages.safe,i);dynamic=false;explicitOff=true;ended=true;power=0}
   if(ms.includes(4)){
    if(!explicitOff||!mm||!abs||!plane||!feedMode||scalars.has('X')||scalars.has('Y')||gs.some(g=>g===0||g===1))err(messages.setup,i);
    dynamic=true;ended=false;if(scalars.has('S')&&scalars.get('S')!==0)err(messages.safe,i);
   }
   if(scalars.has('F')){
    if(!mm||!feedMode)err(messages.setup,i);
    feed=scalars.get('F');if(!within(feed,1,c.maxFeed))err(messages.power,i);
   }
   if(scalars.has('S')){power=scalars.get('S');if(!within(power,0,c.sMax))err(messages.power,i);if(ms.includes(5)&&power!==0)err(messages.safe,i)}
   if(gs.includes(0))modal=0;if(gs.includes(1))modal=1;
   const motion=scalars.has('X')||scalars.has('Y');
   if(!motion&&scalars.has('S')&&power>0)err(messages.safe,i);
   if(motion){
    if(!mm||!abs||!plane||!feedMode||!explicitOff||modal===null)err(messages.setup,i);
    const nx=scalars.has('X')?scalars.get('X'):x,ny=scalars.has('Y')?scalars.get('Y'):y;
    if(!within(nx,0,c.width)||!within(ny,0,c.height))err(messages.limit,i);
    if(modal===0&&power!==0)err(messages.safe,i);
    if(modal===1&&(!num(feed)||x===null||y===null))err(messages.setup,i);
    if(x===null||y===null){if(modal!==0||!scalars.has('X')||!scalars.has('Y'))err(messages.setup,i)}
    else {
     const d=Math.hypot(nx-x,ny-y);distance+=d;
     const emitting=modal===1&&power>0;
     if(emitting){
      if(!dynamic||d<=1e-7||!scalars.has('S'))err(messages.safe,i);
      if(!within(x,area.xmin,area.xmax)||!within(nx,area.xmin,area.xmax)||!within(y,area.ymin,area.ymax)||!within(ny,area.ymin,area.ymax))err(messages.limit,i);
      lit++;
      const a={xmin:Math.min(x,nx),xmax:Math.max(x,nx),ymin:Math.min(y,ny),ymax:Math.max(y,ny)};
      bounds=bounds?{xmin:Math.min(bounds.xmin,a.xmin),xmax:Math.max(bounds.xmax,a.xmax),ymin:Math.min(bounds.ymin,a.ymin),ymax:Math.max(bounds.ymax,a.ymax)}:a;
     }
     if(d>1e-7)segments.push({x,y,nx,ny,emitting,block:lines.length,line:i,feed:modal===1?feed:null,power});
    }
    x=nx;y=ny;
   }
   // Nunca ejecutar directamente el texto de entrada: solo la representación analizada.
   lines.push(t.map(([k,v])=>k+String(v)).join(' '));
  }
  if(!lit)err(messages.empty);
  if(!ended||dynamic||power!==0||!/^M5(?: S0)?$/.test(lines.at(-1)))err(messages.safe,raw.length);
  // La salida ASCII incluye espacios entre palabras y el salto final.
  const normalized=lines.join('\n')+'\n';
  if(normalized.length>MAX_BYTES)err(messages.size);
  return {code:normalized,lines,bounds,distance:round(distance),lit,segments};
 }
 function vectorPoints(o){
  const points=o.nodes.map(([x,y])=>({x:o.x+x*o.w,y:o.y+y*o.h}));
  if(o.closed)points.push(points[0]);
  return points
 }
 function validateVectors(objects){
  let count=0;
  for(const o of objects)if(o.type==='vector'){
   if(!Array.isArray(o.nodes)||typeof o.closed!=='boolean'||o.nodes.length<(o.closed?3:2)||
     (count+=o.nodes.length)>16000||o.fill!=='outline'||!within(o.w,.01,2000)||!within(o.h,.01,2000)||
     !num(o.x)||!num(o.y))err(messages.geometry);
   for(let i=0;i<o.nodes.length;i++){
    const p=o.nodes[i],prev=o.nodes[i-1]||(o.closed?o.nodes.at(-1):null);
    if(!Array.isArray(p)||p.length!==2||!p.every(v=>num(v)&&v>=0&&v<=1)||
       (prev&&prev[0]===p[0]&&prev[1]===p[1]))err(messages.geometry)
   }
  }
 }
 function polygon(o){
  if(o.type==='vector')return vectorPoints(o);
  if(o.type==='line')return [{x:o.x,y:o.y},{x:o.x+o.w,y:o.y+o.h}];
  if(o.type==='rect')return [{x:o.x,y:o.y},{x:o.x+o.w,y:o.y},{x:o.x+o.w,y:o.y+o.h},{x:o.x,y:o.y+o.h},{x:o.x,y:o.y}];
  if(o.type==='ellipse'){
   const n=Math.max(32,Math.min(160,Math.ceil(Math.PI*Math.max(o.w,o.h)/2)));
   return Array.from({length:n+1},(_,i)=>({x:o.x+o.w*(.5+.5*Math.cos(i/n*2*Math.PI)),y:o.y+o.h*(.5+.5*Math.sin(i/n*2*Math.PI))}));
  }
  err(messages.geometry);
 }
 function rasterPaths(o,res,mask){
  const w=Math.ceil(o.w/res),h=Math.ceil(o.h/res);
  if(w*h>MAX_PIXELS||!mask||mask.length!==w*h)err(messages.raster);
  const paths=[];const dx=o.w/w,dy=o.h/h;
  for(let row=0;row<h;row++){
   const rs=[];let col=0;
   while(col<w){while(col<w&&!mask[row*w+col])col++;const start=col;while(col<w&&mask[row*w+col])col++;if(col>start){const y=o.y+(row+.5)*dy;rs.push([{x:o.x+start*dx,y},{x:o.x+col*dx,y}])}}
   if(row%2)paths.push(...rs.reverse().map(p=>p.reverse()));else paths.push(...rs);
   if(paths.length>MAX_LINES/3)err(messages.size);
  }
  return paths;
 }
 // X e Y son la esquina superior izquierda de la envolvente girada.
 // El ancho y el alto originales se conservan en el sistema local del objeto.
 function geometry(o){
  const angle=o.angle===undefined?0:o.angle;
  if(!within(angle,-360,360)||!num(o.w)||!num(o.h)||o.w<=0||o.h<=0)err(messages.geometry);
  const rad=angle*Math.PI/180;
  const cos=angle%90===0?Math.round(Math.cos(rad)):Math.cos(rad);
  const sin=angle%90===0?Math.round(Math.sin(rad)):Math.sin(rad);
  const w=Math.abs(o.w*cos)+Math.abs(o.h*sin),h=Math.abs(o.h*cos)+Math.abs(o.w*sin);
  const cx=o.x+w/2,cy=o.y+h/2,ox=o.x+o.w/2,oy=o.y+o.h/2;
  function point(q){
   if(!angle)return q;
   const dx=q.x-ox,dy=q.y-oy;
   return {x:cx+dx*cos-dy*sin,y:cy+dx*sin+dy*cos};
  }
  return {x:o.x,y:o.y,w,h,cx,cy,ox,oy,rad,point};
 }
 // Una sola definición de orden y operaciones para simulación y archivo.
 const baseLayer=Object.freeze({id:'base',name:'',operation:'object',visible:true,enabled:true,locked:false});
 function layerList(p){return p.layers===undefined?[baseLayer]:p.layers}
 function validateLayers(p){
  validateVectors(p.objects);
  const layers=layerList(p),ids=new Set(),groups=new Map();
  const validId=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(v);
  if(!Array.isArray(layers)||!layers.length||layers.length>64)err(messages.geometry);
  for(const l of layers){
   if(!l||!validId(l.id)||ids.has(l.id)||typeof l.name!=='string'||l.name.length>60||
     !['object','engrave','mark','cut','reference'].includes(l.operation)||
     !['visible','enabled','locked'].every(k=>typeof l[k]==='boolean'))err(messages.geometry);
   for(const k of ['power','feed','passes']){
    if(l[k]!=null&&(!within(l[k],1,k==='passes'?5:100000)||(k==='passes'&&!Number.isInteger(l[k]))))err(messages.params);
   }
   ids.add(l.id);
  }
  if(!ids.has('base'))err(messages.geometry);
  for(const o of p.objects){
   const layer=layers.find(l=>l.id===(o.layer??'base'));
   if(!layer||!['engrave','cut'].includes(o.operation))err(messages.geometry);
   if(['image','text'].includes(o.type)&&(['cut','mark'].includes(layer.operation)||o.operation==='cut'))err(messages.geometry);
   if(o.group!=null){
    if(!validId(o.group)||(groups.has(o.group)&&groups.get(o.group)!==layer.id))err(messages.geometry);
    groups.set(o.group,layer.id);
   }
  }
 }
 function planObjects(p){
  const out=[];
  for(const layer of layerList(p)){
   if(!layer.visible||!layer.enabled||layer.operation==='reference')continue;
   const items=p.objects.filter(o=>(o.layer??'base')===layer.id).map(o=>{
    const operation=layer.operation==='object'?o.operation:layer.operation;
    return {...o,operation,fill:operation==='mark'?'outline':o.fill,settings:layer};
   });
   out.push(...items.filter(o=>o.operation!=='cut'),...items.filter(o=>o.operation==='cut').sort((a,b)=>a.w*a.h-b.w*b.h));
  }
  return out.sort((a,b)=>(a.operation==='cut')-(b.operation==='cut'));
 }
 function compile(project,config,maskFor){
  limits(config);
  if(!project||!Array.isArray(project.objects)||!project.objects.length||project.objects.length>500||project.width!==config.width||project.height!==config.height)err(messages.geometry);
  validateLayers(project);
  if(!within(config.resolution,.25,2))err(messages.params);
  const p=config.piece;let lines=['M5 S0','G21 G90 G17 G94','M4 S0'],pixels=0;
  const push=line=>{lines.push(line);if(lines.length>MAX_LINES-1)err(messages.size)};
  const objects=planObjects(project),sources=[];
  if(!objects.length)err(messages.empty);
  for(const o of objects){
   const feed=o.settings.feed??config.feed,power=o.settings.power??config.power,passes=o.settings.passes??config.passes;
   if(!within(feed,1,config.maxFeed)||!within(power,1,config.sMax)||!Number.isInteger(passes)||passes<1||passes>5)err(messages.params);
   const g=geometry(o);
   if(!within(o.w,.01,2000)||!within(o.h,.01,2000))err(messages.geometry);
   if(!['rect','ellipse','line','vector','text','image'].includes(o.type)||!['cut','engrave','mark'].includes(o.operation)||!within(o.x,p.x+p.margin,p.x+p.w-p.margin)||!within(o.y,p.y+p.margin,p.y+p.h-p.margin)||!within(g.w,.01,p.x+p.w-p.margin-o.x)||!within(g.h,.01,p.y+p.h-p.margin-o.y))err(messages.geometry);
   const coord=pt=>{const q=g.point(pt);return 'X'+round(q.x)+' Y'+round(config.height-q.y)};
   const raster=['text','image'].includes(o.type)||o.operation==='engrave'&&o.fill==='fill'&&o.type!=='line';
   if(raster&&o.operation==='cut')err(messages.geometry);
   let paths;
   if(raster){
    const w=Math.ceil(o.w/config.resolution),h=Math.ceil(o.h/config.resolution);pixels+=w*h;if(pixels>MAX_PIXELS)err(messages.raster);
    paths=rasterPaths(o,config.resolution,maskFor(o,w,h));
    if(!paths.length)err(messages.emptyRaster);
   }else paths=[polygon(o)];
   for(let pass=0;pass<passes;pass++)for(const path of paths){
    if(path.length<2)continue;
    const source={id:o.id,operation:o.operation,pass:pass+1,passes};
    sources[lines.length]=source;
    push('G0 '+coord(path[0])+' S0');
    for(let j=1;j<path.length;j++){
     if(coord(path[j])===coord(path[j-1]))continue;
     sources[lines.length]=source;
     push('G1 '+coord(path[j])+' F'+round(feed)+' S'+round(power));
    }
   }
  }
  lines.push('M5 S0');
  const result=inspect(lines.join('\n'),config);
  for(const segment of result.segments)segment.source=sources[segment.block];
  return result
 }
 class TrialStream{
  constructor(result){
   if(!result||!Array.isArray(result.lines)||!result.lines.length)err(messages.empty);
   this.lines=Object.freeze(result.lines.slice());this.index=0;this.state='ready';this.error='';this.busy=false;this.epoch=0;
  }
  start(){if(this.state!=='ready')return false;this.state='running';return true}
  pause(){if(this.state!=='running')return false;this.state='paused';return true}
  resume(){if(this.state!=='paused')return false;this.state='running';return true}
  cancel(){if(!['ready','running','paused'].includes(this.state))return false;this.state='cancelled';this.epoch++;return true}
  async step(transport,timeoutMs=1000){
   if(this.state!=='running'||this.busy)return false;
   this.busy=true;const epoch=this.epoch;let timer;
   try{
    const reply=await Promise.race([Promise.resolve().then(()=>transport(this.lines[this.index])),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('timeout')),timeoutMs)})]);
    if(epoch!==this.epoch)return false;
    if(reply!=='ok')throw Error('error');
    this.index++;if(this.index===this.lines.length)this.state='finished';
    return true;
   }catch(e){
    if(epoch===this.epoch){this.error=e.message;this.state='failed';this.epoch++}
    return false;
   }finally{clearTimeout(timer);this.busy=false}
  }
 }
 return Object.freeze({inspect,compile,geometry,layerList,validateLayers,planObjects,validateVectors,vectorPoints,TrialStream,limits,rasterPaths,MAX_BYTES,MAX_LINES,MAX_PIXELS,messages});
})();
