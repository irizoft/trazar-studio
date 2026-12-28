// Biblioteca personal. Los valores de las fichas no alimentan el generador ni la controladora.
const materialStore='trazar.materiales.v1';
const materialLooks={wood:'Madera',mdf:'MDF',slate:'Pizarra',metal:'Anodizado'};
const materialStates={unknown:'Sin comprobar',document:'Referencia documental',declared:'Configuración declarada',recorded:'Resultado registrado por el usuario'};
const materialOps={engrave:'Grabado',mark:'Marcado vectorial',cut:'Corte'};
const materialErrors={
 invalid:'Completá el nombre, la máquina y los valores válidos.',
 file:'Biblioteca incompatible o dañada. No se reemplazaron los datos.',
 storage:'No se pudo guardar. Revisá el espacio local o quitá fotos.',
 stale:'La biblioteca cambió en otra ventana. Volvé a abrirla.',
 photo:'Usá una foto PNG, JPG o WEBP de hasta 6 MB.'
};
const materialLimits={name:80,maker:80,module:100,source:300,result:500,notes:1200,machineName:160,machine:100};
const materialNumbers={thickness:[.001,2000],feed:[1,100000],power:[0,100000],passes:[1,5]};
const materialFields=['name','maker','module','source','result','notes','machine','op','state','look',...Object.keys(materialNumbers)];
const materialField=k=>$('mat-'+k);
let materialRows=[],materialRaw=null,materialEditing=null,materialDirty=false,materialPhoto='',materialBusy=false,materialEpoch=0,materialDamaged=false;
function materialCheck(ok,message=materialErrors.invalid){if(!ok)throw Error(message)}
function materialRecord(row){
 materialCheck(row&&typeof row==='object'&&!Array.isArray(row));
 const out={};
 for(const [key,max] of Object.entries(materialLimits)){
  const v=row[key];materialCheck(typeof v==='string'&&v.length<=max);out[key]=v.trim()
 }
 materialCheck(out.name&&out.machine&&out.machineName&&/^[a-zA-Z0-9_-]+$/.test(out.machine));
 for(const [key,values] of Object.entries({state:materialStates,op:materialOps,look:materialLooks})){
  materialCheck(typeof row[key]==='string'&&Object.hasOwn(values,row[key]));out[key]=row[key]
 }
 for(const [key,[lo,hi]] of Object.entries(materialNumbers)){
  const v=row[key];materialCheck(v===null||Number.isFinite(v)&&v>=lo&&v<=hi&&(key!=='passes'||Number.isInteger(v)));out[key]=v
 }
 if(out.state==='document')materialCheck(out.source,'Indicá la fuente de la referencia.');
 if(out.state==='declared')materialCheck([out.feed,out.power,out.passes].some(v=>v!==null),'Ingresá al menos un parámetro declarado.');
 if(out.state==='recorded')materialCheck(out.result,'Describí el resultado de la prueba.');
 materialCheck(typeof row.photo==='string'&&row.photo.length<=180000&&(!row.photo||/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(row.photo)),materialErrors.photo);
 out.photo=row.photo;return out
}
function materialPackage(rows){
 materialCheck(Array.isArray(rows)&&rows.length<=200,materialErrors.storage);
 const raw=JSON.stringify({format:'trazar-materials',version:1,records:rows.map(materialRecord)});
 materialCheck(raw.length<=2400000,materialErrors.storage);return raw
}
function materialDecode(raw){
 try{
  materialCheck(typeof raw==='string'&&raw.length<=2400000);
  const data=JSON.parse(raw);
  materialCheck(data.format==='trazar-materials'&&data.version===1&&Array.isArray(data.records)&&data.records.length<=200);
  return data.records.map(materialRecord)
 }catch{throw Error(materialErrors.file)}
}
function materialLoad(){
 try{
  materialRaw=localStorage.getItem(materialStore);
  materialRows=materialRaw===null?[]:materialDecode(materialRaw);materialDamaged=false
 }catch{materialRows=[];materialDamaged=true}
}
function materialPersist(rows){
 materialCheck(!materialDamaged,materialErrors.file);
 const raw=materialPackage(rows);
 try{
  materialCheck(localStorage.getItem(materialStore)===materialRaw,materialErrors.stale);
  localStorage.setItem(materialStore,raw)
 }catch(e){throw Error(e.message===materialErrors.stale?materialErrors.stale:materialErrors.storage)}
 materialRows=JSON.parse(raw).records;materialRaw=raw
}
function materialMerge(raw){
 const next=materialRows.slice(),seen=new Set(next.map(x=>JSON.stringify(x)));
 for(const row of materialDecode(raw)){
  const key=JSON.stringify(row);if(!seen.has(key)){seen.add(key);next.push(row)}
 }
 materialPersist(next)
}
function materialDescription(row){
 return row.name+(row.thickness===null?'':' · '+row.thickness+' mm')+(row.maker?' · '+row.maker:'')
}
// El proyecto conserva solo una descripción independiente. No copia las fotos ni los ajustes.
function materialSnapshot(row){
 return {name:row.name,thickness:row.thickness,maker:row.maker,machine:row.machine,look:row.look}
}
function readMaterialSnapshot(p,q){
 const v=p.materialInfo;if(v===undefined)return;
 materialCheck(v&&v.look===q.material&&typeof v.name==='string'&&v.name.trim()&&v.name.length<=80&&
  typeof v.maker==='string'&&v.maker.length<=80&&typeof v.machine==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(v.machine)&&
  (v.thickness===null||Number.isFinite(v.thickness)&&v.thickness>=.001&&v.thickness<=2000),'Formato de proyecto inválido');
 q.materialInfo=materialSnapshot(v)
}
function materialSummary(){
 const v=project.materialInfo;
 $('materialInfo').textContent=v?materialDescription(v)+(v.machine!==project.machineId?' · '+tr('La ficha corresponde a otra máquina. Solo se usa el aspecto visual.'):''):''
}
function materialApply(row){
 if(!['design','sim'].includes(mode))return false;
 const v=materialRecord(row);
 checkpoint();project.material=v.look;project.materialInfo=materialSnapshot(v);
 sync();setMode('sim');return true
}
function materialOptions(select,dict,all){
 const current=select.value;select.replaceChildren();
 function add(value,title){const option=node('option',title);option.value=value;select.append(option)}
 if(all)add('',tr(all));
 for(const [v,title] of Object.entries(dict))add(v,tr(title));
 select.value=Object.hasOwn(dict,current)?current:all?'':Object.keys(dict)[0]
}
function materialMachines(){
 const choices=new Map(profiles().map(m=>[m.id,profileDisplayName(m)]));
 for(const r of materialRows)if(!choices.has(r.machine))choices.set(r.machine,r.machineName);
 for(const sel of [$('matMachineFilter'),materialField('machine')]){
  const old=sel.value;sel.replaceChildren();
  if(sel===$('matMachineFilter')){const opt=node('option',tr('Todas las máquinas'));opt.value='';sel.append(opt)}
  for(const [id,title] of choices){const opt=node('option',title);opt.value=id;sel.append(opt)}
  sel.value=choices.has(old)?old:sel===$('matMachineFilter')?'':project.machineId
 }
}
function materialMessage(msg=''){$('matMessage').textContent=tr(msg)}
function materialMachineLabel(row){
 const profile=profileById(row.machine);
 return profile?profileDisplayName(profile):row.machineName
}
function materialMatch(r,search,machine,op,state){
 const normalize=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 return (!machine||machine===r.machine)&&(!op||op===r.op)&&(!state||state===r.state)&&
  normalize([r.name,r.maker,r.module,r.machineName,materialMachineLabel(r),r.thickness,r.notes,r.result].join(' ')).includes(normalize(search.trim()))
}
function materialList(){
 const list=$('matList');list.replaceChildren();
 let count=0;
 materialRows.forEach((r,i)=>{
  if(!materialMatch(r,$('matSearch').value||'',$('matMachineFilter').value,$('matOpFilter').value,$('matStateFilter').value))return;
  const b=node('button',undefined,'matRow'+(materialEditing===i?' selected':''));
  const chip=node('span',undefined,'matChip');chip.style.backgroundColor=materials[r.look].bg;
  b.append(chip,node('b',materialDescription(r)),node('small',materialMachineLabel(r)+' · '+tr(materialOps[r.op])),node('small',tr(materialStates[r.state]),'matState '+r.state));
  b.onclick=()=>materialSelect(i);list.append(b);count++
 });
 $('matCount').textContent=count+' / '+materialRows.length;
 if(!count)list.append(node('p',tr('Sin fichas para estos filtros.'),'muted'))
}
function materialResetFilters(){
 for(const k of ['matSearch','matMachineFilter','matOpFilter','matStateFilter'])$(k).value=''
}
function materialControls(){
 const unsaved=materialEditing===null||materialDirty;
 $('matApply').disabled=unsaved||materialBusy;
 $('matApply').title=unsaved?tr('Guardá la ficha para usarla en la simulación.'):'';
 $('matDelete').disabled=materialEditing===null||materialBusy||materialDamaged;
 $('matCopy').disabled=materialEditing===null||materialBusy||materialDirty;
 $('matSave').disabled=materialBusy||materialDamaged;
 $('matImport').disabled=materialBusy||materialDamaged;
 $('matExport').disabled=!materialRows.length||materialBusy;
 $('matChoose').disabled=materialBusy;
 $('matRemove').disabled=materialBusy||!materialPhoto;
 $('matMismatch').textContent=materialField('machine').value!==project.machineId?tr('La ficha corresponde a otra máquina. Solo se usa el aspecto visual.'):'';
 $('matEvidence').textContent=tr(materialStates[materialField('state').value]);
 $('matEvidence').className='matState '+materialField('state').value;
 $('matLook').style.backgroundColor=materials[materialField('look').value].bg;
 $('matPhoto').classList.toggle('hidden',!materialPhoto);
 if(!materialPhoto)$('matPhoto').removeAttribute?.('src');
 else if($('matPhoto').src!==materialPhoto)$('matPhoto').src=materialPhoto
}
function materialLeave(){return !materialBusy&&(!materialDirty||confirm(tr('¿Descartar los cambios sin guardar?')))}
function materialSelect(index,look=project.material,force=false,duplicate=false){
 if(!force&&!materialLeave())return;
 const row=materialRows[index];
 materialEditing=duplicate?null:index;materialDirty=duplicate;
 for(const key of materialFields)materialField(key).value=row?.[key]??({machine:project.machineId,op:'engrave',state:'unknown',look}[key]??'');
 if(duplicate){materialField('state').value='unknown';materialField('result').value=''}
 else if(!row&&look!==null)materialField('name').value=tr(materialLooks[look]);
 materialPhoto=duplicate?'':row?.photo||'';
 materialMessage(materialDamaged?materialErrors.file:'');materialControls();materialList();
 $('matEditor').scrollTop=0
 if(!force&&window.matchMedia?.('(max-width:760px)').matches)$('matEditor').scrollIntoView({block:'start'})
}
function materialRenderOptions(){
 materialMachines();
 materialOptions(materialField('look'),materialLooks);
 materialOptions(materialField('op'),materialOps);
 materialOptions(materialField('state'),materialStates);
 materialOptions($('matOpFilter'),materialOps,'Todas las operaciones');
 materialOptions($('matStateFilter'),materialStates,'Todos los estados');
 $('matTemplates').replaceChildren();
 for(const [key,title] of Object.entries(materialLooks)){
  const b=node('button',tr(title)),chip=node('i',undefined,'matChip');chip.style.backgroundColor=materials[key].bg;
  b.prepend?.(chip);b.onclick=()=>materialSelect(null,key);$('matTemplates').append(b)
 }
}
function materialOpen(){
 if(!['design','sim'].includes(mode))return;
 materialLoad();materialRenderOptions();materialResetFilters();
 const i=materialRows.findIndex(r=>JSON.stringify(materialSnapshot(r))===JSON.stringify(project.materialInfo));
 materialSelect(i>=0?i:materialRows.length?0:null,project.material,true);
 $('materialDialog').showModal()
}
function materialRead(){
 const row={photo:materialPhoto};
 for(const key of materialFields){
  const field=materialField(key);materialCheck(!field.validity?.badInput);
  row[key]=Object.hasOwn(materialNumbers,key)?(field.value===''?null:Number(field.value)):field.value
 }
 const m=profileById(row.machine);
 row.machineName=m?profileDisplayName(m):materialRows.find(r=>r.machine===row.machine)?.machineName;
 return materialRecord(row)
}
function materialSave(){
 if(materialBusy)return;
 try{
  const row=materialRead(),next=materialRows.slice();
  const i=materialEditing??next.length;next[i]=row;
  materialPersist(next);materialResetFilters();materialMachines();materialSelect(i,row.look,true);materialMessage('Ficha guardada.')
 }catch(e){materialMessage(e.message)}
}
function materialDelete(){
 if(materialEditing===null||materialBusy||!confirm(tr('¿Eliminar esta ficha de la biblioteca local?')))return;
 try{
  materialPersist(materialRows.filter((_,i)=>i!==materialEditing));materialMachines();materialResetFilters();
  materialSelect(materialRows.length?0:null,project.material,true);materialMessage('Ficha eliminada.')
 }catch(e){materialMessage(e.message)}
}
async function materialThumbnail(file){
 materialCheck(file.size>0&&file.size<=6000000&&['image/jpeg','image/png','image/webp'].includes(file.type),materialErrors.photo);
 const url=URL.createObjectURL(file);
 try{
  const im=new Image();im.src=url;await im.decode();
  materialCheck(im.naturalWidth>0&&im.naturalHeight>0&&im.naturalWidth*im.naturalHeight<=30000000,materialErrors.photo);
  const canvas=document.createElement('canvas'),scale=Math.min(1,480/Math.max(im.naturalWidth,im.naturalHeight));
  canvas.width=Math.max(1,Math.round(im.naturalWidth*scale));canvas.height=Math.max(1,Math.round(im.naturalHeight*scale));
  const c=canvas.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,canvas.width,canvas.height);c.drawImage(im,0,0,canvas.width,canvas.height);
  const photo=canvas.toDataURL('image/jpeg',.75);materialCheck(photo.length<=180000,materialErrors.photo);return photo
 }finally{URL.revokeObjectURL(url)}
}
async function materialFile(input,photo){
 const file=input.files?.[0];input.value='';if(!file||materialBusy)return;
 const epoch=++materialEpoch;materialBusy=true;materialControls();
 try{
  if(photo){
   const thumb=await materialThumbnail(file);if(epoch!==materialEpoch)return;
   materialPhoto=thumb;materialDirty=true;materialMessage()
  }else{
   materialCheck(file.size<=9600000,materialErrors.file);
   const raw=await file.text();if(epoch!==materialEpoch)return;
   for(const row of materialDecode(raw)){
    if(!row.photo)continue;
    const im=new Image();im.src=row.photo;
    await im.decode();if(epoch!==materialEpoch)return;
    materialCheck(im.naturalWidth>0&&im.naturalHeight>0&&Math.max(im.naturalWidth,im.naturalHeight)<=480,materialErrors.file)
   }
   materialMerge(raw);materialResetFilters();materialMachines();materialList();materialMessage('Biblioteca importada sin sobrescribir fichas.')
  }
 }catch(e){materialMessage(photo?materialErrors.photo:Object.values(materialErrors).includes(e.message)?e.message:materialErrors.file)}
 finally{if(epoch===materialEpoch){materialBusy=false;materialControls()}}
}
$('matOpen').onclick=materialOpen;
$('matClose').onclick=()=>{if(materialLeave())$('materialDialog').close()};
$('materialDialog').oncancel=e=>{if(!materialLeave())e.preventDefault()};
$('materialDialog').onclose=()=>{materialEpoch++;materialBusy=false;materialDirty=false};
$('matSave').onclick=materialSave;$('matDelete').onclick=materialDelete;
$('matNew').onclick=()=>{if(materialLeave()){materialSelect(null,project.material,true);materialField('name').value='';materialField('name').focus?.()}};
$('matCopy').onclick=()=>materialSelect(materialEditing,project.material,false,true);
$('matApply').onclick=()=>{
 if(!materialDirty&&materialEditing!==null&&!materialBusy&&materialApply(materialRows[materialEditing]))$('materialDialog').close()
};
$('matChoose').onclick=()=>$('matImageFile').click();
$('matRemove').onclick=()=>{materialPhoto='';materialDirty=true;materialControls()};
$('matImport').onclick=()=>$('matFile').click();
$('matExport').onclick=()=>download(new Blob([materialPackage(materialRows)],{type:'application/json'}),'trazar-materiales.json');
$('matFile').onchange=e=>materialFile(e.target,false);
$('matImageFile').onchange=e=>materialFile(e.target,true);
for(const key of materialFields)materialField(key).oninput=()=>{materialDirty=true;materialMessage();materialControls()};
for(const key of ['matSearch','matMachineFilter','matStateFilter','matOpFilter'])$(key).oninput=materialList;
