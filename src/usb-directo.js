// Sesión exclusiva, distinta del diagnóstico. Sin consola ni recuperación automática.
let direct=null;
function directEligible(){
 return !!(jobCutter()&&jobCurrent()&&!jobInput&&!jobBusy&&!trialActive()&&!serialPort&&!serialConnecting&&!serialClosing&&serialAvailable())
}
function directPlan(){
 if(!directEligible())throw Error();
 const config=jobConfig(),result=TRAZAR_JOB.compile(project,config,jobRaster);
 if(result.code!==jobPrepared.result.code)throw Error();
 const {lines}=result;
 if(lines[0]!=='M5 S0'||lines[1]!=='G21 G90 G17 G94'||lines[2]!=='M4 S0'||lines.at(-1)!=='M5 S0')throw Error();
 const path=lines.slice(3,-1);
 if(!path[0]?.startsWith('G0 ')||path.some(v=>v.length>78||!/^G(?:0 X[\d.]+ Y[\d.]+ S0|1 X[\d.]+ Y[\d.]+ F[\d.]+ S[\d.]+)$/.test(v)))throw Error();
 // Retornar al primer punto de la prueba, nunca buscar el origen por cuenta propia.
 const dry=[lines[0],lines[1],...path.map(v=>v.replace(/ S[\d.]+$/,' S0')),path[0],lines.at(-1)];
 return {dry,lines,config,first:path[0].split(' ').slice(1,3).map(v=>Number(v.slice(1))),code:result.code}
}
function directExpired(d){
 return !Number.isFinite(d.testedAt)||Date.now()<d.testedAt||Date.now()-d.testedAt>=120000
}
function directValid(d){
 return direct===d&&!d.closed&&jobPrepared===d.job&&directEligible()&&cutterId===d.id&&d.job.result.code===d.plan.code&&$('usbDirect').open&&!document.hidden
}
function paintDirect(d,msg){
 if(d!==direct)return;
 if(msg)d.message=msg;
 const step=['new','picking','boot','verifying'].includes(d.phase)?1:['checking','ready','dry'].includes(d.phase)?2:3;
 for(let i=1;i<=3;i++)$('directStep'+i).classList.toggle('hidden',i!==step||!!d.closed);
 $('directStage').textContent=d.closed?'':step+' / 3';
 $('directState').textContent=tr(d.message)+(d.count?' · '+d.count:'');
 $('directLink').disabled=d.phase!=='new'||!$('directSafe').checked;
 $('directSafe').disabled=d.phase!=='new';
 $('directDry').disabled=d.phase!=='ready'||!$('directClear').checked;
 $('directClear').disabled=d.phase!=='ready';
 $('directConfirm').disabled=$('directName').disabled=d.phase!=='tested';
 $('directStart').disabled=d.phase!=='tested'||!$('directConfirm').checked||$('directName').value!==d.id;
 $('directStop').disabled=!d.moving;
 $('directClose').disabled=!!d.moving||d.phase==='closing'
}
function openDirect(){
 if(direct||!directEligible())return false;
 let plan;try{plan=directPlan()}catch{$('jobPhysical').disabled=true;return false}
 for(const key of ['directSafe','directClear','directConfirm'])$(key).checked=false;
 $('directName').value='';
 const d=direct={job:jobPrepared,plan,id:cutterId,phase:'new',buffer:'',data:emptyDiagnosis()};
 $('directModel').textContent=profileDisplayName(jobCutter())+' · '+fleetArea(jobCutter())+' · '+d.id;
 const work=jobPrepared.result.segments.filter(s=>s.emitting);
 $('directInfo').textContent=$('jobBounds').textContent+' · '+plan.lines.length+' '+tr('Bloques')+
  ' · S ≤ '+Math.max(...work.map(s=>s.power))+' / '+plan.config.sMax+' · F ≤ '+Math.max(...work.map(s=>s.feed))+' mm/min';
 $('directPort').textContent='';$('directProgress').value=0;
 $('usbDirect').showModal();paintDirect(d,'Elegí el puerto de esta cortadora.');return true
}
async function endDirect(d,message){
 if(!d||d.closed)return;
 clearTimeout(d.expiry);
 d.closed=true;d.phase='closing';clearInterval(d.monitor);
 const moving=d.moving;d.moving=false;
 d.pending?.fail();paintDirect(d,message);
 // Solicitud de aborto de GRBL. No garantiza la parada ante pérdida del enlace.
 try{if(moving&&d.writer)await d.writer.write(new Uint8Array([0x18]))}catch{}
 try{await d.reader?.cancel()}catch{}
 try{d.reader?.releaseLock()}catch{}
 try{d.writer?.releaseLock()}catch{}
 try{await d.port?.close()}catch{}
 d.phase='closed';paintDirect(d)
}
function directFault(d){
 return endDirect(d,d.moving?'Trabajo interrumpido. Usá la parada física y verificá la máquina.':'Conexión cancelada o datos GRBL incompatibles. Revisá el equipo.')
}
function directLine(d,line){
 if(!line||d.closed)return;
 if(/^Grbl /.test(line)&&d.phase==='boot')return;
 if(/^(?:error:|ALARM:|Grbl )/i.test(line))throw Error();
 const p=d.pending;
 if(line.startsWith('<')){
  if(!/^<(Idle|Run)\|[^<>]+>$/.test(line)||(!d.moving&&!line.startsWith('<Idle|')))throw Error();
  if(!d.expectStatus)throw Error();
  d.expectStatus=false;d.lastStatus=Date.now();
  const fields=line.slice(1,-1).split('|');
  const keys=fields.slice(1).map(v=>v.split(':')[0]);
  if(new Set(keys).size!==keys.length||!keys.includes('FS')||keys.includes('F'))throw Error();
  const fs=fields.find(v=>v.startsWith('FS:'));
  if(!/^FS:\d+(?:\.\d+)?,\d+(?:\.\d+)?$/.test(fs)||!fs.split(':')[1].split(',').every(v=>Number.isFinite(Number(v))))throw Error();
  d.idleOff=fields.includes('FS:0,0');
  for(const field of fields){
   if(field.startsWith('Ov:')&&field!=='Ov:100,100,100')throw Error();
   if(field.startsWith('Ov:'))d.overrides=true;
   if(/^Pn:./.test(field))throw Error();
   if(field.startsWith('FS:')&&(!d.moving||d.phase==='dry')&&Number(field.split(',')[1])!==0)throw Error();
   if(/^A:/.test(field)&&(!d.moving||d.phase==='dry')&&field!=='A:')throw Error()
  }
  const positions=fields.filter(v=>/^(MPos|WPos):/.test(v));
  if(positions.length!==1||fields.filter(v=>v.startsWith('WCO:')).length>1)throw Error();
  for(const field of fields.filter(v=>/^(MPos|WPos|WCO):/.test(v))){
   if(!/^(MPos|WPos|WCO):-?\d+(?:\.\d+)?(?:,-?\d+(?:\.\d+)?){2}$/.test(field))throw Error()
  }
  const sample=parseSerialLine(line,emptyDiagnosis());
  if(sample.wco&&d.reference&&sample.wco.some((v,i)=>v!==d.reference[i]))throw Error();
  if(sample.wco){if(d.offset&&sample.wco.some((v,i)=>v!==d.offset[i]))throw Error();d.offset=sample.wco}
  d.xy=sample.wpos||sample.mpos&&d.offset&&sample.mpos.map((x,i)=>x-d.offset[i]);
  if(d.xy&&!d.xy.slice(0,2).every((v,i)=>Number.isFinite(v)&&v>=-.001&&v<=[d.plan.config.width,d.plan.config.height][i]+.001))throw Error();
  if(p?.status)p.done([line]);
  return
 }
 if(!p||p.status)throw Error();
 if(line==='ok'){p.done(p.lines);return}
 if(d.moving||p.lines.length>=200||!p.pattern?.test(line))throw Error();
 p.lines.push(line)
}
async function directRead(d){
 const decoder=new TextDecoder();
 try{
  while(!d.closed){
   const {value,done}=await d.reader.read();if(done)throw Error();
   d.buffer+=decoder.decode(value,{stream:true});
   if(d.buffer.length>16384)throw Error();
   const parts=d.buffer.split(/[\r\n]+/);d.buffer=parts.pop();
   for(const raw of parts)directLine(d,raw.trim())
  }
 }catch{if(!d.closed)directFault(d)}
}
function directWrite(d,text){
 if(!directValid(d)||!d.writer)throw Error();
 return d.writer.write(new TextEncoder().encode(text))
}
async function directRequest(d,line,pattern=null){
 if(d.pending||!directValid(d))throw Error();
 const status=line==='?';
 if(status){if(d.expectStatus)throw Error();d.expectStatus=true}
 return new Promise((resolve,reject)=>{
  const finish=(fn,v)=>{if(d.pending!==p)return;clearTimeout(timer);d.pending=null;fn(v)};
  const p=d.pending={status,pattern,lines:[],done:v=>finish(resolve,v),fail:()=>finish(reject,Error())};
  const timer=setTimeout(p.fail,d.moving?60000:3500);
  try{directWrite(d,status?line:line+'\n').catch(p.fail)}catch{p.fail()}
 })
}
function directDelay(ms){return new Promise(resolve=>setTimeout(resolve,ms))}
async function directVerify(d){
 if(!directValid(d))throw Error();
 d.overrides=false;d.offset=null;d.xy=null;d.idleOff=false;
 await directRequest(d,'?');
 const data=emptyDiagnosis();
 for(const [cmd,re] of [['$I',/^\[(VER|OPT):.*\]$/],['$$',/^\$\d+=-?\d+(\.\d+)?$/],['$G',/^\[GC:.*\]$/],['$N',/^\$N[01]=$/]]){
  const rows=await directRequest(d,cmd,re);
  if(!rows.length||cmd==='$N'&&new Set(rows).size!==2)throw Error();
  if(cmd==='$I'&&rows.filter(v=>v.startsWith('[VER:')).length!==1)throw Error();
  if(cmd==='$$'&&new Set(rows.map(v=>Number(v.slice(1).split('=')[0]))).size!==rows.length)throw Error();
  if((cmd==='$G'&&rows.length!==1)||(cmd==='$N'&&rows.length!==2))throw Error();
  for(const v of rows)parseSerialLine(v,data)
 }
 const s=data.settings,c=d.plan.config;
 if(Object.values(s).some(v=>!Number.isFinite(v))||!usbModalSafe(data.modal))throw Error();
 if(!usbVersionKnown(data.version)||
    s[13]!==0||s[32]!==1||s[31]!==0||s[30]!==c.sMax||s[130]!==c.width||s[131]!==c.height||
    !(Math.min(s[110],s[111])>=c.maxFeed))throw Error();
 // WCO y Ov no se incluyen en cada informe de estado.
 for(let i=0;i<14;i++){
  await directDelay(250);await directRequest(d,'?');
  if(d.overrides&&d.xy&&d.offset)break
 }
 if(!d.overrides||!d.xy||!d.xy.slice(0,2).every((v,i)=>Number.isFinite(v)&&v>=0&&v<=[c.width,c.height][i]))throw Error();
 if(!d.offset||!d.idleOff)throw Error();
 if(d.offset)d.reference=d.offset.slice();
 if(d.phase==='arming'&&!d.plan.first.every((v,i)=>Math.abs(v-d.xy[i])<=.05))throw Error();
 if(directPlan().code!==d.plan.code)throw Error();
 if(d.signature&&d.signature!==JSON.stringify([data.version,s]))throw Error();
 d.signature=JSON.stringify([data.version,s]);
 $('directPort').textContent='GRBL '+data.version+' · X '+d.xy[0].toFixed(2)+' / Y '+d.xy[1].toFixed(2)+' mm · $30='+s[30]+' · $32=1'
}
async function linkDirect(){
 const d=direct;
 if(!d||d.phase!=='new'||!directValid(d)||!$('directSafe').checked)return;
 d.phase='picking';paintDirect(d,'Verificando la controladora…');
 try{
  const port=await navigator.serial.requestPort();
  if(!directValid(d))throw Error();
  await port.open({baudRate:115200,dataBits:8,stopBits:1,parity:'none',flowControl:'none'});
  if(!directValid(d)){await port.close();throw Error()}
  d.port=port;d.reader=port.readable.getReader();d.writer=port.writable.getWriter();
  d.phase='boot';directRead(d);await directDelay(2000);
  if(!directValid(d))throw Error();
  d.phase='verifying';await directVerify(d);
  if(!directValid(d))throw Error();
  d.phase='ready';paintDirect(d,'Datos compatibles. Falta el recorrido físico sin emisión.')
 }catch{await directFault(d)}
}
async function runDirect(live){
 const d=direct;
 if(d&&!d.closed&&!directValid(d)){await directFault(d);return}
 if(!d||d.phase!==(live?'tested':'ready')||!$('directSafe').checked||!$('directClear').checked)return;
 if(live&&directExpired(d)){await directFault(d);return}
 if(live&&(!$('directConfirm').checked||$('directName').value!==d.id))return;
 clearTimeout(d.expiry);d.phase=live?'arming':'checking';d.count='';paintDirect(d,'Verificando la controladora…');
 try{
  await directVerify(d);
  if(!directValid(d))throw Error();
  if(live&&directExpired(d))throw Error();
  if(live&&(!$('directConfirm').checked||$('directName').value!==d.id))throw Error();
  $('directProgress').value=0;
  const lines=live?d.plan.lines:d.plan.dry;
  d.phase=live?'live':'dry';d.moving=true;d.lastStatus=Date.now();
  const msg=live?'Láser activo · bloques aceptados':'Movimiento real sin emisión · bloques aceptados';
  paintDirect(d,msg);
  d.monitor=setInterval(()=>{
   if(d.closed)return;
   if(!directValid(d)||Date.now()-d.lastStatus>3000){directFault(d);return}
   if(!d.expectStatus){
    d.expectStatus=true;
    try{directWrite(d,'?').catch(()=>directFault(d))}catch{directFault(d)}
   }
  },300);
  for(const [i,line] of lines.entries()){
   if(live&&line==='M4 S0'&&directExpired(d))throw Error();
   await directRequest(d,line);
   if(i%10===0||i===lines.length-1){
    d.count=(i+1)+' / '+lines.length;$('directProgress').value=(i+1)/lines.length;paintDirect(d)
   }
  }
  await directRequest(d,'G4 P0.01');
  clearInterval(d.monitor);
  while(d.expectStatus){if(!directValid(d)||Date.now()-d.lastStatus>3000)throw Error();await directDelay(50)}
  await directDelay(250);
  const [state]=await directRequest(d,'?');
  if(!directValid(d)||!state.startsWith('<Idle|'))throw Error();
  const target=live?d.job.result.segments.at(-1):null;
  const end=live?[target.nx,target.ny]:d.plan.first;
  if(!d.xy||!end.every((v,i)=>Math.abs(v-d.xy[i])<=.05)||!/\|FS:0,0(?:\||>)/.test(state)||/\|A:[A-Z]/.test(state))throw Error();
  d.moving=false;
  if(live){await endDirect(d,'Trabajo finalizado. Verificá el equipo antes de retirar la pieza.');return}
  d.testedAt=Date.now();
  d.expiry=setTimeout(()=>{if(d.phase==='tested')directFault(d)},120000);
  d.phase='tested';paintDirect(d,'Recorrido terminado. Revisá el resultado antes de habilitar la emisión.')
 }catch{await directFault(d)}
}
async function closeDirect(){
 const d=direct;if(!d||d.moving||d.phase==='closing')return;
 await endDirect(d,'');if(direct!==d)return;direct=null;$('usbDirect').close();renderJob()
}
$('jobPhysical').onclick=openDirect;
$('directLink').onclick=linkDirect;$('directDry').onclick=()=>runDirect(false);
$('directStart').onclick=()=>runDirect(true);$('directStop').onclick=()=>direct&&directFault(direct);
$('directClose').onclick=closeDirect;
$('usbDirect').oncancel=e=>{e.preventDefault();if(direct?.moving)directFault(direct);else closeDirect()};
for(const id of ['directSafe','directClear','directConfirm','directName'])$(id).oninput=()=>{if(direct)paintDirect(direct)};
function abortDirect(){if(direct&&!direct.closed)directFault(direct)}
window.addEventListener('beforeunload',e=>{
 if(direct?.moving){e.preventDefault();e.returnValue=true;abortDirect()}
});
window.addEventListener('pagehide',abortDirect);
document.addEventListener('visibilitychange',()=>{if(document.hidden)abortDirect()});
navigator.serial?.addEventListener('disconnect',e=>{if(direct?.port&&(e.target===direct.port||e.port===direct.port))abortDirect()});
