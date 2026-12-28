// Planificación local. Cada fila se interpreta como datos, nunca como una fórmula.
const batchMessages={
 csv:'Revisá encabezados, comillas y columnas. Máximo 500 filas y 1 MB en UTF-8.',
 fields:'Revisá las columnas y los valores. Usá hasta 100 caracteres por campo.',
 barcode:'Usá solo caracteres ASCII imprimibles para el código de barras.',
 template:'Agregá texto al diseño y desbloqueá la plantilla.',
 size:'La plantilla no entra en el área útil.',
 numbers:'Revisá la numeración y la separación.',
 limit:'La propuesta supera los límites del proyecto. Reducí las copias.'
};
function batchFail(key,row){
 const error=new Error(batchMessages[key]);error.row=row;throw error
}
function batchCSV(raw){
 if(raw.length>1e6||new TextEncoder().encode(raw).length>1e6||raw.includes('\0'))batchFail('csv');
 const s=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
 if(!s.trim())return {headers:[],rows:[]};
 let quoted=false,sep=',';
 for(const ch of s){
  if(ch==='"')quoted=!quoted;
  if(!quoted&&ch==='\n')break;
  if(!quoted&&[',',';','\t'].includes(ch)){sep=ch;break}
 }
 const lines=[];let line=[],value='',closed=false;quoted=false;
 for(let i=0;i<=s.length;i++){
  const ch=s[i]??'\n';
  if(quoted){
   if(ch!=='"')value+=ch;
   else if(s[i+1]==='"'){value+='"';i++}
   else{quoted=false;closed=true}
  }else if(ch===sep||ch==='\n'){
   line.push(value.trim());value='';closed=false;
   if(line.length>64)batchFail('csv');
   if(ch==='\n'){
    if(line.length>1||line[0])lines.push(line);
    if(lines.length>501)batchFail('csv');
    line=[]
   }
  }else if(closed){if(ch.trim())batchFail('csv')}
  else if(ch==='"'){if(value.trim())batchFail('csv');quoted=true;value=''}
  else value+=ch
 }
 const [headers,...rows]=lines;
 if(quoted||!headers||!rows.length||headers.some(h=>!h||h==='#'||h.length>64||/[{}\n]/.test(h))||
   new Set(headers).size!==headers.length||rows.some(r=>r.length!==headers.length))batchFail('csv');
 return {headers,rows}
}
function batchValues(data,fields,{first,digits,count}){
 const n=data.rows.length||count;
 if(!Number.isInteger(n)||n<1||n>500||!Number.isInteger(first)||first<0||first>999999999||
   !Number.isInteger(digits)||digits<1||digits>12)batchFail('numbers');
 return Array.from({length:n},(_,i)=>fields.map(({pattern,kind})=>{
  if(pattern.length>512||/[{}]/.test(pattern.replace(/\{[^{}]+\}/g,'')))batchFail('fields',i+1);
  const value=pattern.replace(/\{([^{}]+)\}/g,(_,key)=>{
   if(key==='#')return String(first+i).padStart(digits,'0');
   const j=data.headers.indexOf(key);
   if(j<0||!data.rows[i][j]||data.rows[i][j].length>100)batchFail('fields',i+1);
   return data.rows[i][j]
  });
  if(!value.trim()||value.length>100||/[\x00-\x1f]/.test(value))batchFail('fields',i+1);
  if(kind==='bar'&&/[^ -~]/.test(value))batchFail('barcode',i+1);
  return value
 }))
}
// Las zonas blancas se incluyen en el PNG que viaja con el proyecto.
function batchMatrix(kind,value){
 if(kind==='qr'){
  const qr=batchEncoders.qrcode(0,'M');qr.addData(value,'Byte');qr.make();
  const n=qr.getModuleCount();
  return {w:n+8,h:n+8,dark:(x,y)=>x>=4&&y>=4&&x<n+4&&y<n+4&&qr.isDark(y-4,x-4)}
 }
 const code={};batchEncoders.barcode(code,value,{format:'CODE128'});
 const bits=code.encodings.map(e=>e.data).join('');
 return {w:bits.length+20,h:1,dark:x=>bits[x-10]==='1'}
}
function batchCode(kind,value,ratio=1){
 const m=batchMatrix(kind,value),c=document.createElement('canvas'),scale=kind==='qr'?5:2;
 c.width=m.w*scale;c.height=kind==='qr'?m.h*scale:Math.max(1,Math.min(256,Math.round(c.width*ratio)));
 const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.fillStyle='black';
 for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++)if(m.dark(x,y))g.fillRect(x*scale,y*scale,scale,kind==='qr'?scale:c.height);
 return c
}
function batchTemplate(){
 if(!project.objects.length){
  const items=[defaults('rect',{x:0,y:0,w:65,h:30,operation:'cut'}),
   defaults('text',{x:3,y:5,w:32,h:8,text:tr('Etiqueta inicial')}),
   defaults('text',{x:3,y:16,w:32,h:8,text:'{#}'}),
   defaults('text',{x:38,y:3,w:24,h:24,text:'{#}'})];
  const group=id();for(const item of items)item.group=group;
  return {items,starter:true}
 }
 const items=project.objects.filter(o=>included(layerFor(o)));
 if(!items.some(o=>o.type==='text')||items.some(locked))batchFail('template');
 return {items,starter:false}
}
function batchLayout(items,count,gap){
 if(!Number.isFinite(gap)||gap<0||gap>2000)batchFail('numbers');
 const p=project.piece,m=p.margin,b=bounds(items);
 if(!pieceValid()||!b||b.w>p.w-2*m+nestEps||b.h>p.h-2*m+nestEps)batchFail('size');
 const retained=project.objects.filter(o=>!items.includes(o));
 const nodes=a=>a.reduce((n,o)=>n+(o.nodes?.length||0),0);
 const perCopy=nodes(items);
 const max=Math.min(count,Math.floor((500-retained.length)/items.length),
  perCopy?Math.floor((16000-nodes(retained))/perCopy):count);
 if(max<1)batchFail('limit');
 let free=[{x:p.x+m,y:p.y+m,w:p.w-2*m+gap,h:p.h-2*m+gap}];
 for(const o of retained)if(layerFor(o).visible)free=nestSubtract(free,{x:o.x,y:o.y,w:geom(o).w+gap,h:geom(o).h+gap});
 const unit={...b,items};
 const {placed}=nestPack(Array(max).fill(unit),free,gap,false,false);
 if(!placed.length)batchFail('size');
 return {retained,placed,pages:Math.ceil(count/placed.length)}
}
function batchSheet(layout,values,fields,page){
 const {retained,placed}=layout,offset=page*placed.length;
 const objects=retained.slice(),images=new Map(),rows=values.slice(offset,offset+placed.length);
 if(!rows.length)batchFail('size');
 let bytes=JSON.stringify(retained).length;
 rows.forEach((row,i)=>{
  const groups=new Map();let index=0;
  for(const o of placed[i].positioned||nestObjects(placed[i])){
   o.id=id();
   if(o.nodes)o.nodes=o.nodes.map(point=>point.slice());
   if(o.group){
    if(!groups.has(o.group))groups.set(o.group,id());
    o.group=groups.get(o.group)
   }
   if(o.type==='text'&&fields){
    const kind=fields[index].kind,value=row[index++];
    o.text=value;
    if(kind!=='text'){
     const img=batchCode(kind,value,o.h/o.w);
     if(kind==='qr'){
      const {cx,cy}=geom(o);o.w=o.h=Math.min(o.w,o.h);
      const g=geom(o);o.x=cx-g.w/2;o.y=cy-g.h/2
     }
     o.type='image';o.src=img.toDataURL('image/png');images.set(o.src,img)
    }
   }
   if(!objectFits(o))batchFail('size');
   bytes+=JSON.stringify(o).length;if(bytes>29e6)batchFail('limit');
   objects.push(o)
  }
 });
 const layers=listOf(),version=objects.some(o=>o.type==='vector')?6:5;
 const data={...project,version,layers,objects};
 TRAZAR_JOB.validateLayers(data);TRAZAR_JOB.validateVectors(objects);
 if(new TextEncoder().encode(JSON.stringify(data)).length>30e6)batchFail('limit');
 return {data,rows,offset,images}
}
function batchApply(sheet){
 if(!sheet||mode!=='design')return false;
 checkpoint();project.objects=sheet.data.objects;project.layers=sheet.data.layers;
 marked.clear();selected=null;sync();return true
}
let batchState=null,batchTimer,batchToken=0;
function batchPaint(sheet){
 const c=$('batchCanvas'),p=project.piece,k=1200/Math.max(p.w,p.h);
 c.width=Math.max(1,Math.round(p.w*k));c.height=Math.max(1,Math.round(p.h*k));
 const g=c.getContext('2d');g.setTransform(k,0,0,k,-p.x*k,-p.y*k);g.imageSmoothingEnabled=false;
 g.fillStyle='#d7e3ec';g.fillRect(p.x,p.y,p.w,p.h);g.fillStyle='#fff';
 g.fillRect(p.x+p.margin,p.y+p.margin,p.w-2*p.margin,p.h-2*p.margin);
 for(const o of sheet.data.objects){
  if(!layerFor(o).visible)continue;
  const img=sheet.images.get(o.src);
  if(!img){objectDraw(g,o,false);continue}
  const b=geom(o);g.save();g.translate(b.cx,b.cy);g.rotate(b.rad);g.drawImage(img,-o.w/2,-o.h/2,o.w,o.h);g.restore()
 }
}
function batchReset(){
 clearTimeout(batchTimer);
 if(batchState)batchState.sheet=null;
 $('batchSave').disabled=$('batchApply').disabled=$('batchPrev').disabled=$('batchNext').disabled=true;
 $('batchCanvas').hidden=true;
 for(const key of ['batchPage','batchRows','batchError'])$(key).textContent=''
}
function batchRefresh(page=0){
 batchReset();
 const state=batchState;if(!state)return;
 try{
  const number=id=>$(id).value===''?NaN:Number($(id).value);
  const cols=$('batchCols');cols.replaceChildren();
  const csv=batchCSV($('batchData').value);
  if(state.starter&&!state.fields[0].edited){
   state.fields[0].input.value=csv.headers.length?'{'+csv.headers[0]+'}':tr('Etiqueta inicial')
  }
  $('batchCount').disabled=!!csv.rows.length;
  for(const key of ['#',...csv.headers]){
   const b=node('button','{'+key+'}');
   b.onclick=()=>{
    const field=state.target||state.fields[0],input=field.input;
    field.edited=true;
    input.setRangeText(b.textContent,input.selectionStart,input.selectionEnd,'end');input.focus();batchRefresh()
   };cols.append(b)
  }
  const fields=state.fields.map(f=>({pattern:f.input.value,kind:f.select.value}));
  const values=batchValues(csv,fields,{first:number('batchFirst'),digits:number('batchDigits'),count:number('batchCount')});
  const choice=$('batchJig').value;
  $('batchGap').disabled=!!choice;
  const layout=choice?jigLayout(state.items,state.jigs[Number(choice)-1].slots,values.length):batchLayout(state.items,values.length,number('batchGap'));
  const sheet=batchSheet(layout,values,fields,page);
  batchPaint(sheet);$('batchCanvas').hidden=false;
  $('batchPage').textContent=tr('Plancha')+' '+(page+1)+' / '+layout.pages;
  $('batchRows').textContent=sheet.rows.map((row,i)=>(sheet.offset+i+1)+' · '+row.join(' · ')).join('\n');
  $('batchPrev').disabled=!page;$('batchNext').disabled=page+1>=layout.pages;
  $('batchSave').disabled=$('batchApply').disabled=false;state.sheet=sheet;state.page=page
 }catch(e){
  $('batchError').textContent=(e.row?tr('Registro')+' '+e.row+' · ':'')+tr(e.message||batchMessages.fields)
 }
}
function batchEdit(){
 batchReset();batchTimer=setTimeout(()=>batchRefresh(),180)
}
$('batchOpen').onclick=()=>{
 if(mode!=='design')return;
 let template;
 try{template=batchTemplate()}catch(e){alert(tr(e.message));return}
 const {items,starter}=template;
 if(starter&&(!compatible(items[1],layerFor(items[1]))||!included(layerFor(items[1]))||locked(items[1]))){alert(tr(batchMessages.template));return}
 batchState={items,starter,fields:[],page:0};$('batchFields').replaceChildren();$('batchData').value='';
 batchState.jigs=jigLibrary();jigOptions($('batchJig'),batchState.jigs,'Distribución automática');
 $('batchJig').onchange=()=>batchRefresh();
 $('batchCount').value=6;$('batchFirst').value=1;$('batchDigits').value=3;$('batchGap').value=2;
 for(const o of items.filter(o=>o.type==='text')){
  const line=node('div'),input=node('input'),select=node('select');
  const label=tr('Texto variable')+' '+(batchState.fields.length+1);
  input.maxLength=512;input.value=o.text;input.setAttribute?.('aria-label',label);select.setAttribute?.('aria-label',label+' · '+tr('Campos de la plantilla'));
  for(const [key,title] of [['text','Texto variable'],['qr','Código QR'],['bar','Código de barras 128']]){
   const opt=node('option',tr(title));opt.value=key;select.append(opt)
  }
  select.value=starter&&o===items.at(-1)?'qr':'text';
  const field={input,select,edited:false};
  input.onfocus=()=>batchState.target=field;
  input.oninput=()=>{field.edited=true;batchEdit()};select.onchange=batchEdit;
  batchState.fields.push(field);line.append(input,select);$('batchFields').append(line)
 }
 $('batchDialog').showModal();batchRefresh()
};
for(const key of ['batchData','batchCount','batchFirst','batchDigits','batchGap'])$(key).oninput=()=>{batchToken++;batchEdit()};
$('batchImport').onclick=()=>$('batchFile').click();
$('batchFile').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return;
 const token=++batchToken;batchReset();
 try{
  if(f.size>1e6)batchFail('csv');
  const raw=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
  if(token!==batchToken)return;
  $('batchData').value=raw;batchRefresh()
 }catch{if(token===batchToken)$('batchError').textContent=tr(batchMessages.csv)}
};
$('batchPrev').onclick=()=>batchRefresh(batchState.page-1);
$('batchNext').onclick=()=>batchRefresh(batchState.page+1);
$('batchClose').onclick=()=>$('batchDialog').close();
$('batchDialog').onclose=()=>{
 batchToken++;batchReset();batchState=null;$('batchData').value='';$('batchFields').replaceChildren();$('batchCols').replaceChildren();$('batchCanvas').width=1
};
$('batchApply').onclick=()=>{if(batchApply(batchState?.sheet))$('batchDialog').close()};
$('batchSave').onclick=()=>{
 if(!batchState?.sheet)return;
 download(new Blob([JSON.stringify(batchState.sheet.data)],{type:'application/json'}),tr('Plancha')+'-'+(batchState.page+1)+'.lasear')
};
