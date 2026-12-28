// Bases físicas declaradas en milímetros. Las guías nunca se agregan al trabajo.
const jigBad='Revisá la cuadrícula, las medidas y los márgenes. Máximo 100 posiciones.';
const jigOutside='Hay posiciones superpuestas o fuera del área útil.';
const jigFit='El diseño no entra en todas las posiciones. Revisá también los bloqueos y las referencias.';
const jigStorage='El navegador no permitió guardar el perfil. Usá otro navegador o revisá almacenamiento.';
const jigKey=()=>'trazar.bases.v1.'+project.machineId;
const jigAngles=[0,90,180,270];
let jig=null;
function jigValid(s){
 return s&&[s.x,s.y,s.w,s.h,s.margin].every(v=>Number.isFinite(v)&&v>=0&&v<=2000)&&
  Math.min(s.w,s.h)>2*s.margin&&jigAngles.includes(s.turn)
}
function jigCheck(slots){
 if(!Array.isArray(slots)||!slots.length||slots.length>100||!slots.every(jigValid))throw Error(jigBad);
 if(!pieceValid()||slots.some((s,i)=>!objectFits(s)||slots.slice(i+1).some(t=>nestOverlap(s,t))))throw Error(jigOutside);
 return slots
}
function jigMatrix(s,rows,cols,gap){
 if(!jigValid(s)||![rows,cols].every(n=>Number.isInteger(n)&&n>0)||rows*cols>100||!Number.isFinite(gap)||gap<0||gap>2000)throw Error(jigBad);
 return jigCheck(Array.from({length:rows*cols},(_,i)=>({...s,x:mm(s.x+(i%cols)*(s.w+gap)),y:mm(s.y+Math.floor(i/cols)*(s.h+gap))})))
}
function jigLibrary(){
 const raw=readStore(jigKey(),[]);
 return Array.isArray(raw)?raw.slice(0,50).filter(v=>v&&typeof v.name==='string'&&v.name.trim()&&v.name.length<=60&&
  Array.isArray(v.slots)&&v.slots.length>0&&v.slots.length<=100&&v.slots.every(jigValid)):[]
}
function jigOptions(select,entries,label){
 const first=node('option',tr(label));first.value='';select.replaceChildren(first);
 entries.forEach((v,i)=>{const opt=node('option',v.name+' · '+v.slots.length);opt.value=String(i+1);select.append(opt)});
 select.value=''
}
function jigLayout(items,slots,count=slots.length){
 jigCheck(slots);
 const retained=project.objects.filter(o=>!items.includes(o));
 if(!items.length||items.some(locked)||retained.some(o=>layerFor(o).visible&&slots.some(s=>nestOverlap(s,geom(o)))))throw Error(jigFit);
 const nodes=list=>list.reduce((sum,o)=>sum+(o.nodes?.length||0),0);
 if(retained.length+items.length*slots.length>500||nodes(retained)+nodes(items)*slots.length>16000)batchFail('limit');
 const b=bounds(items);
 const placed=slots.map(s=>{
  const k=s.turn/90,cos=[1,0,-1,0][k],sin=[0,1,0,-1][k];
  if((k%2?b.h:b.w)>s.w-2*s.margin+1e-7||(k%2?b.w:b.h)>s.h-2*s.margin+1e-7)throw Error(jigFit);
  const positioned=items.map(o=>{
   const g=geom(o),dx=g.cx-b.x-b.w/2,dy=g.cy-b.y-b.h/2;
   const copy={...o,angle:((o.angle||0)+s.turn)%360},box=geom(copy);
   copy.x=s.x+(s.w-box.w)/2+cos*dx-sin*dy;
   copy.y=s.y+(s.h-box.h)/2+sin*dx+cos*dy;
   if(!objectFits(copy,s))throw Error(jigFit);
   return copy
  });
  return {positioned}
 });
 return {placed,retained,pages:Math.ceil(count/placed.length)}
}
function jigGuide(slots,name){
 jigCheck(slots);
 const w=project.width,h=project.height,ruler=Math.min(100,w-10);
 const parts=slots.map((s,i)=>{
  const {x,y,w,h,margin:m,turn}=s;
  return '<g transform="translate('+x+' '+y+')"><rect width="'+w+'" height="'+h+'"/><rect x="'+m+'" y="'+m+'" width="'+(w-2*m)+'" height="'+(h-2*m)+'" stroke-dasharray="1 1"/><text x="'+w/2+'" y="'+h/2+'" font-size="'+Math.min(4,w/9,h/3)+'">'+String(i+1).padStart(2,'0')+' · '+turn+'°</text></g>'
 }).join('');
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'mm" height="'+(h+17)+'mm" viewBox="0 0 '+w+' '+(h+17)+'"><title>'+esc(name)+'</title><style>rect,path{fill:none;stroke:#111;stroke-width:0.2}text{font-family:sans-serif;text-anchor:middle;dominant-baseline:middle}</style><rect width="'+w+'" height="'+h+'"/>'+parts+'<g transform="translate(5 '+(h+6)+')"><path d="M0 -3V3M0 0H'+ruler+'m0 -3v6"/><text font-size="4" x="'+ruler/2+'" y="6">'+ruler+' mm</text></g></svg>'
}
function jigPaint(){
 const c=$('jigPreview'),w=project.width,h=project.height,k=1200/Math.max(w,h);
 c.width=Math.round(k*w);c.height=Math.round(k*h);
 const g=c.getContext('2d');g.scale(k,k);
 const p=project.piece,m=p.margin;
 g.fillStyle='#34475b';g.fillRect(p.x,p.y,p.w,p.h);
 g.fillStyle='#edf4f9';g.fillRect(p.x+m,p.y+m,p.w-2*m,p.h-2*m);
 jig.slots.forEach((s,i)=>{
  g.fillStyle=i===jig.slot?'#ffcf91':'#9ed8e5';g.fillRect(s.x,s.y,s.w,s.h);
  g.strokeStyle='#165268';g.lineWidth=1.5/k;g.strokeRect(s.x,s.y,s.w,s.h);
  g.save();g.setLineDash([4/k,4/k]);g.strokeRect(s.x+s.margin,s.y+s.margin,s.w-2*s.margin,s.h-2*s.margin);g.restore();
  g.fillStyle='#143046';g.textAlign='center';g.textBaseline='middle';
 g.font='bold '+Math.min(45/k,s.h/3)+'px system-ui';
 g.fillText(String(i+1).padStart(2,'0')+' · '+s.turn+'°',s.x+s.w/2,s.y+s.h/2,s.w*.9)
 });
 $('jigSize').textContent=profileDisplayName(profileById(project.machineId))+' · '+w+' × '+h+' mm · '+jig.slots.length
}
function jigNumber(key){
 const value=$('jig'+key).value;return String(value).trim()===''?NaN:Number(value)
}
function jigInput(){
 const [x,y,w,h,margin,turn]=['X','Y','W','H','Margin','Turn'].map(jigNumber);return {x,y,w,h,margin,turn}
}
function jigMessage(text){$('jigMsg').textContent=tr(text)}
function jigGuard(fn){try{fn()}catch(e){jigMessage(e.message)}}
function jigReady(){
 if(jig.pending)throw Error('Aplicá los cambios de posición o generá la cuadrícula.');
 return jigCheck(jig.slots)
}
function jigShow(i=0){
 jig.slot=i;jig.pending=false;
 const s=jig.slots[i];
 for(const key of ['X','Y','W','H','Margin','Turn'])$('jig'+key).value=String(s[key.toLowerCase()]);
 const sel=$('jigSlot');sel.replaceChildren();
 jig.slots.forEach((_,index)=>{const opt=node('option',String(index+1).padStart(2,'0'));opt.value=String(index);sel.append(opt)});
 sel.value=String(i);$('jigRemove').disabled=jig.slots.length===1;$('jigDelete').disabled=jig.index<0;
 jigPaint();jigMessage('');jigGuard(jigReady)
}
function jigLoad(index){
 const p=project.piece,m=p.margin,stored=jig.entries[index];
 const w=p.w-2*m,h=p.h-2*m,gap=Math.min(3,w/20,h/20);
 const slot={x:p.x+m,y:p.y+m,w:Math.floor((w-3*gap)*250)/1000,h:Math.floor((h-2*gap)*1000/3)/1000,turn:0,margin:0};
 const slots=stored?stored.slots.slice():jigMatrix(slot,3,4,gap);
 jig.index=index;jig.slots=slots;jig.dirty=false;
 $('jigName').value=stored?.name||'';$('jigRows').value=stored?.rows??(stored?1:3);$('jigCols').value=stored?.cols??(stored?slots.length:4);
 $('jigGap').value=stored?.gap??mm(gap);$('jigList').value=stored?String(index+1):'';jigShow()
}
function jigDiscard(){return !jig.dirty&&!jig.pending||confirm(tr('¿Descartar cambios sin guardar?'))}
function jigStore(entries,index){
 if(!writeStore(jigKey(),entries))throw Error(jigStorage);
 jig.entries=entries;jigOptions($('jigList'),entries,'Nueva plantilla');jigLoad(index)
}
$('jigOpen').onclick=()=>{
 if(mode!=='design')return;
 if(!pieceValid()){alert(tr(jigOutside));return}
 jig={entries:jigLibrary()};jigOptions($('jigList'),jig.entries,'Nueva plantilla');
 $('jigTurn').replaceChildren();
 for(const n of jigAngles){const opt=node('option',n+'°');opt.value=String(n);$('jigTurn').append(opt)}
 try{jigLoad(-1);$('jigDialog').showModal()}catch(e){alert(tr(e.message))}
};
$('jigList').onchange=e=>{if(jigDiscard())jigLoad(Number(e.target.value)-1);else e.target.value=jig.index<0?'':String(jig.index+1)};
$('jigSlot').onchange=e=>{
 if(jig.pending&&!confirm(tr('¿Descartar cambios sin guardar?'))){e.target.value=String(jig.slot);return}
 jigShow(Number(e.target.value))
};
for(const key of ['X','Y','W','H','Turn','Margin','Rows','Cols','Gap'])$('jig'+key).oninput=()=>{jig.pending=true;jigMessage('Aplicá los cambios de posición o generá la cuadrícula.')};
$('jigName').oninput=()=>jig.dirty=true;
$('jigGrid').onclick=()=>jigGuard(()=>{
 jig.slots=jigMatrix(jigInput(),jigNumber('Rows'),jigNumber('Cols'),jigNumber('Gap'));jig.dirty=true;jigShow()
});
$('jigEdit').onclick=()=>jigGuard(()=>{
 const slots=jig.slots.slice();slots[jig.slot]=jigInput();jig.slots=jigCheck(slots);jig.dirty=true;jigShow(jig.slot)
});
$('jigRemove').onclick=()=>{if(jig.slots.length>1){jig.slots.splice(jig.slot,1);jig.dirty=true;jigShow(Math.min(jig.slot,jig.slots.length-1))}};
$('jigSave').onclick=()=>jigGuard(()=>{
 const name=$('jigName').value.trim(),slots=jigReady(),entries=jig.entries.slice(),i=jig.index<0?entries.length:jig.index;
 if(!name||name.length>60||i>=50||entries.some((v,j)=>j!==i&&v.name.toLowerCase()===name.toLowerCase()))throw Error('Asigná un nombre único. Máximo 50 plantillas por máquina.');
 entries[i]={name,slots,rows:jigNumber('Rows'),cols:jigNumber('Cols'),gap:jigNumber('Gap')};jigStore(entries,i);jigMessage('Plantilla guardada en este dispositivo.')
});
$('jigDelete').onclick=()=>jigGuard(()=>{
 if(jig.index>=0&&confirm(tr('¿Eliminar la plantilla guardada?')))jigStore(jig.entries.filter((_,i)=>i!==jig.index),-1)
});
$('jigGuide').onclick=()=>jigGuard(()=>{
 const name=$('jigName').value.trim()||tr('Nueva plantilla');
 download(new Blob([jigGuide(jigReady(),name)],{type:'image/svg+xml'}),name+'.svg')
});
$('jigApply').onclick=()=>jigGuard(()=>{
 const slots=jigReady(),layout=jigLayout(project.objects.filter(o=>included(layerFor(o))),slots);
 const sheet=batchSheet(layout,slots.map(()=>[]),null,0);
 if(jigDiscard()&&batchApply(sheet))$('jigDialog').close()
});
$('jigDialog').oncancel=e=>{if(!jigDiscard())e.preventDefault()};
$('jigClose').onclick=()=>{if(jigDiscard())$('jigDialog').close()};
