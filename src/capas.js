// Capas de diseño y grupos de posición. Sin comunicación con dispositivos.
const listOf=(p=project)=>TRAZAR_JOB.layerList(p);
const planned=(p=project)=>TRAZAR_JOB.planObjects(p);
const operations={object:'Por objeto',engrave:'Grabado',cut:'Corte (visual)',mark:'Marcado vectorial',reference:'Solo referencia'};
let activeLayer='base';
const marked=new Set();
function layerFor(o){return listOf().find(l=>l.id===(o?.layer??'base'))}
function active(){return listOf().find(l=>l.id===activeLayer)||layerFor(null)}
function layerName(l){return l.name||tr('Capa inicial')}
function included(l){return l.visible&&l.enabled&&l.operation!=='reference'}
function locked(o){return !!o.locked||layerFor(o).locked}
function members(o){return !o?[]:o.group?project.objects.filter(t=>t.group===o.group):[o]}
function editableObjects(){return listOf().flatMap(l=>l.visible?project.objects.filter(o=>(o.layer??'base')===l.id):[])}
function designObjects(){
 return editableObjects().map(o=>{
  const l=layerFor(o),op=l.operation==='object'?o.operation:l.operation;
  return {...o,operation:op,fill:op==='mark'?'outline':o.fill,excluded:!included(l)};
 });
}
function compatible(o,l){return !(['text','image'].includes(o.type)&&['cut','mark'].includes(l.operation))}
function failLayer(msg='Operación incompatible con texto o imagen.'){
 status(msg);$('layerError').textContent=tr(msg);return false
}
function updateLayers(layers){
 checkpoint();project.layers=layers;marked.clear();
 if(current()&&!layerFor(current()).visible)selected=null;
 sync()
}
function newLayer(draft=false){
 if(mode!=='design'||listOf().length>=64)return false;
 let key;do{key=id()}while(listOf().some(l=>l.id===key));
 const l={id:key,name:tr('Capa')+' '+(listOf().length+1),operation:'engrave',locked:false,visible:true,enabled:true};
 if(draft)return editLayer(l);
 return insertLayer(l)
}
function insertLayer(l){
 const layers=[...listOf(),l];
 try{TRAZAR_JOB.validateLayers({...project,layers})}catch{return failLayer('Ingresá límites y parámetros de trabajo válidos.')}
 selected=null;activeLayer=l.id;updateLayers(layers);return true
}
function changeLayer(next){
 if(mode!=='design'||next.id!==active().id)return false;
 const layers=listOf().map(l=>l.id===next.id?next:l);
 if(project.objects.some(o=>layerFor(o)===active()&&!compatible(o,next)))return failLayer();
 try{TRAZAR_JOB.validateLayers({...project,layers})}catch{return failLayer('Ingresá límites y parámetros de trabajo válidos.')}
 updateLayers(layers);return true
}
function reorderLayer(by){
 const layers=listOf().slice(),i=layers.indexOf(active()),j=i+by;
 if(mode!=='design'||!layers[j])return false;
 [layers[i],layers[j]]=[layers[j],layers[i]];updateLayers(layers);return true
}
function deleteLayer(){
 const l=active();
 if(mode!=='design'||l.id==='base'||l.locked||project.objects.some(o=>layerFor(o)===l))return false;
 activeLayer='base';updateLayers(listOf().filter(t=>t!==l));return true
}
function picked(){
 return marked.size?project.objects.filter(o=>marked.has(o.id)):members(current())
}
function assignLayer(key){
 const dest=listOf().find(l=>l.id===key),items=picked();
 if(mode!=='design'||!items.length||!dest)return false;
 if(dest.locked||items.some(o=>layerFor(o).locked))return failLayer('Elegí una capa visible y desbloqueada.');
 if(items.some(o=>!compatible(o,dest)))return failLayer();
 checkpoint();for(const o of items)o.layer=key;
 marked.clear();activeLayer=key;selected=dest.visible?items[0].id:null;sync();return true
}
function groupPicked(){
 const items=picked();
 if(mode!=='design'||items.length<2||items.some(o=>layerFor(o).locked||layerFor(o)!==layerFor(items[0])))return failLayer('Elegí dos o más objetos de una misma capa desbloqueada.');
 let group;do{group=id()}while(project.objects.some(o=>o.group===group));
 checkpoint();for(const o of items)o.group=group;
 selected=items[0].id;activeLayer=layerFor(items[0]).id;marked.clear();sync();return true
}
function ungroup(){
 const o=current();if(mode!=='design'||!o?.group||layerFor(o).locked)return false;
 checkpoint();for(const m of members(o))delete m.group;
 marked.clear();sync();return true
}
function duplicateSet(){
 const items=members(current());
 if(mode!=='design'||!items.length||layerFor(current()).locked||project.objects.length+items.length>500)return false;
 try{TRAZAR_JOB.validateVectors([...project.objects,...items])}catch{return failLayer('Geometría o pieza incompatible.')}
 const b=bounds(items),dx=Math.min(8,Math.max(0,project.width-b.x-b.w)),dy=Math.min(8,Math.max(0,project.height-b.y-b.h));
 let group;do{group=id()}while(project.objects.some(o=>o.group===group));
 checkpoint();
 for(const o of items){
  const n={...copy(o),id:id(),locked:false,x:o.x+dx,y:o.y+dy};
  if(o.group)n.group=group;
  project.objects.push(n);if(o.id===selected)selected=n.id
 }
 marked.clear();sync();status('Objeto duplicado');return true
}
function moveGroup(items,k,value){
 const b=bounds(items);
 if(items.some(locked)||!['x','y'].includes(k)||!String(value).trim()||!Number.isFinite(Number(value))){syncProps();return false}
 const d=clamp(Number(value),0,Math.max(0,k==='x'?project.width-b.w:project.height-b.h))-b[k];
 checkpoint();for(const o of items)o[k]+=d;sync();return true
}
function readLayers(p,q){
 if(p.version<5){
  if(p.layers!==undefined||p.objects.some(o=>o.layer!=null||o.group!=null))throw Error('Formato de proyecto inválido');
  return
 }
 if(!Array.isArray(p.layers)||p.layers.length>64||p.layers.some(l=>!l))throw Error('Formato de proyecto inválido');
 q.layers=p.layers.map(l=>({id:l.id,name:l.name,operation:l.operation,visible:l.visible,enabled:l.enabled,locked:l.locked,feed:l.feed??null,power:l.power??null,passes:l.passes??null}));
 q.objects.forEach((o,i)=>{
  const source=p.objects[i];
  if(!['cut','engrave'].includes(source.operation)||source.operation!==o.operation)throw Error('Objeto no compatible');
  if(source.layer!=null)o.layer=source.layer;
  if(source.group!=null)o.group=source.group
 });
 TRAZAR_JOB.validateLayers(q)
}
function listOptions(el,value){
 el.replaceChildren();
 listOf().forEach((l,i)=>{
  const opt=node('option',(i+1)+' · '+layerName(l)+' · '+tr(operations[l.operation])+(included(l)?'':' ×')+(l.locked?' 🔒':''));
  opt.value=l.id;el.append(opt)
 });
 el.value=value
}
let layerDraft;
function editLayer(l=active()){
 layerDraft=l;$('layerError').textContent='';
 $('layerName').value=layerName(l);$('layerOp').value=l.operation;
 for(const k of ['visible','locked','enabled'])$('layer-'+k).checked=l[k];
 for(const k of ['feed','power','passes'])$('layer-'+k).value=l[k]??'';
 $('layerDialog').showModal()
}
function applyLayer(){
 if(mode!=='design'||!layerDraft)return;
 const next={...layerDraft,name:$('layerName').value.trim(),operation:$('layerOp').value};
 if(!next.name)return failLayer('Ingresá un nombre de capa.');
 for(const k of ['visible','locked','enabled'])next[k]=$('layer-'+k).checked;
 for(const k of ['feed','power','passes']){
  const field=$('layer-'+k);
  if(field.validity?.badInput)return failLayer('Ingresá límites y parámetros de trabajo válidos.');
  next[k]=field.value===''?null:Number(field.value)
 }
 if(next.id===active().id?changeLayer(next):insertLayer(next))$('layerDialog').close()
}
function layerSummary(p=project,config={}){
 const rows=[],items=planned(p);
 for(const l of listOf(p)){
  const count=p.objects.filter(o=>(o.layer??'base')===l.id).length;
  if(!count)continue;
  if(!included(l))rows.push('× '+layerName(l)+' · '+tr('Excluida')+' ('+count+')')
 }
 const value=n=>Number.isFinite(n)?n:'—';
 let last='';
 for(const o of items){
  const l=o.settings,key=l.id+':'+o.operation;
  if(last===key)continue;
  last=key;
  rows.push(layerName(l)+' · '+tr(operations[o.operation])+' · F '+value(l.feed??config.feed)+' · S '+value(l.power??config.power)+' · ×'+value(l.passes??config.passes))
 }
 return rows.join('\n')
}
function syncLayers(){
 const list=$('layers'),scroll=list.scrollTop;
 list.replaceChildren();$('objectCount').textContent=project.objects.length;
 if(current()&&!layerFor(current()).visible)selected=null;
 if(!listOf().some(l=>l.id===activeLayer))activeLayer='base';
 const l=active(),idx=listOf().indexOf(l);
 $('layerTools').classList.toggle('hidden',mode!=='design');
 listOptions($('activeLayer'),activeLayer);
 listOptions($('destLayer'),activeLayer);
 $('layerUp').disabled=idx===0;$('layerDown').disabled=idx===listOf().length-1;
 $('layerDelete').disabled=l.id==='base'||l.locked||project.objects.some(o=>layerFor(o)===l);
 $('layerNew').disabled=listOf().length>=64;
 $('layerInfo').textContent=[l.visible?tr('Visible'):tr('Oculta'),included(l)?tr('Incluida'):tr('Excluida'),l.locked?tr('Bloqueada'):''].filter(Boolean).join(' · ');
 $('groupItems').disabled=marked.size<2;
 $('ungroupItems').disabled=!current()?.group||layerFor(current()).locked;
 $('moveItems').disabled=!picked().length;
 $('pickCount').textContent=marked.size;
 for(const layer of listOf()){
  const objects=project.objects.filter(o=>(o.layer??'base')===layer.id);
  const head=node('button',layerName(layer)+' · '+objects.length+(layer.visible?'':' ×')+(layer.locked?' 🔒':''),'layerHead'+(l===layer?' active':''));
  head.title=tr(operations[layer.operation]);head.onclick=()=>chooseLayer(layer.id);list.append(head);
  if(!layer.visible)continue;
  const groups=[...new Set(objects.map(o=>o.group).filter(Boolean))];
  for(const o of objects.reverse()){
   const row=node('div',undefined,'objectRow');
   const box=node('input');box.type='checkbox';box.checked=marked.has(o.id);box.disabled=layer.locked||mode!=='design';
   const name=o.type==='text'?(o.text||tr('Texto vacío')):tr(label[o.type]);
   box.title=tr('Seleccionar para agrupar')+' · '+name;box.setAttribute?.('aria-label',box.title);
   box.onchange=()=>{for(const m of members(o))box.checked?marked.add(m.id):marked.delete(m.id);syncLayers()};
   const b=node('button',undefined,'layer'+(members(current()).includes(o)?' selected':''));
   b.dataset.object=o.id;
   const op=layer.operation==='object'?o.operation:layer.operation;
   const dot=node('span',undefined,'dot '+(included(layer)?op:'reference'));
   b.title=tr(operations[op])+' · '+name;
   b.append(dot,node('span',(locked(o)?'🔒 ':'')+(o.group?'['+(groups.indexOf(o.group)+1)+'] ':'')+name));
   b.onclick=()=>{marked.clear();activeLayer=layer.id;selected=o.id;setMode('design');sync()};
   row.append(box,b);list.append(row)
  }
 }
 if(!project.objects.length)list.append(node('div',tr('No hay objetos'),'muted'));
 list.scrollTop=scroll;
}
function chooseLayer(key){activeLayer=key;selected=null;marked.clear();setMode('design');sync()}
function syncLayerProps(o){
 const layer=layerFor(o),group=!!o.group;
 for(const k of ['objectText','shapeFill','objLock','deleteObject'])$(k).disabled=layer.locked;
 $('operation').disabled=layer.locked||layer.operation!=='object';
 $('operation').value=layer.operation==='object'?o.operation:layer.operation;
 $('deleteObject').textContent=tr(group?'Eliminar grupo':'Eliminar objeto');
 $('shapeFillField').classList.toggle('hidden',!['rect','ellipse'].includes(o.type)||$('operation').value!=='engrave');
 if(group){
  const b=bounds(members(o));$('objX').value=mm(b.x);$('objY').value=mm(b.y);
  $('objW').value=mm(b.w);$('objH').value=mm(b.h)
 }
}
$('activeLayer').onchange=e=>chooseLayer(e.target.value);
$('layerNew').onclick=()=>newLayer(true);
$('layerEdit').onclick=()=>editLayer();
$('layerApply').onclick=applyLayer;
$('layerCancel').onclick=()=>$('layerDialog').close();
$('layerUp').onclick=()=>reorderLayer(-1);
$('layerDown').onclick=()=>reorderLayer(1);
$('layerDelete').onclick=deleteLayer;
$('groupItems').onclick=groupPicked;
$('ungroupItems').onclick=ungroup;
$('moveItems').onclick=()=>assignLayer($('destLayer').value);
