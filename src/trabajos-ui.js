// La cola virtual no utiliza USB. El control directo vive en usb-directo.js.
const JOB_HISTORY='trazar.v04.jobs',LOW_RESOURCE='trazar.v04.lowresource';
let lowResource=readStore(LOW_RESOURCE,false)===true;
let jobInput=null,jobPrepared=null,jobTrial=null,jobTimer=null,jobError=null,jobBusy=false,jobGeneration=0,jobTickActive=null;
let jobHistory=readStore(JOB_HISTORY,[]);
if(!Array.isArray(jobHistory))jobHistory=[];
jobHistory=jobHistory.filter(v=>v&&typeof v.name==='string'&&typeof v.code==='string'&&v.code.length<=TRAZAR_JOB.MAX_BYTES&&v.config&&typeof v.at==='string').slice(0,8);
const jobFields=['jobSMax','jobMaxFeed','jobFeed','jobPower','jobPasses','jobResolution'];
function inputNumber(id){const v=String($(id).value??'').trim();return v===''?NaN:Number(v)}
function jobConfig(){
 return {width:project.width,height:project.height,piece:copy(project.piece),sMax:inputNumber('jobSMax'),maxFeed:inputNumber('jobMaxFeed'),feed:inputNumber('jobFeed'),power:inputNumber('jobPower'),passes:inputNumber('jobPasses'),resolution:inputNumber('jobResolution')};
}
function jobKey(){return JSON.stringify({revision,profile:project.machineId,config:jobConfig(),source:jobInput?.name||null})}
function jobCurrent(){return !!jobPrepared&&jobPrepared.key===jobKey()}
function trialActive(){return !!jobTrial&&['running','paused'].includes(jobTrial.state)}
function resetJobSource(){
 jobInput=null;cutterId='';jobBusy=false;stopPrepared();uiMessage('jobExportMessage','')
}
function stopPrepared(){
 if(trialActive())jobTrial.cancel();
 clearTimeout(jobTimer);jobTimer=null;jobPrepared=null;jobTrial=null;jobError=null;jobGeneration++;renderJob();
}
function jobRaster(o,w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});
 g.fillStyle='#fff';g.fillRect(0,0,w,h);g.save();g.scale(w/o.w,h/o.h);g.fillStyle='#000';g.beginPath();
 if(o.type==='rect'){g.rect(0,0,o.w,o.h);g.fill()}
 else if(o.type==='ellipse'){g.ellipse(o.w/2,o.h/2,o.w/2,o.h/2,0,0,2*Math.PI);g.fill()}
 else if(o.type==='text'){textFont(o,g);g.textBaseline='middle';g.fillText(o.text||'',0,o.h/2,o.w)}
 else if(o.type==='image'){const im=getImage(o.src);if(!im.complete||!im.naturalWidth)throw Error(TRAZAR_JOB.messages.raster);g.drawImage(im,0,0,o.w,o.h)}
 else throw Error(TRAZAR_JOB.messages.geometry);
 g.restore();const data=g.getImageData(0,0,w,h).data,mask=new Uint8Array(w*h);
 for(let i=0;i<mask.length;i++){const k=i*4;mask[i]=(.2126*data[k]+.7152*data[k+1]+.0722*data[k+2])<145?1:0}
 return mask;
}
function prepareJob(){
 stopPrepared();
 try{
  const config=jobConfig();
  const result=jobInput?TRAZAR_JOB.inspect(jobInput.code,config):TRAZAR_JOB.compile(project,config,jobRaster);
  jobPrepared={key:jobKey(),config,result,name:jobInput?.name||'trabajo-trazar.gcode',profile:project.machineId};
  renderJob();return true;
 }catch(e){jobError={message:e.message,line:e.line||0};renderJob();return false}
}
function filenameFor(name){return String(name||'trabajo-trazar.gcode').replace(/[^A-Za-z0-9_.-]/g,'_').replace(/\.(nc|tap|gcode|gc|txt)$/i,'') .slice(0,90)+'.gcode'}
function saveHistory(){
 if(!jobCurrent())return;
 const j=jobPrepared,item={name:filenameFor(j.name),code:j.result.code,config:j.config,profile:j.profile,at:new Date().toISOString()};
 let next=[item,...jobHistory.filter(x=>x.code!==item.code||x.profile!==item.profile)].slice(0,8);
 while(next.reduce((a,x)=>a+x.code.length,0)>1500000)next.pop();
 if(writeStore(JOB_HISTORY,next)){jobHistory=next;return true}return false;
}
// Destino explícito por apertura. Un proyecto o historial nunca elige el equipo.
let cutterId='';
function jobCutter(){
 const m=cutterId&&profileById(cutterId);
 return m&&m.id!=='virtual'&&m.id===project.machineId&&m.w===project.width&&m.h===project.height?m:null
}
function renderCutter(locked){
 const select=$('jobCutter'),empty=node('option',tr('Elegir cortadora'));
 empty.value='';select.replaceChildren(empty);
 for(const m of profiles()){
  if(m.id==='virtual')continue;
  const opt=node('option',profileDisplayName(m)+' · '+fleetArea(m));opt.value=m.id;select.append(opt)
 }
 if(!jobCutter())cutterId='';
 select.value=cutterId;select.disabled=locked;
 $('jobExport').textContent=tr(cutterId?'Descargar para la cortadora elegida':'Descargar G-Code')
}
$('jobCutter').onchange=()=>{
 const id=$('jobCutter').value,m=profileById(id);
 if(jobBusy||trialActive()){renderJob();return}
 cutterId=m&&id!=='virtual'?id:'';
 if(cutterId&&project.machineId!==id){
  selectProfile(id,false);
  for(const field of ['jobSMax','jobMaxFeed','jobFeed','jobPower'])$(field).value=''
 }
 uiMessage('jobExportMessage','');stopPrepared()
};
function jobFilename(){
 const m=jobCutter(),name=filenameFor(jobPrepared.name);
 return m?filenameFor(m.id+'-'+name):name
}
function renderJob(){
 $('jobLayerBox').classList.toggle('hidden',!!jobInput);
 $('jobLayers').textContent=jobInput?'':layerSummary(project,jobConfig());
 const state=jobTrial?.state||'ready',active=trialActive(),valid=jobCurrent(),p=jobPrepared?.result;
 renderCutter(active||jobBusy);
 $('jobSourceLabel').textContent=jobInput?jobInput.name:tr('Diseño actual');
 $('jobProfile').textContent=profileDisplayName(profileById(project.machineId)||documentedProfiles[0]);
 $('jobArea').textContent=project.width+' × '+project.height+' mm';
 $('jobPrepare').disabled=active||jobBusy;
 for(const id of jobFields)$(id).disabled=active;
 for(const id of ['jobUseDesign','jobImport','jobLoadHistory'])$(id).disabled=active||jobBusy;
 $('jobExport').disabled=!valid||active;$('jobRunTrial').disabled=!valid||active;
 $('jobPhysical').disabled=!directEligible();
 $('reviewJob').disabled=!valid||active||jobBusy;
 $('jobPauseTrial').disabled=!active;$('jobCancelTrial').disabled=!active;
 $('jobPauseTrial').textContent=tr(state==='paused'?'Reanudar prueba':'Pausar prueba');
 $('jobProgress').textContent=jobTrial?Math.floor(jobTrial.index/jobTrial.lines.length*100)+'%':'0%';
 $('jobProgressBar').style.width=$('jobProgress').textContent;
 $('jobProgressCount').textContent=jobTrial?jobTrial.index+' / '+jobTrial.lines.length:'—';
 $('jobState').textContent=tr(({ready:'Sin enviar',running:'Envío de prueba en curso',paused:'Prueba pausada',finished:'Prueba finalizada',cancelled:'Prueba cancelada',failed:'Error de transporte simulado'})[state]||'Sin enviar');
 $('jobResult').textContent=jobError?tr(jobError.message)+(jobError.line?' · '+tr('Línea')+' '+jobError.line:''):valid?tr('Validación estática aprobada. No certifica seguridad física.'):tr('Prepará o cargá un trabajo para verificarlo.');
 $('jobResult').className=valid?'job-ok':'job-warn';
 $('jobBlocks').textContent=valid?String(p.lines.length):'—';
 $('jobDistance').textContent=valid?p.distance+' mm':'—';
 $('jobBounds').textContent=valid?'X '+p.bounds.xmin+' → '+p.bounds.xmax+' · Y '+p.bounds.ymin+' → '+p.bounds.ymax+' mm':'—';
 const observed=!!serialPort&&diag.complete&&diag.state==='Idle';
 $('jobUsb').textContent=tr(observed?'Diagnóstico USB disponible (solo lectura)':'Sin diagnóstico USB válido');
 if(observed){
  const d=diag.settings||{},c=jobConfig();
  const match=[30,32,130,131].every(k=>Number.isFinite(d[k]))&&d[32]===1&&d[30]===c.sMax&&d[130]>=c.width&&d[131]>=c.height;
  $('jobUsbDetail').textContent='$30: '+(d[30]??'—')+' · $32: '+(d[32]??'—')+' · $130: '+(d[130]??'—')+' · $131: '+(d[131]??'—')+' · '+tr(match?'Coincide con los límites declarados; no verifica la posición real.':'Los datos GRBL no coinciden o faltan; revisá el perfil y los parámetros.');
 }else $('jobUsbDetail').textContent='';
 $('jobPreview').textContent=valid?p.lines.slice(0,20).join('\n')+(p.lines.length>20?'\n…':''):'—';
 $('jobHistoryCount').textContent=String(jobHistory.length);
 const list=$('jobHistory');const old=list.value;list.replaceChildren();
 const empty=node('option',tr('Seleccionar trabajo guardado'));empty.value='';list.append(empty);
 jobHistory.forEach((h,i)=>{const o=node('option',h.name+' · '+h.at.slice(0,10));o.value=String(i);list.append(o)});
 if(old!==''&&Number.isInteger(Number(old))&&jobHistory[Number(old)])list.value=old;
 $('jobLowResource').checked=lowResource;
}
function trialTick(){
 if(!jobTrial||jobTrial.state!=='running'||jobTickActive===jobTrial)return;
 const trial=jobTrial,token=jobGeneration;jobTickActive=trial;
 // Simulado deliberadamente: el resultado se cuenta como bloques aceptados, nunca como grabado.
 (async()=>{
  for(let i=0;i<64&&trial.state==='running';i++){
   await trial.step(async()=> 'ok');
   if(jobTrial!==trial||token!==jobGeneration)return;
  }
  if(jobTrial!==trial||token!==jobGeneration)return;
  if(trial.state==='finished')saveHistory();
  renderJob();
  if(trial.state==='running'){clearTimeout(jobTimer);jobTimer=setTimeout(trialTick,55)}
 })().finally(()=>{if(jobTickActive===trial)jobTickActive=null});
}
function beginTrial(){
 if(!jobCurrent()||trialActive())return false;
 jobTrial=new TRAZAR_JOB.TrialStream(jobPrepared.result);jobGeneration++;jobTrial.start();renderJob();jobTimer=setTimeout(trialTick,55);return true;
}
function openJob(){cutterId='';renderJob();$('jobModal').showModal()}
function cancelJobActivity(){
 if(jobBusy||trialActive()){
  jobGeneration++;jobBusy=false;clearTimeout(jobTimer);jobTimer=null;
  if(trialActive())jobTrial.cancel()
 }
 renderJob()
}
function closeJob(){cancelJobActivity();$('jobModal').close()}
$('sendToTrazar').onclick=openJob;$('sendFromSimulation').onclick=openJob;
$('closeJob').onclick=closeJob;
$('jobModal').addEventListener('cancel',cancelJobActivity);
$('jobUseDesign').onclick=()=>{jobInput=null;stopPrepared()};
$('jobImport').onclick=()=>$('jobFile').click();
$('jobFile').onchange=async e=>{
 const f=e.target.files?.[0];e.target.value='';if(!f||trialActive())return;
 const token=++jobGeneration;jobBusy=true;jobPrepared=null;jobTrial=null;jobInput=null;jobError=null;renderJob();
 try{
  if(f.size>TRAZAR_JOB.MAX_BYTES||!/\.(gcode|gc|nc|tap|txt)$/i.test(f.name))throw Error(TRAZAR_JOB.messages.size);
  const code=await f.text();if(token!==jobGeneration)return;
  jobInput={name:f.name.slice(0,120),code};jobError=null;
 }catch(e){if(token===jobGeneration)jobError={message:e.message,line:0}}
 finally{if(token===jobGeneration){jobBusy=false;renderJob()}}
};
$('jobPrepare').onclick=prepareJob;
$('jobExport').onclick=()=>{if(!jobCurrent()||trialActive()||jobBusy||cutterId&&!jobCutter())return;download(new Blob([jobPrepared.result.code],{type:'text/plain;charset=utf-8'}),jobFilename());saveHistory();renderJob();uiMessage('jobExportMessage','G-Code descargado. Revisá los parámetros y el origen antes de usarlo.')};
$('jobRunTrial').onclick=beginTrial;
$('jobPauseTrial').onclick=()=>{
 if(jobTrial?.state==='running'){jobTrial.pause();clearTimeout(jobTimer)}
 else if(jobTrial?.state==='paused'){jobTrial.resume();clearTimeout(jobTimer);jobTimer=setTimeout(trialTick,55)}
 renderJob();
};
$('jobCancelTrial').onclick=()=>{if(jobTrial){jobTrial.cancel();clearTimeout(jobTimer);jobGeneration++;renderJob()}};
$('jobLoadHistory').onclick=()=>{
 const v=$('jobHistory').value;if(v===''||trialActive())return;const h=jobHistory[Number(v)];if(!h)return;
 cutterId='';jobInput={name:h.name,code:h.code};for(const [id,key] of [['jobSMax','sMax'],['jobMaxFeed','maxFeed'],['jobFeed','feed'],['jobPower','power'],['jobPasses','passes'],['jobResolution','resolution']])$(id).value=Number.isFinite(h.config[key])?h.config[key]:'';
 stopPrepared();uiMessage('jobExportMessage','Trabajo recuperado. Verificá límites y parámetros nuevamente.');
};
$('jobClearHistory').onclick=()=>{if(writeStore(JOB_HISTORY,[])){jobHistory=[];renderJob()}};
$('jobConnect').onclick=()=>{closeJob();$('machineOpen').onclick()};
$('jobLowResource').onchange=()=>{lowResource=!!$('jobLowResource').checked;writeStore(LOW_RESOURCE,lowResource);sizeCanvas();renderJob()};
jobFields.forEach(id=>$(id).oninput=()=>{if(!trialActive()){jobPrepared=null;jobError=null;renderJob()}});
// Importación SVG aislada: formatos vectoriales permitidos se rasterizan localmente a PNG;
// no se resuelven recursos, scripts, CSS ni referencias externas.
const SAFE_SVG_TAGS=new Set(['svg','g','path','rect','circle','ellipse','line','polyline','polygon','text','tspan','title','desc']);
const SAFE_SVG_ATTRS=new Set(['xmlns','viewBox','width','height','x','y','x1','x2','y1','y2','cx','cy','r','rx','ry','d','points','transform','fill','stroke','stroke-width','stroke-linecap','stroke-linejoin','fill-rule','fill-opacity','stroke-opacity','opacity','font-size','font-family','font-weight','text-anchor','dominant-baseline','preserveAspectRatio']);
function safeSvg(text,vector=false){
 if(typeof text!=='string'||text.length>200000||/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(text))throw Error('SVG no admitido: contiene elementos o referencias no compatibles.');
 const d=new DOMParser().parseFromString(text,'image/svg+xml'),root=d.documentElement;
 if(root.localName!=='svg'||root.namespaceURI!=='http://www.w3.org/2000/svg'||d.querySelector('parsererror'))throw Error('SVG no admitido: contiene elementos o referencias no compatibles.');
 const els=[root,...root.querySelectorAll('*')];if(els.length>500)throw Error('SVG no admitido: contiene elementos o referencias no compatibles.');
 for(const el of els){
  if(el.namespaceURI!=='http://www.w3.org/2000/svg'||!SAFE_SVG_TAGS.has(el.localName))throw Error('SVG no admitido: contiene elementos o referencias no compatibles.');
  for(const a of [...el.attributes]){
   if(!SAFE_SVG_ATTRS.has(a.name)||/url\s*\(|javascript:|https?:|data:|@import/i.test(a.value)&&a.name!=='xmlns')throw Error('SVG no admitido: contiene elementos o referencias no compatibles.');
  }
 }
 if(vector)return root;
 let box=root.getAttribute('viewBox')?.trim().split(/[ ,]+/).map(Number),w=box?.length===4?box[2]:Number(root.getAttribute('width')?.replace(/px$/,'')),h=box?.length===4?box[3]:Number(root.getAttribute('height')?.replace(/px$/,''));
 if((box&&(!box.every(Number.isFinite)||box.length!==4))||!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0||w/h>100||h/w>100)throw Error('SVG no admitido: contiene elementos o referencias no compatibles.');
 if(!box||box.length!==4)root.setAttribute('viewBox','0 0 '+w+' '+h);
 const scale=Math.min(1,1000/Math.max(w,h));root.setAttribute('width',String(Math.max(1,Math.round(w*scale))));root.setAttribute('height',String(Math.max(1,Math.round(h*scale))));
 return {text:new XMLSerializer().serializeToString(root),ratio:w/h};
}
$('importSvg').onclick=()=>$('svgFile').click();
$('svgFile').onchange=async e=>{
 const f=e.target.files?.[0];e.target.value='';if(!f)return;
 try{
  if(f.size>200000||!f.name.toLowerCase().endsWith('.svg'))throw Error('SVG no admitido: contiene elementos o referencias no compatibles.');
  const safe=safeSvg(await f.text()),url=URL.createObjectURL(new Blob([safe.text],{type:'image/svg+xml'}));
  try{const im=new Image();await new Promise((resolve,reject)=>{im.onload=resolve;im.onerror=reject;im.src=url});
   const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;c.getContext('2d').drawImage(im,0,0);
   const side=Math.min(140,project.width,project.height),w=Math.max(1,safe.ratio>=1?side:side*safe.ratio),h=Math.max(1,safe.ratio>=1?side/safe.ratio:side);
   add('image',{src:c.toDataURL('image/png'),w,h,x:(project.width-w)/2,y:(project.height-h)/2});status('SVG importado como imagen para grabado.');
  }finally{URL.revokeObjectURL(url)}
 }catch{status('SVG no admitido: contiene elementos o referencias no compatibles.')}
};
