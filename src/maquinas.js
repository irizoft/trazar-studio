// Perfiles locales. El catálogo GRBL solo se comparte con el editor láser.
const fleetKey=tool=>'trazar.maquinas.'+tool+'.v1';
let fleetTool='laser';
function fleetArea(m){return m.w+' × '+m.h+' mm'}
function fleetName(m){return m.id==='virtual'?tr('Máquina · Virtual'):profileDisplayName(m)}
function virtualBed(tool){return {id:'virtual',tool,brand:'',name:'',w:300,h:200}}
function sketchBed(tool,m){
 if(m===undefined)return virtualBed(tool);
 if(!m||m.tool!==tool||!['router','draw'].includes(tool))throw Error();
 if(m.id==='virtual'&&m.w===300&&m.h===200)return virtualBed(tool);
 const {id,brand,name,w,h}=m;
 if(!validCustom({id,brand,name,w,h,tech:'',wave:null,power:null})||
   !brand.trim()||!name.trim()||id.length>80||[w,h].some(n=>Number(n.toFixed(2))!==n))throw Error();
 return {id,brand,name,w,h,tool}
}
function fleetData(tool){
 if(tool==='laser')return {list:profiles(),chosen:readStore(STORE.preference,'virtual')};
 const stored=readStore(fleetKey(tool),null),list=[virtualBed(tool)];
 if(Array.isArray(stored?.items))for(const item of stored.items.slice(0,50)){
  try{
   const bed=sketchBed(tool,item);
   if(!list.some(m=>m.id===bed.id))list.push(bed)
  }catch{/* Omitir perfiles dañados sin bloquear el inicio. */}
 }
 return {list,chosen:stored?.chosen}
}
function fleetDefault(tool){
 const {list,chosen}=fleetData(tool);
 return list.find(m=>m.id===chosen)||list.find(m=>m.id==='virtual')
}
function fleetBadges(){
 for(const tool of Object.keys(toolLabels)){
  const m=fleetDefault(tool);
  $('fleetBadge'+tool).textContent=fleetName(m)+' · '+fleetArea(m)
 }
}
function fleetMessage(msg,issue=false){
 $('fleetStatus').classList.toggle('issue',issue);$('fleetStatus').textContent=tr(msg)
}
function fleetSelect(tool){
 fleetTool=tool;fleetMessage('');
 const tools=$('fleetTools');tools.replaceChildren();
 for(const key of Object.keys(toolLabels)){
  if(sk&&key!==tool)continue;
  const btn=node('button',tr(toolLabels[key]),key===tool?'selected':'');
  btn.onclick=()=>fleetSelect(key);tools.append(btn)
 }
 const select=$('fleetList'),{list}=fleetData(tool),preferred=fleetDefault(tool);
 select.replaceChildren();
 for(const m of list){
  const opt=node('option',fleetName(m)+' · '+fleetArea(m));opt.value=m.id;select.append(opt)
 }
 select.value=sk&&list.some(m=>m.id===sk.bed.id)?sk.bed.id:preferred.id;
 for(const key of ['fleetBrand','fleetName','fleetW','fleetH'])$(key).value='';
 $('fleetAdd').open=list.length===1;
 fleetSize()
}
function fleetSize(){
 const m=fleetData(fleetTool).list.find(v=>v.id===$('fleetList').value);
 $('fleetSize').textContent=sk?tr('Máquina del proyecto')+' · '+fleetName(sk.bed)+' · '+fleetArea(sk.bed):m?fleetArea(m):'';
 $('fleetUse').disabled=!m
}
function fleetAssign(tool,m,create=false){
 const {list}=fleetData(tool);
 const error='El navegador no permitió guardar el perfil. Usá otro navegador o revisá almacenamiento.';
 if(!m)return false;
 if(create){
  if(!validCustom(m)||!m.brand.trim()||!m.name.trim()||[m.w,m.h].some(n=>Number(n.toFixed(2))!==n)||
    (tool==='laser'?customProfiles.length:list.length-1)>=50){
   fleetMessage('Revisá los campos: fabricante, modelo y área de 50 a 2000 mm.',true);return false
  }
  if(list.some(x=>x.brand.toLowerCase()===m.brand.toLowerCase()&&x.name.toLowerCase()===m.name.toLowerCase()&&x.w===m.w&&x.h===m.h)){
   fleetMessage('Ya hay una máquina con ese nombre y esas medidas.',true);return false
  }
 }
 if(tool==='laser'){
  if(create){
   const next=[...customProfiles,m];
   if(!writeStore(STORE.profiles,next)){fleetMessage(error,true);return false}
   customProfiles=next;renderFilters();renderCatalog()
  }
  if(!writeStore(STORE.preference,m.id)){fleetSelect(tool);fleetMessage(error,true);return false}
 }else{
  const bed=sketchBed(tool,create?{...m,tool}:m);
  if(sk){
   const test={...sk,bed,paths:sk.paths.concat(skFuture)};
   if(sk.tool!==tool||skPlan(test).outside){
    fleetMessage('La mesa es demasiado pequeña para estos trazos. Conservamos la máquina actual.',true);return false
   }
  }
  const items=list.slice(1);if(create)items.push(bed);
  if(!writeStore(fleetKey(tool),{items,chosen:m.id})){fleetMessage(error,true);return false}
  if(sk){
   sk.bed=bed;sk.format=bed.id==='virtual'?'trazar-paths-1':'trazar-paths-2';
   $('skPosition').textContent='';paintSketch()
  }
 }
 fleetBadges();fleetSelect(tool);$('fleetAdd').open=false;
 fleetMessage('Máquina asignada');
 return true
}
$('fleetList').onchange=()=>{fleetSize();fleetMessage('')};
$('fleetOpen').onclick=()=>{fleetSelect('laser');$('fleetDialog').showModal()};
$('fleetClose').onclick=()=>$('fleetDialog').close();
$('fleetUse').onclick=()=>fleetAssign(fleetTool,fleetData(fleetTool).list.find(m=>m.id===$('fleetList').value));
$('fleetSave').onclick=()=>fleetAssign(fleetTool,{
 id:'custom-'+Date.now().toString(36)+'-'+(++seq),brand:$('fleetBrand').value.trim(),name:$('fleetName').value.trim(),
 w:Number($('fleetW').value),h:Number($('fleetH').value),tech:'Otra / desconocida',
 power:null,wave:null,module:'Módulo informado por el usuario',source:null,evidence:'Declarado'
},true);
$('skChoose').onclick=()=>{
 $('skReview').close();fleetSelect(sk.tool);$('fleetDialog').showModal()
};
