'use strict';
// Pruebas de localización con DOM, canvas y puerto USB simulados.
// No dependen de paquetes externos ni abren un puerto físico.
const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const html=fs.readFileSync(__dirname+'/../dist/index.html','utf8');
const src=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const markup=html.split('<script>')[0].replace(/<style>[\s\S]*?<\/style>/g,'');
const rawText=[...markup.matchAll(/>([^<>]+)</g)].map(m=>m[1]).filter(s=>s.trim());
const staticNodes=rawText.map(nodeValue=>({nodeValue,isConnected:true,parentElement:{closest:()=>null}}));
const originalAttrs=[...markup.matchAll(/\b(title|aria-label|placeholder)="([^"]+)"/g)].map(m=>({attr:m[1],original:m[2]}));
const noop=()=>{};
function setup(initial=new Map()){
  const storage=initial, textNodes=staticNodes.map(n=>({...n})), attrs=originalAttrs.map(a=>({isConnected:true,a:a.attr,original:a.original,value:a.original,getAttribute(k){return k===this.a?this.value:null},setAttribute(k,v){if(k===this.a)this.value=v}}));
  const all=new Map();
  const draw=new Proxy({measureText:t=>({width:t.length*12})},{get:(o,k)=>k in o?o[k]:noop,set:(o,k,v)=>(o[k]=v,true)});
  function make(k=''){
    return {id:k,children:[],checked:false,disabled:false,value:k==='baudRate'?'115200':'',textContent:'',style:{},dataset:{},classList:{toggle:noop},clientWidth:640,clientHeight:640,width:640,height:640,getContext:()=>draw,addEventListener:noop,replaceChildren(...v){this.children=v},append(...v){this.children.push(...v)},querySelector:()=>({}),click:noop,remove:noop};
  }
  function el(k){if(!all.has(k))all.set(k,make(k));return all.get(k)}
  const document={documentElement:{lang:'es-AR'},getElementById:el,createElement:()=>make(),querySelectorAll:s=>s==='[title],[aria-label],[placeholder]'?attrs:[],createTreeWalker(){let i=0;return {nextNode:()=>textNodes[i++]||null}},addEventListener:noop,body:make('body')};
  const sandbox={document,window:{devicePixelRatio:1,isSecureContext:true,addEventListener:noop},navigator:{language:'en-US'},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},TextEncoder,TextDecoder,setTimeout,clearTimeout,ResizeObserver:class{observe(){}},console,Image:class{},Date,Map,Math,JSON,Number,Object,String,requestAnimationFrame:()=>1,cancelAnimationFrame:noop};
  vm.createContext(sandbox);vm.runInContext(src,sandbox);
  const run=s=>vm.runInContext(s,sandbox);
  return {run,document,el,textNodes,attrs,storage,choose:language=>el('languageSelect').onchange({target:{value:language}}),text:node=>[node.textContent,...node.children.map(n=>typeof n==='string'?n:flatten(n))].join(' ')};
}
function flatten(node){return [node.textContent,...node.children.map(n=>typeof n==='string'?n:flatten(n))].join(' ')}
const neutral=new Set(['—','0','0%','1','2','3','4','5','10','20','50','45%','115200 baud','57600 baud','38400 baud','9600 baud','2000 mm/min','CO₂','MDF','X (mm)','Y (mm)','X: — Y: —','STUDIO','TRAZAR','TRAZAR STUDIO · 0.5.0','SmartCheck','T','✳','↖','↶','↷','╱','▧','▭','○','Castellano (Argentina)','English','Português (Brasil)','Français','हिन्दी']);
let n=0;function test(name,fn){fn();n++;console.log('OK · '+name)}
test('Primera visita en castellano aunque el navegador esté en inglés',()=>{
 const s=setup();assert.equal(s.document.documentElement.lang,'es-AR');assert.equal(s.el('languageSelect').value,'es-AR');assert.equal(s.el('stageTitle').textContent,'Editor de diseños');assert.equal(s.el('status').textContent,'Listo · Proyecto de demostración');
});
test('Inglés traduce los textos estáticos, etiquetas accesibles y los paneles dinámicos',()=>{
 const s=setup();s.choose('en');assert.equal(s.document.documentElement.lang,'en');assert.ok(s.textNodes.some(x=>x.nodeValue.trim()==='Open'));assert.ok(s.textNodes.some(x=>x.nodeValue.trim()==='Confirm safety (test)'));assert.ok(s.attrs.some(x=>x.original==='Buscar modelo…'&&x.value==='Search models…'));
 assert.equal(s.el('stageTitle').textContent,'Design editor');assert.equal(s.el('stageDetail').textContent,'Nominal area of 400 × 400 mm');assert.equal(s.el('pieceWarning').textContent,'Design is within the usable area.');assert.match(flatten(s.el('checkList')),/Machine profile and nominal area/);assert.match(flatten(s.el('catalogList')),/Blue diode/);
 assert.match(flatten(s.el('profileSummary')),/Generic virtual workbench/);assert.match(s.el('serialCapability').textContent,/Web Serial is unavailable/);assert.equal(s.el('serialStatus').textContent,'No physical connection.');
});
test('Cobertura de textos estáticos: cada texto y atributo de la interfaz está traducido o es neutro',()=>{
 const s=setup();s.choose('en');const uncovered=rawText.map(x=>x.trim()).filter(x=>!neutral.has(x)&&s.run('tr('+JSON.stringify(x)+')')===x);
 const attrs=originalAttrs.map(x=>x.original).filter(x=>!neutral.has(x)&&s.run('tr('+JSON.stringify(x)+')')===x);
 assert.deepEqual([...new Set([...uncovered,...attrs])],[]);
});
test('Selección persistente localmente; sesión nueva sin preferencia vuelve a castellano',()=>{
 const s=setup();s.choose('en');assert.equal(JSON.parse(s.storage.get('trazar.language')),'en');assert.equal(setup(s.storage).document.documentElement.lang,'en');assert.equal(setup().document.documentElement.lang,'es-AR');
 assert.equal(setup(new Map([['trazar.language','"xyz"']])).document.documentElement.lang,'es-AR');
});
test('Volver a castellano restaura exactamente los textos y atributos estáticos',()=>{
 const s=setup();s.choose('en');s.choose('es-AR');assert.equal(s.document.documentElement.lang,'es-AR');assert.deepEqual(s.textNodes.map(x=>x.nodeValue),rawText);assert.deepEqual(s.attrs.map(x=>x.value),originalAttrs.map(x=>x.original));assert.equal(s.el('stageTitle').textContent,'Editor de diseños');
});
test('Cambiar idioma no modifica el proyecto, revisión o aprobación virtual',()=>{
 const s=setup();s.run("virtual={connected:true,homed:true,alarm:false,obstacle:false,focus:true,protection:true};setMode('check');requestFrame();for(let time=0;time<=2500;time+=50)frameTick(time);approveJob()");
 assert.equal(s.run('approvedOK()'),true);const before=s.run('JSON.stringify({project,revision,framed,approved,virtual})');
 s.choose('en');assert.equal(s.run('JSON.stringify({project,revision,framed,approved,virtual})'),before);assert.equal(s.run('approvedOK()'),true);assert.equal(s.el('workState').textContent,'Virtually authorized');
 s.run('startRun();pauseOrContinue()');const paused=s.run('JSON.stringify({project,revision,framed,approved,running})');s.choose('es-AR');assert.equal(s.run('JSON.stringify({project,revision,framed,approved,running})'),paused);assert.equal(s.el('pauseRun').textContent,'Reanudar demostración');
});
test('Los textos del diseño no se traducen; el texto de un objeto nuevo sigue el idioma activo',()=>{
 const s=setup();s.run("add('text',{text:'Madera'})");const original=s.run('JSON.stringify(project.objects)');s.choose('en');assert.equal(s.run('JSON.stringify(project.objects)'),original);
 assert.match(flatten(s.el('layers')),/Madera/);s.run("add('text')");assert.equal(s.run('current().text'),'Your text');s.choose('es-AR');assert.equal(s.run('current().text'),'Your text');
});
test('Perfiles personalizados conservan nombres y tecnología canónica al cambiar de idioma',()=>{
 const s=setup();
 s.run("customProfiles.push({id:'custom-abc',brand:'Madera',name:'Texto',w:400,h:400,tech:'Diodo azul',power:null,wave:null,source:null,evidence:'Declarado',module:'Módulo informado por el usuario'});selectProfile('custom-abc')");
 const p=s.run('JSON.stringify(profileById(project.machineId))');s.choose('en');assert.equal(s.run('JSON.stringify(profileById(project.machineId))'),p);assert.equal(s.run("profileField(profileById(project.machineId),'brand')"),'Madera');assert.equal(s.run("profileField(profileById(project.machineId),'name')"),'Texto');assert.match(flatten(s.el('profileSummary')),/Blue diode/);
 for(const key of ['Diodo azul','Infrarrojo','CO₂','Fibra','Otra / desconocida'])assert.ok(html.includes('<option value="'+key+'">'+key+'</option>'));
});
test('El cambio de idioma no abre, cierra ni escribe en un puerto; datos GRBL y registro bruto intactos',()=>{
 const s=setup();s.run("serialPort={close:()=>{throw Error('Cierre no autorizado')}};serialWriter={write:()=>{throw Error('Escritura no autorizada')}};$('knownGrbl').checked=true;$('physicalSafe').checked=true;diag.state='Idle';diag.version='1.1h';serialLog('→ ?');serialLog('← <Idle|MPos:0,0,0>');serialLog('Puerto abierto; sin comandos automáticos.');serialMessage('Diagnóstico recibido. No se verificó movimiento, enfoque, seguridad ni potencia óptica reales.')");
 const before=s.run('JSON.stringify({diag,serialLines})');s.choose('en');assert.equal(s.run('JSON.stringify({diag,serialLines})'),before);assert.equal(s.run('serialConsent()'),true);assert.equal(s.run('serialPort!==null'),true);assert.match(s.el('serialStatus').textContent,/Diagnostics received/);assert.match(s.el('serialLog').textContent,/Port open; no automatic commands/);assert.match(s.el('serialLog').textContent,/<Idle\|MPos:0,0,0>/);
 s.choose('es-AR');assert.match(flatten(s.el('diagData')),/En reposo \(Idle\)/);assert.equal(s.run('JSON.stringify({diag,serialLines})'),before);
});
test('Mensajes dinámicos, errores y estados se traducen sin alterar parámetros',()=>{
 const s=setup();s.choose('en');
 s.run("status('Proyecto abierto: dibujo.lasear')");assert.equal(s.el('status').textContent,'Project opened: dibujo.lasear');
 s.run("serialMessage('Diagnóstico interrumpido: Tiempo de espera agotado; se canceló el diagnóstico.. Puerto cerrado.')");assert.match(s.el('serialStatus').textContent,/Diagnostics interrupted: Timeout; diagnostics cancelled\.. Port closed\./);
 s.run("status('Configuración virtual aprobada · revisión 42')");assert.equal(s.el('status').textContent,'Virtual configuration approved · revision 42');
 s.choose('es-AR');assert.equal(s.el('status').textContent,'Configuración virtual aprobada · revisión 42');
});
const languages=[
 {locale:'pt-BR',open:'Abrir',title:'Editor de desenhos',warning:'Desenho dentro da área útil.',technology:'Diodo azul',languageLabel:'Idioma',query:'Consultando estado…',state:'Em repouso (Idle)',revision:'Configuração virtual aprovada · revisão 42',err:'Tempo limite excedido; diagnóstico cancelado.',defaultText:'Seu texto',newProject:'Novo projeto'},
 {locale:'fr',open:'Ouvrir',title:'Éditeur de dessins',warning:'Le dessin est dans la zone utile.',technology:'Diode bleue',languageLabel:'Langue',query:'Interrogation de l’état…',state:'Au repos (Idle)',revision:'Configuration virtuelle approuvée · révision 42',err:'Délai d’attente dépassé ; diagnostic annulé.',defaultText:'Votre texte',newProject:'Nouveau projet'},
 {locale:'hi',open:'खोलें',title:'डिज़ाइन संपादक',warning:'डिज़ाइन उपयोगी क्षेत्र के भीतर है।',technology:'नीला डायोड',languageLabel:'भाषा',query:'स्थिति की क्वेरी जारी है…',state:'निष्क्रिय (Idle)',revision:'वर्चुअल कॉन्फ़िगरेशन स्वीकृत · संशोधन 42',err:'समय सीमा समाप्त; निदान रद्द।',defaultText:'आपका टेक्स्ट',newProject:'नया प्रोजेक्ट'}
];
test('Los cinco idiomas comparten todas las frases y plantillas, con sus parámetros intactos',()=>{
 const s=setup();
 assert.deepEqual(JSON.parse(s.run('JSON.stringify(SUPPORTED_LANGUAGES)')),['es-AR','en','pt-BR','fr','hi']);
 assert.equal(s.run('Object.keys(MESSAGES).length'),697);
 assert.equal(s.run('Object.values(MESSAGES).every(row=>row.length===4&&row.every(v=>typeof v==="string"&&v.trim().length>0))'),true);
 assert.equal(s.run('Object.values(TRANSLATIONS).every(d=>Object.keys(d).length===Object.keys(MESSAGES).length)'),true);
 assert.equal(s.run('Object.values(DYNAMIC).every(d=>Object.keys(d).length===Object.keys(DYNAMIC.en).length&&Object.keys(d).every(k=>typeof d[k]==="string"&&JSON.stringify((d[k].match(/\{\d+\}/g)||[]).sort())===JSON.stringify((DYNAMIC.en[k].match(/\{\d+\}/g)||[]).sort())))'),true);
});
for(const x of languages){
 test(x.locale+' · textos estáticos, catálogo, paneles dinámicos y accesibilidad',()=>{
  const s=setup();s.choose(x.locale);assert.equal(s.document.documentElement.lang,x.locale);assert.equal(s.el('languageSelect').value,x.locale);
  assert.ok(s.textNodes.some(n=>n.nodeValue.trim()===x.open));assert.ok(s.attrs.some(a=>a.original==='Idioma'&&a.value===x.languageLabel));
  assert.equal(s.el('stageTitle').textContent,x.title);assert.equal(s.el('pieceWarning').textContent,x.warning);assert.ok(flatten(s.el('catalogList')).includes(x.technology));
  for(const a of rawText.map(x=>x.trim()).filter(t=>!neutral.has(t)))assert.equal(s.run('Object.hasOwn(TRANSLATIONS[language],'+JSON.stringify(a)+')'),true,a);
  assert.equal(s.run('tr("Nuevo proyecto")'),x.newProject);
 });
 test(x.locale+' · preferencia, revisión virtual, diseño y restauración al castellano',()=>{
  const s=setup();s.run("virtual={connected:true,homed:true,alarm:false,obstacle:false,focus:true,protection:true};setMode('check');requestFrame();for(let time=0;time<=2500;time+=50)frameTick(time);approveJob()");
  const before=s.run('JSON.stringify({project,revision,framed,approved,virtual})');s.choose(x.locale);
  assert.equal(s.run('JSON.stringify({project,revision,framed,approved,virtual})'),before);assert.equal(s.run('approvedOK()'),true);
  assert.equal(setup(s.storage).document.documentElement.lang,x.locale);s.run("add('text')");assert.equal(s.run('current().text'),x.defaultText);
  const design=s.run('JSON.stringify(project)');s.choose('es-AR');assert.equal(s.run('JSON.stringify(project)'),design);assert.equal(s.document.documentElement.lang,'es-AR');assert.equal(s.el('stageTitle').textContent,'Editor de diseños');
 });
 test(x.locale+' · diagnóstico USB: sin escrituras ni cambio de datos o consentimiento',()=>{
  const s=setup();s.run("serialPort={close:()=>{throw Error('Cierre no autorizado')}};serialWriter={write:()=>{throw Error('Escritura no autorizada')}};$('knownGrbl').checked=true;$('physicalSafe').checked=true;diag.state='Idle';diag.version='1.1h';serialLog('→ ?');serialLog('← <Idle|MPos:0,0,0>');serialMessage('Consultando estado…')");
  const before=s.run('JSON.stringify({diag,serialLines})');s.choose(x.locale);assert.equal(s.run('JSON.stringify({diag,serialLines})'),before);
  assert.equal(s.run('serialConsent()'),true);assert.equal(s.run('serialPort!==null'),true);assert.equal(s.el('serialStatus').textContent,x.query);assert.ok(flatten(s.el('diagData')).includes(x.state));
  assert.match(s.el('serialLog').textContent,/<Idle\|MPos:0,0,0>/);s.run("serialMessage('Tiempo de espera agotado; se canceló el diagnóstico.')");assert.equal(s.el('serialStatus').textContent,x.err);
  s.run("status('Configuración virtual aprobada · revisión 42')");assert.equal(s.el('status').textContent,x.revision);s.choose('es-AR');assert.equal(s.el('status').textContent,'Configuración virtual aprobada · revisión 42');
 });
}
test('Los cinco idiomas conservan las fichas, sus valores y la máquina seleccionada',()=>{
 const s=setup(),states=new Set();
 s.run("Object.assign($('materialDialog'),{showModal(){this.open=true}});materialOpen();materialField('name').value='Madera';materialField('notes').value='Texto original';materialField('state').value='recorded';materialField('result').value='Muestra A';materialSave()");
 const raw=s.run('materialRaw'),before=s.run('snap()');
 for(const lang of ['es-AR','en','pt-BR','fr','hi']){
  s.choose(lang);states.add(s.el('matEvidence').textContent);
  assert.equal(s.run('materialRaw'),raw);assert.equal(s.run('snap()'),before);
  assert.equal(s.el('mat-notes').value,'Texto original');assert.equal(s.el('mat-name').value,'Madera');
  assert.equal(s.el('mat-machine').value,'virtual');assert.ok(flatten(s.el('matList')).includes('Madera'));
  assert.ok(s.run("serialPort===null&&$('jobPhysical').disabled"));
 }
 assert.equal(states.size,5);
});
test('SmartCheck y el recorrido se traducen sin aprobar ni cambiar el proyecto',()=>{
 const s=setup(),titles=new Set(),warnings=new Set();
 s.run("add('line',{operation:'cut'});setMode('check')");
 const saved=s.run('snap()'),rev=s.run('revision');
 for(const lang of ['es-AR','en','pt-BR','fr','hi']){
  s.choose(lang);
  titles.add(s.run("tr('Simulación avanzada')"));
  const msg=s.run("tr('Contornos de corte abiertos')");warnings.add(msg);
  assert.ok(flatten(s.el('smartList')).includes(msg));
  assert.equal(s.run('snap()'),saved);assert.equal(s.run('revision'),rev);
  assert.ok(s.run('!approvedOK()&&serialPort===null'));assert.equal(s.el('jobPhysical').disabled,true);
 }
 assert.equal(titles.size,5);assert.equal(warnings.size,5);
});
test('El trazado conserva sus nodos al cambiar entre los cinco idiomas',()=>{
 const s=setup(),names=new Set();
 s.run("commitVectors([{points:[[0,0],[8,0],[8,4]],closed:true}])");
 const before=s.run('snap()');
 for(const lang of ['es-AR','en','pt-BR','fr','hi']){
  s.choose(lang);names.add(s.run("tr('Editar nodos')"));
  assert.ok(flatten(s.el('layers')).includes(s.run("tr('Trazado')")));
  assert.equal(s.run('snap()'),before);assert.equal(s.el('jobPhysical').disabled,true);
 }
 assert.equal(names.size,5);
});
test('Las capas conservan nombres y límites al cambiar de idioma',()=>{
 const s=setup(),titles=new Set();
 s.run("newLayer();add('rect');changeLayer({...active(),name:'Madera',locked:true,power:95,operation:'mark'})");
 const before=s.run('snap()');
 for(const lang of ['es-AR','en','pt-BR','fr','hi']){
  s.choose(lang);titles.add(s.el('layerInfo').textContent);
  assert.match(flatten(s.el('layers')),/Madera/);assert.equal(s.run('snap()'),before);
  assert.equal(s.el('jobPhysical').disabled,true);
 }
 assert.equal(titles.size,5);
});
test('La mesa traduce las nueve referencias sin cambiar posición, bloqueo ni conexión',()=>{
 const s=setup();s.run("add('rect');updateProp('angle',30);place(0);$('objLock').onchange({target:{checked:true}})");
 const before=s.run('snap()'),rev=s.run('revision'),titles=new Set();
 for(const lang of ['es-AR','en','pt-BR','fr','hi']){
  s.choose(lang);
  assert.equal(s.run('snap()'),before);assert.equal(s.run('revision'),rev);
  assert.equal(s.run('serialPort'),null);assert.equal(s.el('jobPhysical').disabled,true);
  for(let i=0;i<9;i++){const b=s.el('anchor'+i);assert.ok(b.title);assert.ok(b.disabled)}
  titles.add(s.el('anchor0').title);
 }
 assert.equal(titles.size,5);
});
test('El inicio muestra solo los tres accesos y mantiene Abrir en los editores',()=>{
 const cards=markup.split('<div class="choices">')[1].split('<div class="recentTop">')[0];
 assert.equal((cards.match(/<button/g)||[]).length,3);
 assert.doesNotMatch(cards,/Ejemplo|Abrir/);
 for(const id of ['startlaser','startrouter','startdraw','openProject','skOpen'])assert.ok(markup.includes('id="'+id+'"'))
});
test('Las barras de los editores funcionan en cinco idiomas sin conexión física',()=>{
 const s=setup(),names=new Set();
 for(const lang of ['es-AR','en','pt-BR','fr','hi']){
  s.choose(lang);
  for(const [button,tool] of [['startrouter','router'],['startdraw','draw']]){
   s.el(button).onclick();s.run('sk.paths=[[[10,10],[20,20]]];paintSketch()');names.add(s.el('skTool').textContent+lang);
   const review=s.el('skReview');
   review.showModal=()=>review.open=true;review.close=()=>review.open=false;
   const before=s.run('JSON.stringify(sk)');
   for(const [action,label] of [['skMachine','Máquina · Virtual'],['skSend','Vista de trayectorias']]){
    assert.ok(!s.el(action).disabled);s.el(action).onclick();assert.ok(review.open);
    assert.equal(s.el('skHeading').textContent,s.run('tr('+JSON.stringify(label)+')'));
    assert.match(s.el('skDetails').textContent,/300 × 200 mm/);
    s.el('skClose').onclick();assert.ok(!review.open)
   }
   assert.equal(s.run('JSON.stringify(sk)'),before);
   s.el('skNew').onclick();assert.equal(s.run('sk.paths.length'),0);assert.ok(s.el('skSend').disabled);
   assert.equal(s.run('workspace'),tool);assert.equal(s.run('serialPort'),null);
   assert.equal(s.el('jobPhysical').disabled,true);s.run('goHome()')
  }
 }
 assert.equal(names.size,10)
});
test('Vista previa y avisos de distribución disponibles en cinco idiomas',()=>{
 const s=setup(),stats=new Set(),errors=new Set();
 s.run("$('startlaser').onclick();add('rect');$('nestCount').value=500;$('nestGap').value=5;$('nestMargin').value=10");
 const before=s.run('snap()');
 for(const lang of ['es-AR','en','pt-BR','fr','hi']){
  s.choose(lang);s.run('nestRefresh()');
  stats.add(s.el('nestStats').textContent);errors.add(s.el('nestError').textContent);
  assert.ok(s.el('nestApply').disabled);assert.equal(s.run('snap()'),before);
  assert.equal(s.el('jobPhysical').disabled,true)
 }
 assert.equal(stats.size,5);assert.equal(errors.size,5)
});
test('Los cinco idiomas muestran controles y errores de lotes sin alterar las guardas',()=>{
 const s=setup(),names=new Set(),errors=new Set();
 for(const lang of ['es-AR','en','pt-BR','fr','hi']){
  s.choose(lang);names.add(s.run("tr('Producción por lotes')"));
  errors.add(s.run('tr(batchMessages.csv)'));
  assert.ok(s.run('Object.values(batchMessages).every(m=>language==="es-AR"||Object.hasOwn(TRANSLATIONS[language],m))'));
  assert.equal(s.run('serialPort'),null);assert.ok(s.el('jobPhysical').disabled)
 }
 assert.equal(names.size,5);assert.equal(errors.size,5)
});
test('Mis máquinas recuerda el perfil de cada tarea tras reiniciar en los cinco idiomas',()=>{
 const s=setup(),labels=new Set();
 s.run("$('jobModal').showModal=()=>{};openJob()");
 assert.equal(s.el('jobCutter').value,'');
 assert.ok(s.el('jobCutter').children.every(o=>o.value!=='virtual'));
 s.run("$('jobPower').value=15;$('jobCutter').value='twotrees-tts10';$('jobCutter').onchange()");
 assert.equal(s.run("jobCutter().w"),300);assert.equal(s.el('jobPower').value,'');
 assert.equal(s.run("fleetDefault('laser').id"),'virtual');
 assert.equal(s.run("jobPrepared={name:'placa.nc'};jobFilename()"),'twotrees-tts10-placa.gcode');
 s.run("$('jobCutter').value='sculpfun-s10-10';$('jobCutter').onchange()");
 assert.equal(s.run("project.width"),390);assert.equal(s.run('jobPrepared'),null);
 s.run("openJob()");assert.equal(s.run('jobCutter()'),null);
 s.run("fleetSelect('draw');$('fleetBrand').value='Taller';$('fleetName').value='A4';$('fleetW').value=210;$('fleetH').value=297;$('fleetSave').onclick()");
 for(const lang of ['es-AR','en','pt-BR','fr','hi']){
  const t=setup(s.storage);t.choose(lang);
  labels.add(t.run("tr('Mis máquinas')"));
  assert.equal(t.el('fleetBadgedraw').textContent,'Taller A4 · 210 × 297 mm');
  assert.match(t.el('fleetBadgerouter').textContent,/300 × 200/);
  assert.match(t.el('fleetBadgelaser').textContent,/400 × 400/);
  assert.equal(t.run('serialPort'),null)
 }
 assert.equal(labels.size,5)
});
test('Las plantillas se recuperan en cinco idiomas sin autorizar hardware',()=>{
 const s=setup(),names=new Set();
 s.run("$('startlaser').onclick();$('jigDialog').showModal=()=>{};$('jigOpen').onclick();$('jigName').value='Base';$('jigSave').onclick()");
 for(const lang of ['es-AR','en','pt-BR','fr','hi']){
  s.choose(lang);names.add(s.run("tr('Plantillas de posicionamiento')"));
  assert.equal(s.run('jigLibrary()[0].slots.length'),12);assert.ok(s.el('jobPhysical').disabled);assert.equal(s.run('serialPort'),null)
 }
 assert.equal(names.size,5)
});
test('SmartCheck guarda solo cantidades y fecha por máquina',()=>{
 const s=setup();s.run("$('saveBaseline').onclick()");
 const data=JSON.parse(s.storage.get(s.run('reviewKey()')));
 assert.deepEqual(Object.keys(data),['date','counts']);assert.equal(Object.keys(data.counts).length,6);
 assert.ok(s.run('reviewBaseline(designReport())'));
 assert.equal(s.run("project.machineId='otra';reviewBaseline(designReport())"),null)
});
test('Compara cambios incluso cuando se resuelve el último aviso',()=>{
 const s=setup();s.run("project.objects[0].x=-100;$('saveBaseline').onclick();project.objects=[];renderSmart(true)");
 assert.match(s.text(s.el('smartList')),/Fuera del área útil · [1-9]\d* → 0/);
 assert.match(s.run('reviewText()'),/Fuera del área útil · [1-9]\d* → 0/)
});
test('Descarta referencias incompletas o dañadas y avisa si no hay espacio',()=>{
 const s=setup(),key=s.run('reviewKey()');
 for(const v of ['{','{}','{"date":1,"counts":{}}']){s.storage.set(key,v);assert.equal(s.run('reviewBaseline(designReport())'),null)}
 s.run("localStorage.setItem=()=>{throw Error()};$('saveBaseline').onclick()");
 assert.match(s.el('smartBaseline').textContent,/No se pudo/)
});
test('Informe en los cinco idiomas sin cambios en la revisión ni en USB',()=>{
 const s=setup(),titles=new Set(),before=s.run('JSON.stringify([snap(),revision,approved,framed])');
 s.run("$('saveBaseline').onclick()");
 for(const lang of ['es-AR','en','pt-BR','fr','hi']){
  s.choose(lang);const report=s.run('reviewText()');
  titles.add(report.split('\n')[1]);assert.ok(report.includes(s.run("tr('Verificaciones virtuales')")));
  assert.ok(report.includes(s.run("tr('Referencia → actual')")));
  assert.equal(s.run('serialPort'),null);assert.ok(s.el('jobPhysical').disabled)
 }
 assert.equal(titles.size,5);assert.equal(s.run('JSON.stringify([snap(),revision,approved,framed])'),before)
});
test('Ficha USB traducida sin abrir puertos ni modificar el proyecto',()=>{
 const s=setup(),warnings=new Set(),titles=new Set(),before=s.run('snap()');
 s.run("usbRecord=usbAssessment({...emptyDiagnosis(),at:'2026-12-28'},profileById('twotrees-tts10'))");
 for(const lang of ['es-AR','en','pt-BR','fr','hi']){
  s.choose(lang);titles.add(s.run('usbRecordLines(usbRecord)[0]'));warnings.add(s.run('usbRecordLines(usbRecord).at(-1)'));
  assert.ok(s.run("usbRecord.rows.every(x=>tr(x.status).length>0)"));assert.equal(s.run('serialPort'),null);assert.equal(s.run('direct'),null)
 }
 assert.equal(titles.size,5);assert.equal(warnings.size,5);assert.equal(s.run('snap()'),before)
});
console.log('TOTAL: '+n+' pruebas de idioma aprobadas; DOM y puerto simulados.');
