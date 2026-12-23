'use strict';
// Pruebas de lógica y flujo sin navegador; DOM y Canvas simulados.
const fs=require('fs'), vm=require('vm'), assert=require('node:assert/strict');
const src=fs.readFileSync(__dirname+'/../dist/index.html','utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
new Function(src);
const noop=()=>{};
const draw=new Proxy({measureText:t=>({width:t.length*12})},{get:(o,k)=>k in o?o[k]:noop,set:(o,k,v)=>(o[k]=v,true)});
const elements=new Map();
function el(k=''){if(elements.has(k))return elements.get(k);const node={style:{},dataset:{},classList:{toggle:noop},clientWidth:640,clientHeight:640,width:640,height:640,getContext:()=>draw,addEventListener:noop,replaceChildren:noop,append:noop,querySelector:()=>({}),click:noop,remove:noop};if(k)elements.set(k,node);return node}
let raf=0;
const storage=new Map();
const sandbox={document:{getElementById:el,createElement:()=>el(),querySelectorAll:()=>[],addEventListener:noop,body:el('body')},window:{devicePixelRatio:1,isSecureContext:true,addEventListener:noop},navigator:{},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},TextEncoder,TextDecoder,setTimeout,clearTimeout,ResizeObserver:class{observe(){}},console,Image:class{},Date,Map,Math,JSON,Number,Object,String,requestAnimationFrame:()=>++raf,cancelAnimationFrame:noop};
vm.createContext(sandbox);vm.runInContext(src,sandbox);
const run=s=>vm.runInContext(s,sandbox);
let n=0;
function test(name,fn){fn();n++;console.log('OK · '+name)}
function mesa(name,fn){
 test('Mesa · '+name,()=>{
  const nodes=new Map();
  const document={...sandbox.document,getElementById:id=>{if(!nodes.has(id))nodes.set(id,el());return nodes.get(id)}};
  const store=new Map();
  const ctx=vm.createContext({...sandbox,document,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)}});
  vm.runInContext(src,ctx);
  const go=code=>vm.runInContext(code,ctx);
  go("project.objects=[];add('rect',{x:100,y:150,w:40,h:20});undoStack=[]");
  fn(go);
  assert.equal(go('serialPort'),null);
 });
}
function grouped(go){
 go("add('ellipse',{x:160,y:160,w:15,h:15});project.objects.forEach(o=>marked.add(o.id))");
 assert.ok(go('groupPicked()'));
}
mesa('el grupo conserva las distancias y se alinea como unidad',go=>{
 grouped(go);
 go("updateProp('x',125);updateProp('w',100)");
 assert.equal(go("project.objects.map(o=>o.x).join()"),'125,185');
 assert.equal(go('current().w'),40);
 assert.ok(go('place(0)'));
 assert.equal(go("project.objects.map(o=>o.x).join()"),'50,110');
});
mesa('duplicar, separar, eliminar y deshacer grupos',go=>{
 grouped(go);assert.ok(go('duplicateSet()'));
 assert.equal(go('new Set(project.objects.map(o=>o.group)).size'),2);
 assert.ok(go('ungroup()'));go('undo();remove()');
 assert.equal(go('project.objects.length'),2);
 go('undo()');assert.equal(go('project.objects.length'),4);
 go('redo()');assert.equal(go('project.objects.length'),2);
});
mesa('el guardado del navegador recupera grupos, exclusiones y parámetros',go=>{
 grouped(go);
 go("changeLayer({...active(),enabled:false,power:125});$('saveLocal').onclick();remove();$('loadLocal').onclick()");
 assert.equal(go('project.objects.length'),2);
 assert.ok(go('project.objects[0].group&&members(project.objects[0]).length===2'));
 assert.equal(go('planned().length'),0);assert.equal(go('active().power'),125);
});
mesa('guardar y leer v5 conserva grupos y operaciones',go=>{
 go("newLayer();changeLayer({...active(),operation:'mark',passes:3,feed:450,power:70});chooseLayer('base')");
 grouped(go);assert.ok(go('assignLayer(listOf()[1].id)'));
 go('const saved=JSON.parse(JSON.stringify(portableProject()));const reopened=validate(saved)');
 assert.equal(go('saved.version'),5);
 assert.ok(go('reopened.objects.every(o=>o.group&&o.group===saved.objects[0].group&&o.layer===saved.layers[1].id)'));
 assert.equal(go('planned(reopened)[0].settings.feed'),450);
 assert.ok(go("virtualPlan(reopened).segments.some(s=>s.kind.includes('3/3'))"));
 assert.throws(()=>go("saved.objects[0].layer='base';validate(saved)"));
});
mesa('bloqueo de capa y exclusión de referencias',go=>{
 go("changeLayer({...active(),locked:true,operation:'reference'});remove();updateProp('x',5)");
 assert.equal(go('current().x'),100);assert.equal(go('duplicateSet()'),false);
 assert.equal(go('designObjects().length'),1);assert.equal(go('planned().length'),0);
 go('changeLayer({...active(),visible:false})');
 assert.equal(go('designObjects().length'),0);assert.equal(go('current()==null'),true);
});
mesa('cambiar una capa invalida aprobaciones y preparaciones',go=>{
 go("framed=revision;approved=revision;jobPrepared={key:jobKey()};changeLayer({...active(),power:42})");
 assert.ok(go('!jobCurrent()&&!approvedOK()&&framed!==revision'));
});
mesa('texto incompatible no cambia de capa ni modifica el historial',go=>{
 go("newLayer();changeLayer({...active(),operation:'cut'});chooseLayer('base');add('text');const before=snap(),rev=revision");
 assert.equal(go('assignLayer(listOf()[1].id)'),false);
 assert.ok(go('before===snap()&&rev===revision'));
});
mesa('nueve posiciones con margen y sin escala',go=>{
 for(let i=0;i<9;i++){
  assert.ok(go('place('+i+')'));
  assert.equal(go('current().x'),50+130*(i%3));assert.equal(go('current().y'),100+90*Math.floor(i/3));
  assert.ok(go('allFit()&&current().w===40&&current().h===20'));
 }
});
mesa('alineación conjunta, deshacer y rehacer sin deformar',go=>{
 go("add('rect',{x:175,y:190,w:40,h:20});selected=null");
 const before=go('snap()');go('place(8)');
 assert.equal(go('bounds().x+bounds().w'),350);assert.equal(go('project.objects[1].x-project.objects[0].x'),75);
 const after=go('snap()');go('undo()');assert.equal(go('snap()'),before);go('redo()');assert.equal(go('snap()'),after);
});
mesa('el bloqueo impide mover, redimensionar, girar o centrar el conjunto',go=>{
 go("$('objLock').onchange({target:{checked:true}})");const before=go('snap()');
 go("updateProp('angle',90);updateProp('x',25);updateProp('w',1);place(8);selected=null;place(0);centerDesign()");
 assert.equal(go('snap()'),before);
});
mesa('guías de pieza, cuadrícula, otros objetos y omisión con Alt',go=>{
 go('desk.step=0');assert.equal(go("snapAxis(52,40,'x')"),50);
 assert.equal(go("snapAxis(52,40,'x',true)"),52);
 go("desk.step=10");assert.equal(go("snapAxis(121,40,'x')"),120);
 go("add('rect',{x:137,y:180,w:20,h:20});selected=project.objects[0].id");
 assert.equal(go("snapAxis(138,40,'x')"),137);
 go('desk.snap=false');assert.equal(go("snapAxis(138,40,'x')"),138);
});
mesa('giro, límites, distancias y exportación SVG coherentes',go=>{
 go("updateProp('angle',90);place(0)");
 assert.equal(go('bounds().w'),20);assert.equal(go('bounds().h'),40);
 assert.equal(go('edgeGaps(bounds(),project.piece).join()'),'10,10,290,170');
 assert.equal(go('objectPoints(current())[0].x'),70);assert.ok(go('makeSVG()').includes('rotate(90)'));
 assert.ok(go("updateProp('x',123.125)"));assert.equal(go('current().x'),123.125);
});
mesa('no se alinea una figura si no cabe y el giro invalida SmartCheck',go=>{
 go("approved=framed=revision;virtual.focus=virtual.protection=true;updateProp('angle',45)");
 assert.ok(go('approved===null&&framed===null&&!virtual.focus&&!virtual.protection'));
 go('project.piece.w=50');const before=go('snap()');assert.equal(go('place(4)'),false);assert.equal(go('snap()'),before);
});
mesa('v3 sin extensiones, v4 con giro y bloqueo, y rechazo de datos inválidos',go=>{
 assert.equal(go('portableProject().version'),3);
 go("updateProp('angle',-37.5);current().locked=true");
 assert.equal(go('portableProject().version'),4);
 assert.ok(go('validate(portableProject()).objects[0].locked'));assert.equal(go('validate(portableProject()).objects[0].angle'),-37.5);
 assert.throws(()=>go("validate({...portableProject(),objects:[{type:'rect',angle:'abc'}]})"));
});
mesa('distancia entre cajas y controles de vista sin cambiar el proyecto',go=>{
 go("add('rect',{x:143,y:174,w:5,h:5})");assert.equal(go('nearestGap(geom(current()))'),'5 mm');
 const before=go('snap()'),rev=go('revision');
 go("$('deskRulers').onchange({target:{checked:false}});$('deskGrid').onchange({target:{value:'5'}})");
 assert.equal(go('snap()'),before);assert.equal(go('revision'),rev);
});
test('Carga inicial v3 y pieza original',()=>{assert.equal(run('project.version'),3);assert.equal(run('project.objects.length'),5);assert.equal(run('allFit()'),true)});
test('Editor: alta, duplicación, eliminación, undo/redo',()=>{run("add('text',{text:'Prueba & AR'})");assert.equal(run('project.objects.length'),6);assert.equal(run('current().text'),'Prueba & AR');assert.ok(run('makeSVG()').includes('Prueba &amp; AR'));run("updateProp('x',999)");assert.ok(run('current().x+current().w<=400'));run('remove()');assert.equal(run('project.objects.length'),5);run('undo()');assert.equal(run('project.objects.length'),6);run('redo()');assert.equal(run('project.objects.length'),5)});
test('Migración v1; validación de archivos inválidos',()=>{assert.equal(run('validate({version:1,objects:[],material:"__proto__"}).version'),3);assert.equal(run('validate({version:2,objects:[],piece:{x:500,w:1000}}).piece.x'),399);assert.throws(()=>run('validate({version:4,objects:[]})'));assert.throws(()=>run('validate({version:1,objects:[{type:"image",src:"https://example.com/x"}]})'));assert.equal(run('validate({version:1,objects:[{type:"text",x:399,w:900,operation:"cut"}]}).objects[0].operation'),'engrave')});
test('Detecta diseño fuera de la pieza y centra sin escalar',()=>{run('project.piece={x:10,y:10,w:320,h:220,margin:10}');assert.equal(run('allFit()'),false);let w=run('bounds().w');assert.equal(run('centerDesign()'),true);assert.equal(run('allFit()'),true);assert.equal(run('bounds().w'),w);assert.equal(run('bounds().x'),30)});
test('No centra una pieza demasiado pequeña ni margen imposible',()=>{run('project.piece={x:10,y:10,w:100,h:100,margin:10}');assert.equal(run('centerDesign()'),false);assert.equal(run('allFit()'),false);run('project.piece.margin=60');assert.equal(run('pieceValid()'),false);run('project.piece=defaultPiece();demo()')});
test('Bloquea inicio sin confirmaciones',()=>{assert.equal(run('baseOK()'),false);assert.equal(run('requestFrame()'),false);assert.equal(run('approveJob()'),false);assert.equal(run('startRun()'),false)});
test('Alarmas, desconexión, origen, obstáculos bloquean',()=>{for(const [k,val] of [['connected',false],['homed',false],['alarm',true],['obstacle',true]]){run('virtual={connected:true,homed:true,alarm:false,obstacle:false,focus:true,protection:true}');run('virtual.'+k+'='+val);assert.equal(run('baseOK()'),false);assert.equal(run('requestFrame()'),false)}});
function approvals(){run("virtual={connected:true,homed:true,alarm:false,obstacle:false,focus:true,protection:true}; setMode('check')");assert.equal(run('baseOK()'),true);assert.equal(run('requestFrame()'),true);run('for(let t=0;t<=2500;t+=50)frameTick(t)');assert.equal(run('frameOK()'),true);assert.equal(run('approveJob()'),true);assert.equal(run('approvedOK()'),true)}
test('Encuadre y autorización válidos sólo tras finalizar',()=>{run("virtual={connected:true,homed:true,alarm:false,obstacle:false,focus:true,protection:true}; setMode('check')");assert.equal(run('requestFrame()'),true);assert.equal(run('approveJob()'),false);run('for(let t=0;t<=2500;t+=50)frameTick(t)');assert.equal(run('frameOK()'),true);assert.equal(run('approveJob()'),true)});
test('Cambios de proyecto invalidan encuadre, aprobación y confirmación',()=>{run('checkpoint();project.power=55;sync()');assert.equal(run('approvedOK()'),false);assert.equal(run('frameOK()'),false);assert.equal(run('virtual.focus'),false);assert.equal(run('startRun()'),false);run('undo()');assert.equal(run('approvedOK()'),false)});
test('Plan virtual ordena grabado antes del corte y representa pasadas',()=>{run('project.passes=2');let kinds=run("virtualPlan(project).segments.filter(s=>!s.travel).map(s=>s.kind)");let firstCut=kinds.findIndex(k=>k.startsWith('Corte'));assert.ok(firstCut>0);assert.ok(kinds.slice(firstCut).every(k=>k.startsWith('Corte')));assert.ok(kinds.some(k=>k.includes('2/2')))});
test('Inicio virtual, pausa, reanudación y cancelación',()=>{approvals();assert.equal(run('startRun()'),true);run('runTick(0);runTick(100)');assert.ok(run('running.distance')>0);assert.equal(run('pauseOrContinue()'),true);assert.equal(run('running.state'),'paused');assert.equal(run('pauseOrContinue()'),true);assert.equal(run('cancelRun()'),true);assert.equal(run('running.state'),'cancelled');assert.equal(run('approvedOK()'),false)});
test('Pérdida de condición invalida una sesión en curso',()=>{approvals();assert.equal(run('startRun()'),true);run("setVirtual('alarm',true)");assert.equal(run('running.state'),'cancelled');assert.equal(run('approvedOK()'),false)});
test('Fin de una ejecución exige validar nuevamente',()=>{approvals();assert.equal(run('startRun()'),true);run('for(let t=0;t<=15000;t+=50)runTick(t)');assert.equal(run('running.state'),'finished');assert.equal(run('approvedOK()'),false);assert.equal(run('startRun()'),false)});

