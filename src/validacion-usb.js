// Comparación documental de una lectura. Nunca abre puertos ni autoriza movimientos.
let usbRecord=null;
function usbVersionKnown(version){return typeof version==='string'&&/^1\.1[a-z]?(?:\.\d+)?$/i.test(version)}
function usbModalSafe(modal){
 const words=String(modal||'').trim().split(/\s+/);
 const groups=[['G54',/^G0*5[4-9]/],['G21',/^G0*2[01]/],['M5',/^M0*[345]/],['M9',/^M0*[789]/],['S0',/^S/]];
 return words.every(v=>/^[A-Z]-?\d+(?:\.\d+)?$/.test(v))&&groups.every(([value,re])=>words.includes(value)&&words.filter(v=>re.test(v)).length===1)
}
function usbAssessment(d,m){
 const rows=[],s=d.settings||{};
 function check(label,value,valid){
  const missing=value==null;
  rows.push({label,value:missing?'—':String(value),status:missing?'Sin datos':valid?'Coincide':'Revisar'})
 }
 const versionOK=usbVersionKnown(d.version);
 check('GRBL',versionOK?d.version:d.version?'?':null,versionOK);
 check('Estado informado',d.state,d.state==='Idle'&&d.complete&&!d.conflict);
 check('USB · 115200',d.usb?.baudRate,d.usb?.baudRate===115200);
 check('G54 · G21 · M5 · M9 · S0',d.modal?usbModalSafe(d.modal)?'✓':'×':null,usbModalSafe(d.modal));
 for(const [key,expected] of [[13,0],[31,0],[32,1],[130,m?.w],[131,m?.h]]){
  check('$'+key+' = '+(expected??'—'),s[key],Number.isFinite(expected)&&s[key]===expected)
 }
 for(const key of [30,110,111])check('$'+key+' > 0',s[key],Number.isFinite(s[key])&&s[key]>0);
 const real=!!m&&m.id!=='virtual';
 return {at:d.at,width:m?.w,height:m?.h,real,rows,complete:!!d.complete,
  summary:!real?'Elegí un perfil de láser real.':!d.complete||d.conflict||rows.some(r=>r.status!=='Coincide')?'Revisión pendiente':'Sin diferencias en los datos comparados'}
}
function usbRecordLines(r){
 return [tr('Ficha de compatibilidad USB'),r.at,tr('Área nominal')+' · '+r.width+' × '+r.height+' mm',
  tr(r.summary),...r.rows.map(x=>tr(x.label)+' · '+x.value+' · '+tr(x.status)),tr('Esta lectura no valida el hardware ni autoriza la emisión.')]
}
function renderUsbRecord(){
 const root=$('usbRecordRows'),r=usbRecord;
 root.replaceChildren();$('usbRecordExport').disabled=!r;
 $('usbRecordSummary').textContent=tr(r?r.summary:'Todavía no hay una lectura.');
 if(!r)return;
 root.append(node('div',r.at+' · '+r.width+' × '+r.height+' mm','muted'));
 for(const x of r.rows){
  const row=node('div',undefined,'usbRecordRow');
  row.append(node('span',tr(x.label)),node('b',x.value),node('span',tr(x.status),x.status==='Coincide'?'muted':'job-warn'));
  root.append(row)
 }
}
$('usbRecordExport').onclick=()=>{
 if(!usbRecord)return;
 download(new Blob(['\uFEFF',usbRecordLines(usbRecord).join('\r\n')],{type:'text/plain;charset=utf-8'}),'TRAZAR-USB.txt')
};