test('Catálogo: seis fabricantes, ocho perfiles documentados y fuentes',()=>{assert.equal(run("new Set(documentedProfiles.filter(p=>p.source).map(p=>p.brand)).size"),6);assert.equal(run('documentedProfiles.filter(p=>p.source).length'),8);assert.equal(run("profileById('sculpfun-s9-55').w"),410);assert.equal(run("profileById('twotrees-tts10').h"),300)});
test('Seleccionar máquina adapta lienzo, preserva diseño e invalida aprobación',()=>{approvals();let b=run('bounds().w');assert.equal(run("selectProfile('twotrees-tts10')"),true);assert.equal(run('project.width'),300);assert.equal(run('project.height'),300);assert.equal(run('bounds().w'),b);assert.equal(run('approvedOK()'),false);assert.ok(run('makeSVG()').includes('width="300mm"'));assert.equal(run('allFit()'),false);assert.equal(run("readStore(STORE.preference,null)"),'twotrees-tts10');assert.equal(run("selectProfile('sculpfun-s9-55')"),true);assert.equal(run('project.width'),410);assert.equal(run('project.height'),415)});
test('Proyecto v3 con perfil inexistente bloqueado, y v2 migra a virtual',()=>{assert.throws(()=>run('validate({version:3,machineId:"no-existe",objects:[]})'));assert.equal(run('validate({version:2,objects:[]}).machineId'),'virtual');assert.equal(run('validate({version:3,machineId:"sculpfun-s10-10",objects:[],width:9999}).width'),390)});
test('Parser GRBL muestra datos reales, no inventa potencia óptica',()=>{run("diag=emptyDiagnosis();parseSerialLine('Grbl 1.1h ready');parseSerialLine('[VER:1.1h.20190825:]');parseSerialLine('$130=410.000');parseSerialLine('$131=415.000');parseSerialLine('$32=1');parseSerialLine('<Idle|MPos:1.000,2.000,0.000|WCO:0.000,0.000,0.000>');parseSerialLine('[GC:G0 G54 G17 G21 G90 G94 M5 M9 T0 F0 S0]')");assert.equal(run('isGrbl11()'),true);assert.equal(run('diag.settings[130]'),410);assert.equal(run('diag.state'),'Idle');assert.equal(run('diag.mpos[1]'),2);assert.ok(run('diag.modal').includes('M5'));assert.equal(run('diag.opticalPower'),undefined)});
test('Almacenamiento local guarda configuración sin autorización ni datos USB',()=>{assert.equal(run('writeStore(STORE.project,project)'),true);assert.equal(run('readStore(STORE.project,{}).machineId'),'sculpfun-s9-55');assert.equal(run('readStore(STORE.project,{}).approved'),undefined);assert.equal(run('readStore(STORE.project,{}).diag'),undefined)});
(async()=>{
 await assert.rejects(run("serialQuery('G0 X10','ok')"),/no autorizada/);await assert.rejects(run("serialQuery('$$','ok')"),/no autorizada/);n++;console.log('OK · Lista cerrada: rechaza comandos de movimiento y consultas sin autorización');
 run("serialPort={close:async()=>{}}; $('knownGrbl').checked=true; $('physicalSafe').checked=true; diag=emptyDiagnosis(); serialWriter={releaseLock:()=>{},abort:async()=>{},write:async(value)=>{let cmd=new TextDecoder().decode(value);if(cmd==='?')onSerialLine('<Idle|MPos:0.000,0.000,0.000>');else if(cmd.trim()==='$I'){onSerialLine('[VER:1.1h.20190825:]');onSerialLine('ok')}else if(cmd.trim()==='$$'){onSerialLine('$130=410.000');onSerialLine('$131=415.000');onSerialLine('ok')}else if(cmd.trim()==='$G'){onSerialLine('[GC:G0 G54 G17 G21 G90 G94 M5 M9 T0 F0 S0]');onSerialLine('ok')}else throw Error('Comando inesperado')}}");
 await run('readSerial()');assert.equal(run('diag.complete'),true);assert.equal(run('diag.settings[130]'),410);n++;console.log('OK · Diagnóstico GRBL simulado: cinco consultas y respuestas correctamente interpretadas');
 run("serialWriter={releaseLock:()=>{},abort:async()=>{},write:async(value)=>{let cmd=new TextDecoder().decode(value);if(cmd==='?')onSerialLine('<Run|MPos:0,0,0>');else throw Error('No debería enviar otras consultas')}}");
 await run('readSerial()');assert.equal(run('diag.complete'),false);assert.equal(run('serialPort'),null);n++;console.log('OK · Si la máquina no está Idle, detiene la secuencia y cierra el puerto');
 console.log('TOTAL: '+n+' pruebas de lógica aprobadas; sin prueba de hardware.');
})().catch(e=>{console.error(e);process.exitCode=1});

