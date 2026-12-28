'use strict';
// Pruebas de lógica y flujo sin navegador; DOM y Canvas simulados.
const fs=require('fs'), vm=require('vm'), assert=require('node:assert/strict');
const src=fs.readFileSync(__dirname+'/../dist/index.html','utf8').match(/<script>([\s\S]*?)<\/script>/)[1]+'\n'+sketchExample.toString();
// Datos de prueba para los archivos creados antes del Sprint 8.
function sketchExample(tool){
 const oval=(x,y,r)=>skShape('Oval',[x-r,y-r],[x+r,y+r]);
 const router=tool==='router';
 const paths=router?[
  ...[[62,45],[238,45],[238,155],[62,155]].map(([x,y])=>oval(x,y,6)),
  skShape('Rect',[85,60],[215,140]),skShape('Rect',[40,25],[260,175])
 ]:[
  oval(205,63,22),
  [[30,133],[100,49],[159,118],[183,94],[230,133]],
  [[65,91],[85,87],[98,99],[112,81],[140,96]],
  [[24,133],[276,133]],[[61,148],[230,148]],[[105,163],[190,163]],
  ...[55,78].map(x=>[[x-8,42],[x,47],[x+8,42]])
 ];
 resumeJob({tool,title:tr(router?'Ejemplo CNC':'Ejemplo de dibujo'),
  data:{format:'trazar-paths-1',tool,bit:3,depth:3,step:1,width:1.2,ink:'#166b80',paths}})
}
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
const dialogSetup="Object.assign($('routeDialog'),{showModal(){this.open=true},close(){this.open=false}})";
mesa('simulación usa avance por capa, pasadas y rápidos separados',go=>{
 go("project.speed=600;changeLayer({...active(),operation:'mark',feed:1200,passes:2});const plan=routePlan(project)");
 assert.ok(Math.abs(go('plan.air')-Math.hypot(100,150))<1e-7);
 assert.ok(Math.abs(go('plan.seconds-plan.air/10')-12)<1e-7);
 assert.equal(go('plan.blocks.filter(b=>b.op==="mark").length'),8);
 assert.equal(go('plan.blocks.at(-1).source.pass'),2);
 assert.equal(go('plan.repeated.length'),0);
});
mesa('línea temporal, interpolación y límites',go=>{
 go('const plan=routePlan(project);const first=plan.blocks[0]');
 assert.equal(go('routePosition(plan,-1).mm'),0);
 assert.equal(go('routePosition(plan,first.end/2).point.x'),50);
 assert.equal(go('routePosition(plan,first.end/2).point.y'),75);
 assert.equal(go('routePosition(plan,Infinity).index'),4);
 assert.equal(go('routePosition(routePlan({...project,objects:[]}),0)'),null);
});
mesa('reproducir, cambiar velocidad, pausar y recorrer un bloque',go=>{
 go(dialogSetup);go("setMode('sim');const before=snap(),rev=revision;$('routeRate').value='5';$('animateHead').onclick();reviewTick(0);reviewTick(100)");
 assert.equal(go('routeReview.pos.t'),.5);
 assert.ok(go("routeReview.playing&&!$('routeFuture').checked&&$('routeTime').textContent.includes('Recorrido del cabezal')"));
 go("$('routeFuture').checked=true;$('routeFuture').onchange()");
 assert.equal(go('routeReview.pos.t'),.5);
 go("$('routeSeek').oninput({target:{value:9900}})");
 assert.ok(go('routeReview.drawn>0&&!routeReview.playing'));
 go("$('routeSeek').oninput({target:{value:0}})");
 assert.ok(go('routeReview.drawn===0&&routeReview.pos.mm===0'));
 go('showRoute(.5)');
 go("stepReview(1)");assert.ok(go('!routeReview.playing&&routeReview.pos.t===routeReview.plan.blocks[0].end'));
 go('stepReview(1)');assert.equal(go('routeReview.pos.index'),1);
 go('stepReview(-1);stepReview(-1)');assert.equal(go('routeReview.pos.t'),0);
 go('closeReview()');assert.ok(go('before===snap()&&revision===rev&&!approvedOK()&&!routeReview'));
});
mesa('la revisión termina y se invalida al cambiar el diseño',go=>{
 go(dialogSetup);go("openReview();$('routeSeek').oninput({target:{value:9999}});$('routePlay').onclick();reviewTick(0);reviewTick(200)");
 assert.ok(go('routeReview.pos.t===routeReview.plan.seconds&&!routeReview.playing'));
 go("updateProp('x',110)");assert.ok(go("!routeReview&&!$('routeDialog').open"));
});
mesa('G-Code externo excluye el origen desconocido e invierte Y sin asociar objetos',go=>{
 go(dialogSetup);
 go("const code=['M5 S0','G21 G90 G17 G94','M4 S0','G0 X100 Y250 S0','G1 X120 Y250 F600 S80','G0 X120 Y240 S0','M5 S0'].join(String.fromCharCode(10));jobInput={code,name:'prueba.nc'};const result=TRAZAR_JOB.inspect(code,{...project,sMax:1000,maxFeed:2000})");
 assert.equal(go('openReview(true)'),false);
 go("jobPrepared={key:jobKey(),result,name:'prueba.nc'};openReview(true);const plan=routeReview.plan");
 assert.equal(go('plan.total'),30);assert.equal(go('plan.air'),10);
 assert.equal(go('plan.blocks[4].a.y'),150);assert.equal(go('plan.blocks[4].op'),'work');
 assert.ok(go("plan.blocks.every(b=>!b.source)&&$('routeDesign').disabled"));
 assert.equal(go('plan.blocks.length'),7);assert.equal(go('plan.blocks[4].end'),2);
 go('stepReview(1)');assert.equal(go('routeReview.pos.index'),1);assert.equal(go('routeReview.pos.t'),0);
 go("revision++;$('routePlay').onclick();reviewTick(0)");assert.ok(go('!routeReview'));
});
mesa('SmartCheck encuentra segmentos recorridos en sentido contrario sin contar pasadas',go=>{
 go("project.passes=3;commitVectors([{points:[[0,0],[40,0]],closed:false},{points:[[40,0],[0,0]],closed:false}]);const issue=designReport().get('Segmentos repetidos')");
 assert.equal(go('issue.count'),1);assert.equal(go('issue.ids.size'),2);
 assert.equal(go('routePlan(project).repeated.length'),1);
});
mesa('SmartCheck omite referencias, capas ocultas y excluidas',go=>{
 for(const flags of ["operation:'reference'",'enabled:false','visible:false']){
  go("changeLayer({...active(),"+flags+"})");
  assert.ok(go('[...designReport().values()].every(row=>!row.count)&&routePlan(project).blocks.length===0'));
  go('undo()')
 }
});
mesa('SmartCheck identifica contornos abiertos y superposición de cajas',go=>{
 go("add('line',{x:110,y:150,w:60,h:10,operation:'cut'});const report=designReport()");
 assert.equal(go("report.get('Contornos de corte abiertos').count"),1);
 assert.equal(go("report.get('Posible superposición de cajas').count"),1);
 go("updateProp('operation','engrave')");assert.equal(go("designReport().get('Contornos de corte abiertos').count"),0);
});
mesa('SmartCheck distingue raster vacío, no disponible y con contenido',go=>{
 go("add('image',{w:10,h:10});const scan=fn=>designReport(planned(),fn,.5)");
 assert.equal(go("scan(()=>new Uint8Array(400)).get('Sin píxeles grabables').count"),1);
 assert.equal(go("scan(()=>{throw Error()}).get('Raster sin verificar').count"),1);
 assert.equal(go("scan(()=>new Uint8Array(400).fill(1)).get('Sin píxeles grabables').count"),0);
});
mesa('localizar una advertencia selecciona el objeto sin alterar la revisión',go=>{
 go("newLayer();add('rect',{x:0,y:0});const idFuera=selected;setMode('check');const rev=revision");
 assert.ok(go("designReport().get('Fuera del área útil').ids.has(idFuera)&&!baseOK()"));
 assert.ok(go("locateIssue(idFuera)&&mode==='design'&&selected===idFuera&&active().id===current().layer"));
 assert.ok(go("revision===rev&&!approvedOK()&&$('jobPhysical').disabled"));
});
function biblioteca(name,fn){
 mesa('Materiales · '+name,go=>{
  go("Object.assign($('materialDialog'),{showModal(){this.open=true},close(){this.open=false}});const confirm=()=>true;materialOpen();const record={...materialRead(),name:'Álamo',maker:'Taller',module:'M1',thickness:3,look:'mdf'}");
  fn(go);
  assert.ok(go("$('jobPhysical').disabled&&!approvedOK()"));
 });
}
biblioteca('las plantillas carecen de parámetros sugeridos',go=>{
 for(const look of ['wood','mdf','slate','metal']){
  go('materialSelect(null,"'+look+'")');
  assert.ok(go("['power','feed','passes','thickness'].every(k=>materialRead()[k]===null)&&materialRead().state==='unknown'"));
 }
});
biblioteca('alta, edición, duplicación, borrado y recuperación local',go=>{
 go("materialField('name').value='Madera A';materialSave();materialField('notes').value='prueba';materialSave();$('matCopy').onclick();materialField('name').value='Madera B';materialSave();materialLoad()");
 assert.equal(go("materialRows.map(r=>r.name).join()"),'Madera A,Madera B');
 go('materialDelete();materialLoad()');assert.equal(go('materialRows.length'),1);
 assert.equal(go('materialRows[0].notes'),'prueba');
});
biblioteca('cada estado exige los datos correspondientes',go=>{
 for(const [state,field,value] of [['document','source','Manual'],['declared','power',0],['recorded','result','Prueba incompleta']]){
  assert.throws(()=>go("materialRecord({...record,state:'"+state+"'})"));
  assert.equal(go("materialRecord({...record,state:'"+state+"',"+field+":"+JSON.stringify(value)+"}).state"),state);
 }
});
biblioteca('valida rangos, formatos y contenido externo',go=>{
 for(const bad of ["name:'  '","op:'move'","state:'verified'","machine:'???'","photo:'https://example.org/a.jpg'","photo:'data:image/svg+xml;base64,abcd'","power:Infinity","feed:'123'","passes:1.5","thickness:0","look:'__proto__'","notes:'a'.repeat(1201)"])
  assert.throws(()=>go("materialRecord({...record,"+bad+"})"));
});
biblioteca('búsqueda con acentos y filtros combinados',go=>{
 assert.ok(go("materialMatch(record,'alAMo','virtual','engrave','unknown')"));
 assert.ok(go("materialMatch(record,'m1','','','')"));
 assert.ok(go("!materialMatch(record,'','otra','','')&&!materialMatch(record,'','','cut','')&&!materialMatch(record,'','','','document')"));
});
biblioteca('la copia JSON conserva los resultados y se fusiona sin reemplazar',go=>{
 go("materialPersist([record]);const raw=materialPackage([record,{...record,result:'Otro resultado',state:'recorded'}]);materialMerge(raw);materialMerge(raw);materialLoad()");
 assert.equal(go('materialRows.length'),2);
 assert.equal(go('materialRows[0].result'),'');assert.equal(go('materialRows[1].result'),'Otro resultado');
});
biblioteca('un registro inválido cancela toda la importación',go=>{
 go("materialPersist([record]);const before=materialRaw");
 assert.throws(()=>go("materialMerge(JSON.stringify({format:'trazar-materials',version:1,records:[{...record,name:'B'},{...record,passes:0}]}))"));
 assert.ok(go('before===materialRaw&&materialRows.length===1'));
 assert.throws(()=>go('materialPackage(Array(201).fill(record))'));
});
biblioteca('fallos de almacenamiento y escrituras simultáneas conservan el original',go=>{
 go("materialPersist([record]);const before=materialRaw;localStorage.setItem(materialStore,materialPackage([]))");
 assert.throws(()=>go('materialPersist([])'),/otra ventana/);
 go("localStorage.setItem(materialStore,before);localStorage.setItem=()=>{throw Error('quota')}");
 assert.throws(()=>go('materialPersist([])'),/espacio local/);
 assert.ok(go('before===materialRaw&&materialRows.length===1'));
});
biblioteca('datos locales dañados no se sobrescriben silenciosamente',go=>{
 go("localStorage.setItem(materialStore,'{');materialLoad()");
 assert.throws(()=>go('materialPersist([record])'));
 assert.ok(go("materialDamaged&&localStorage.getItem(materialStore)==='{'"));
});
biblioteca('registrar un resultado no modifica la revisión ni la preparación',go=>{
 go("const old=snap(),rev=revision;jobPrepared={key:jobKey()};materialPersist([{...record,result:'Declaración local',state:'recorded'}])");
 assert.ok(go('old===snap()&&rev===revision&&jobCurrent()'));
});
biblioteca('solo se aplica el aspecto, sin trasladar parámetros ni cambiar de máquina',go=>{
 go("const cfg={...project,maxFeed:2000,sMax:1000,feed:550,power:110,passes:1,resolution:.5};const code=TRAZAR_JOB.compile(project,cfg).code,old=snap();jobPrepared={key:jobKey()};materialApply({...record,feed:900,power:200,passes:4,machine:'otra'})");
 assert.ok(go("project.material==='mdf'&&project.machineId==='virtual'&&!jobCurrent()&&mode==='sim'"));
 assert.equal(go('TRAZAR_JOB.compile(project,cfg).code'),go('code'));
 assert.ok(go("!('power' in project.materialInfo)&&!('notes' in project.materialInfo)&&!('photo' in project.materialInfo)"));
 go('undo()');assert.equal(go('snap()'),go('old'));
});
biblioteca('el proyecto conserva su descripción aunque se borre la ficha',go=>{
 go('materialPersist([record]);materialApply(record);const saved=portableProject();materialPersist([])');
 assert.equal(go('validate(saved).materialInfo.name'),'Álamo');assert.equal(go('saved.version'),3);
 assert.throws(()=>go("validate({...saved,materialInfo:{...saved.materialInfo,look:'wood'}})"));
});
const vectors=vm.runInContext('VECTORES',sandbox);
const element=(localName,attrs={},children=[])=>({localName,getAttribute:k=>attrs[k]??null,children});
const svg=(children,attrs={})=>vectors.svg(element('svg',{viewBox:'0 0 100 100',width:'100mm',height:'100mm',...attrs},children));
const dxf=(entities,unit=4)=>['0','SECTION','2','HEADER','9','$INSUNITS','70',unit,'0','ENDSEC','0','SECTION','2','ENTITIES',...entities,'0','ENDSEC','0','EOF'].join('\n');
const line=[0,'LINE',10,0,20,0,11,1,21,2];
test('SVG en mm con transformaciones anidadas y comandos relativos',()=>{
 const [p]=svg([element('g',{transform:'translate(2 3)'},[element('path',{transform:'scale(2)',d:'m1 2h4v5l-4 0z'})])]);
 assert.equal(JSON.stringify(p.points),'[[4,7],[12,7],[12,17],[4,17]]');assert.ok(p.closed);
});
test('SVG separa subtrazados y segmenta Bézier, reflejos y arcos',()=>{
 const paths=svg([element('path',{d:'M0 0 C0 10 10 10 10 0 S20 -10 20 0 Q25 10 30 0 T40 0 M50 0 A5 5 0 0 1 60 0'})]);
 assert.equal(paths.length,2);assert.ok(paths[0].points.length>20);
 assert.ok(Math.abs(paths[1].points.at(-1)[0]-60)<1e-8);assert.ok(!paths[1].closed);
});
test('SVG admite formas básicas y convierte pulgadas y píxeles',()=>{
 const shapes=svg([element('rect',{width:'100',height:'30',rx:'2'}),element('circle',{r:'5'}),element('ellipse',{rx:'4',ry:'6'}),element('polygon',{points:'0,0 2,3 4,5'})],{width:'1in',height:'96px'});
 assert.ok(shapes.every(p=>p.closed));assert.ok(Math.abs(vectors.box(shapes[0].points).w-25.4)<1e-6);
});
test('SVG no interpreta instrucciones activas ni geometría parcialmente válida',()=>{
 for(const d of ['M0 0 L','L0 0','M0 0X10 10','M0 0L1e99 10','M0 0L1 1Z','M0 0A5 5 0 2 1 6 0'])
  assert.throws(()=>svg([element('path',{d})]));
 for(const tag of ['text','script','use','image'])assert.throws(()=>svg([element('line',{x2:'3'}),element(tag)]));
 for(const bad of ['<!DOCTYPE svg>','<!ENTITY x>','<?xml-stylesheet href="a"?>'])assert.throws(()=>run('safeSvg('+JSON.stringify(bad)+',true)'),/SVG no admitido/);
});
test('DXF convierte pulgadas, invierte Y y permite elegir unidades no declaradas',()=>{
 const p=vectors.dxf(dxf(line,1));assert.equal(p.paths[0].points[1].join(),'25.4,-50.8');
 const q=vectors.dxf(dxf(line,0),10);assert.equal(q.declared,false);assert.equal(q.paths[0].points[1].join(),'10,-20');
});
test('DXF distingue arcos, círculos y polilíneas abiertas o cerradas',()=>{
 const {paths}=vectors.dxf(dxf([0,'CIRCLE',10,2,20,3,40,1,0,'ARC',10,3,20,4,40,1,50,350,51,10,
  0,'LWPOLYLINE',90,3,70,1,10,0,20,0,10,20,20,0,10,0,20,5,
  0,'POLYLINE',70,0,0,'VERTEX',10,0,20,1,0,'VERTEX',10,9,20,3,0,'SEQEND']));
 assert.equal(paths.map(p=>p.closed).join(),'true,false,true,false');
 assert.equal(paths[2].points.length,3);
});
test('DXF descarta el archivo completo ante entidades no admitidas o 3D',()=>{
 for(const bad of [dxf([...line,0,'INSERT']),dxf([...line,30,2]),dxf(line,20),dxf(line).slice(0,-4),dxf([0,'LWPOLYLINE',90,2,10,0,20,0,42,1,10,1,20,1])])
  assert.throws(()=>vectors.dxf(bad));
});
mesa('importación múltiple centrada, agrupada y reversible en un paso',go=>{
 assert.ok(go('commitVectors([{points:[[10,5],[30,5]],closed:false},{points:[[30,5],[30,15]],closed:false}])'));
 assert.equal(go('members(current()).length'),2);
 assert.equal(go('project.objects[2].x-current().x'),20);
 assert.ok(go('makeSVG().includes("<polyline")'));go('undo()');assert.equal(go('project.objects.length'),1);
 go('redo()');assert.equal(go('project.objects.length'),3);
});
mesa('versión 6 conserva geometría, capas y cierre',go=>{
 go("newLayer();changeLayer({...active(),operation:'mark'});commitVectors([{points:[[0,0],[12,0],[0,6]],closed:true}]);const file=JSON.parse(JSON.stringify(portableProject()))");
 assert.equal(go('file.version'),6);
 assert.ok(go('JSON.stringify(objectPoints(validate(file).objects[1]))===JSON.stringify(objectPoints(current()))'));
 assert.equal(go('planned(validate(file)).at(-1).operation'),'mark');
 assert.ok(go('makeSVG().includes("<polygon")'));assert.throws(()=>go('validate({...file,version:5})'));
 assert.throws(()=>go('file.objects[1].nodes[0][1]=2;validate(file)'));
});
mesa('editar nodos no cambia el proyecto hasta aplicar',go=>{
 go("const old=snap();vectorDraft={object:current(),paths:[editablePath(current())],index:0};nodeAction('insert');nodeAction('y',155);nodeAction('mirrorX');nodeAction('reverse')");
 assert.equal(go('snap()'),go('old'));
 assert.ok(go('commitVectors(vectorDraft.paths,current())'));
 assert.equal(go('current().nodes.length'),5);assert.equal(go('objectPoints(current()).length'),6);
 go('undo()');assert.equal(go('snap()'),go('old'));
});
mesa('una capa bloqueada o geometría excesiva no modifica el proyecto',go=>{
 go('const before=snap();const path={points:[[0,0],[500,0]],closed:false}');
 assert.throws(()=>go('commitVectors([path])'));assert.equal(go('snap()'),go('before'));
 go('changeLayer({...active(),locked:true})');assert.equal(go('commitVectors([path])'),false);
});
mesa('advertencia de trazados duplicados en sentido inverso',go=>{
 assert.ok(go('repeatedPaths([{points:[[1,1],[2,2]],closed:false},{points:[[2,2],[1,1]],closed:false}])'));
});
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
mesa('Ejemplo CNC editable con seis contornos y tres pasadas',go=>{
 go("sketchExample('router')");
 assert.equal(go('workspace'),'router');assert.equal(go('sk.paths.length'),6);
 assert.equal(go('skPlan(sk).depths.join()'),'1,2,3');assert.ok(go('!skPlan(sk).outside'));
 assert.ok(go('sk.paths.every(p=>p[0][0]===p.at(-1)[0]&&p[0][1]===p.at(-1)[1])'))
});
mesa('Ejemplo de dibujo independiente y exportable',go=>{
 go("sketchExample('draw');const firstId=jobId;skUndo(false);goHome();sketchExample('draw')");
 assert.ok(go("workspace==='draw'&&jobId!==firstId&&sk.paths.length===8"));
 assert.equal(go('allRecent()[0].data.paths.length'),7);assert.equal(go("sketchSvg(sk).match(/polyline/g).length"),8)
});
mesa('Las tres plantillas reaparecen con su propia herramienta',go=>{
 go("resumeJob({tool:'laser',example:true});goHome();for(const k of ['router','draw']){sketchExample(k);goHome()}");
 assert.equal(go('allRecent().map(v=>v.tool).join()'),'draw,router,laser')
});
mesa('CSV con BOM, comillas escapadas, punto y coma y ceros iniciales',go=>{
 const raw='\uFEFFNombre;SKU\r\n"García; ""Luz""";00048\r\n';
 assert.equal(go('batchCSV('+JSON.stringify(raw)+').rows[0].join("|")'),'García; "Luz"|00048')
});
mesa('Tablas pegadas y Unicode',go=>{
 assert.equal(go("batchCSV('Nombre\\tN\\nनमस्ते\\t03').rows[0][0]"),'नमस्ते');
 assert.equal(go("batchCSV('A,B\\n\"a\\nb\",2').rows[0][1]"),'2')
});
mesa('CSV ambiguo o incompleto se rechaza',go=>{
 for(const raw of ['A,A\n1,2','A,B\n1','A,B\n"X,Y','A\n"x"y',',B\nx,y','A\n','#\n9'])
  assert.throws(()=>go('batchCSV('+JSON.stringify(raw)+')'))
});
mesa('Límites de filas, bytes y columnas',go=>{
 assert.equal(go("batchCSV('x\\n'+'v\\n'.repeat(500)).rows.length"),500);
 for(const code of ["'x\\n'+'v\\n'.repeat(501)","'x\\n'+'á'.repeat(500001)","'x,'.repeat(65)+'z\\n1'"])
  assert.throws(()=>go('batchCSV('+code+')'))
});
mesa('Campos variables literales, sin fórmulas ni sustituciones recursivas',go=>{
 assert.equal(go("batchValues(batchCSV('Dato\\n=1+2{#}'),[{pattern:'{Dato} / {#}'}],{first:3,digits:3})[0][0]"),'=1+2{#} / 003')
});
mesa('Correlativos sin tabla, con inicio y ancho configurables',go=>{
 assert.equal(go("batchValues(batchCSV(''),[{pattern:'A-{#}'}],{count:3,first:99,digits:3}).join()"),'A-099,A-100,A-101')
});
mesa('No se truncan valores ni se omiten registros sin datos',go=>{
 for(const pattern of ['{X}','{A','x'.repeat(101),'','{A}'])
  assert.throws(()=>go("batchValues(batchCSV('A,B\\n,2'),[{pattern:"+JSON.stringify(pattern)+"}],{first:1,digits:3})"))
});
mesa('Numeración inválida y separación negativa',go=>{
 for(const v of ['count:0','first:-1','digits:0','digits:1.3','count:501'])
  assert.throws(()=>go("batchValues(batchCSV(''),[],{count:2,first:0,digits:1,"+v+"})"));
 assert.throws(()=>go('batchLayout(project.objects,5,-1)'))
});
mesa('QR con margen de cuatro módulos para números, tildes, hindi y enlaces',go=>{
 for(const value of ['000038','Federico, Martín','नमस्ते','https://example.org/23']){
  const m=go("batchMatrix('qr',"+JSON.stringify(value)+")");
  assert.ok(m.w===m.h&&m.w>=29&&m.dark(4,4)&&m.dark(7,7));
  for(let x=0;x<m.w;x++)for(let y=0;y<4;y++)assert.ok(!m.dark(x,y)&&!m.dark(y,x))
 }
});
mesa('Código 128 conserva zonas blancas y barras de inicio y fin',go=>{
 const m=go("batchMatrix('bar','A-00023')");
 const bits=Array.from({length:m.w},(_,x)=>+m.dark(x)).join('');
 assert.match(bits,/^000000000011010010000/);assert.match(bits,/11000111010110000000000$/)
});
mesa('Código 128 señala la fila no admitida sin afectar el texto Unicode',go=>{
 assert.throws(()=>go("batchValues(batchCSV('A\\nABC\\nÑ'),[{pattern:'{A}',kind:'bar'}],{first:0,digits:2})"),e=>e.row===2)
});
mesa('Cien etiquetas sin solapamientos y numeración continua entre planchas',go=>{
 go("project.objects=[];const tpl=batchTemplate(),layout=batchLayout(tpl.items,100,2)");
 assert.equal(go('layout.pages'),5);
 assert.ok(go('layout.placed.every((o,i)=>layout.placed.slice(i+1).every(b=>!nestOverlap(o,b,2)))'));
 assert.equal(go("const vals=Array.from({length:100},(_,i)=>['ABC',String(i+1),'X']);const sh=batchSheet(layout,vals,[{kind:'text'},{kind:'text'},{kind:'text'}],4);sh.offset"),96);
 assert.equal(go('sh.rows.at(-1)[1]'),'100');assert.equal(go('sh.data.objects.length'),16)
});
mesa('Cada plancha respeta las dimensiones útiles y los límites del proyecto',go=>{
 go("project.piece={x:0,y:0,w:400,h:400,margin:10};project.objects=[];for(let i=0;i<6;i++)add('text',{w:5,h:5,x:50,y:50})");
 assert.equal(go('batchLayout(project.objects,500,1).placed.length'),83);
 assert.throws(()=>go('batchLayout([{...current(),w:381}],2,1)'))
});
mesa('Plantillas bloqueadas o sin texto no cambian el diseño',go=>{
 assert.throws(()=>go('batchTemplate()'));
 assert.throws(()=>go("current().type='text';current().locked=true;batchTemplate()"));
 assert.equal(go('undoStack.length'),0)
});
mesa('Vista previa reversible, datos editables y verificaciones invalidadas al aplicar',go=>{
 go("current().type='text';current().text='{A}';approved={};const before=snap();const layout=batchLayout(batchTemplate().items,2,2);const sheet=batchSheet(layout,[['Ana'],['José']],[{kind:'text'}],0)");
 assert.ok(go('snap()===before&&approved&&undoStack.length===0'));
 assert.ok(go('batchApply(sheet)&&approved===null&&allFit()'));
 assert.equal(go("validate(portableProject()).objects.map(o=>o.text).join()"),'Ana,José');
 assert.ok(go('undo();snap()===before'))
});
mesa('Los grupos se conservan sin vincular registros diferentes',go=>{
 go("current().group='g';add('text',{x:101,y:151,w:30,h:10,group:'g'});const sheet=batchSheet(batchLayout(batchTemplate().items,2,2),[['a'],['b']],[{kind:'text'}],0)");
 assert.ok(go('sheet.data.objects[0].group===sheet.data.objects[1].group&&sheet.data.objects[0].group!==sheet.data.objects[2].group'));
 assert.equal(go('validate(sheet.data).objects.length'),4)
});
mesa('Los códigos se guardan en el proyecto y respetan el grupo de cada etiqueta',go=>{
 go("const create=document.createElement;document.createElement=k=>Object.assign(create(k),{toDataURL:()=> 'data:image/png;base64,AAAA'});project.objects=[];const tpl=batchTemplate(),layout=batchLayout(tpl.items,2,2),sheet=batchSheet(layout,[['A','001','A'],['B','002','B']],[{kind:'text'},{kind:'bar'},{kind:'qr'}],0)");
 assert.equal(go("validate(sheet.data).objects.filter(o=>o.type==='image').length"),4);
 assert.ok(go('sheet.data.objects[3].w===sheet.data.objects[3].h&&sheet.data.objects[3].group!==sheet.data.objects[7].group'));
 assert.equal(go('project.objects.length'),0)
});
mesa('Un lote no ejecuta movimientos ni emite código de máquina',go=>{
 go("current().type='text';batchApply(batchSheet(batchLayout(batchTemplate().items,1,1),[['G0 X5']],[{kind:'text'}],0))");
 assert.equal(go('serialPort'),null);assert.equal(go("$('jobPhysical').disabled"),true);assert.equal(go('jobPrepared'),null)
});
function registerMachine(go,tool,model,w,h){
 return go("fleetSelect("+JSON.stringify(tool)+");$('fleetBrand').value='Taller';$('fleetName').value="+JSON.stringify(model)+";$('fleetW').value="+w+";$('fleetH').value="+h+";$('fleetSave').onclick()")
}
mesa('Las tres máquinas son independientes y el catálogo láser sigue aislado',go=>{
 assert.ok(registerMachine(go,'router','R600',600,400));
 assert.ok(registerMachine(go,'draw','Plot',210,297));
 assert.ok(registerMachine(go,'laser','L450',450,450));
 assert.equal(go("Object.keys(toolLabels).map(t=>fleetDefault(t).name).join()"),'L450,R600,Plot');
 assert.equal(go('customProfiles.length'),1);
 assert.equal(go("$('startlaser').onclick();project.width"),450);
 assert.equal(go("goHome();$('startrouter').onclick();sk.bed.w"),600);
 assert.equal(go("goHome();$('startdraw').onclick();sk.bed.h"),297)
});
mesa('Una máquina de dibujo define la escala del SVG y las coordenadas del puntero',go=>{
 registerMachine(go,'draw','A4',210,297);
 go("$('startdraw').onclick();sk.paths=[[[10,10],[200,290]]];skCanvas.getBoundingClientRect=()=>({left:10,top:20,width:420,height:594})");
 assert.equal(go("skPoint({clientX:220,clientY:317}).join()"),'105,148.5');
 assert.match(go('sketchSvg(sk)'),/width="210mm" height="297mm" viewBox="0 0 210 297"/)
});
mesa('Un proyecto reabierto conserva el perfil y no sustituye el predeterminado',go=>{
 registerMachine(go,'router','Grande',600,400);
 go("$('startrouter').onclick();sk.paths=[[[10,10],[590,390]]];goHome()");
 registerMachine(go,'router','Chica',300,250);
 assert.equal(go('resumeJob(allRecent()[0]);sk.bed.w'),600);
 assert.equal(go("fleetDefault('router').w"),300);
 assert.equal(go('validateSketch(JSON.parse(JSON.stringify(sk))).bed.name'),'Grande')
});
mesa('Los archivos anteriores a Mis máquinas conservan su mesa virtual',go=>{
 registerMachine(go,'draw','Grande',800,600);
 assert.equal(go("sketchExample('draw');fleetArea(sk.bed)"),'300 × 200 mm')
});
mesa('Una mesa demasiado chica no recorta el dibujo ni el historial de rehacer',go=>{
 registerMachine(go,'router','Grande',800,600);
 go("$('startrouter').onclick();sk.paths=[[[5,5],[700,590]]];const saved=JSON.stringify(sk)");
 assert.equal(registerMachine(go,'router','Mini',200,200),false);
 assert.ok(go("JSON.stringify(sk)===saved&&fleetDefault('router').w===800"));
 go('skUndo(false)');assert.equal(registerMachine(go,'router','Mini',200,200),false);
 assert.ok(go("skUndo(true);JSON.stringify(sk)===saved"))
});
mesa('Cambio compatible conserva recorridos y no toca el láser',go=>{
 go("const original=snap();$('startdraw').onclick();sk.paths=[[[10,10],[50,40]]];const dist=skPlan(sk).contact");
 assert.ok(registerMachine(go,'draw','Mesa',500,300));
 assert.ok(go("skPlan(sk).contact===dist&&snap()===original&&serialPort===null&&$('jobPhysical').disabled"))
});
mesa('Se rechazan perfiles duplicados, áreas inválidas y datos cruzados',go=>{
 assert.equal(registerMachine(go,'draw','Mini',49,100),false);
 assert.ok(registerMachine(go,'draw','Mesa',600,800));
 assert.equal(registerMachine(go,'draw','Mesa',600,800),false);
 go("$('startdraw').onclick()");
 for(const v of ["tool:'router'","w:NaN","h:2001","name:''","id:'virtual'"])
  assert.throws(()=>go("validateSketch({...sk,bed:{...sk.bed,"+v+"}})"));
 assert.throws(()=>go("validateSketch({...sk,format:'trazar-paths-1'})"))
});
mesa('Sin almacenamiento la selección no cambia en silencio',go=>{
 go("localStorage.setItem=()=>{throw Error()}");
 assert.equal(registerMachine(go,'router','Prueba',500,300),false);
 assert.equal(go("fleetDefault('router').id"),'virtual')
});
function fixture(go){
 go("const slot={x:50,y:100,w:60,h:50,turn:0,margin:3},slots=jigMatrix(slot,3,4,5)")
}
mesa('Base de doce posiciones ordenadas por filas',go=>{
 fixture(go);assert.equal(go('slots.length'),12);assert.equal(go('slots[11].x'),245);assert.equal(go('slots[11].y'),210)
});
mesa('Una plantilla no admite superposiciones ni posiciones fuera de la pieza',go=>{
 fixture(go);for(const v of ['x:49','y:95','margin:25','w:0','turn:45','h:NaN'])assert.throws(()=>go('jigCheck([{...slot,'+v+'}])'));
 assert.throws(()=>go('jigCheck([slot,slot])'))
});
mesa('Matriz con entradas incompletas o excesivas se rechaza',go=>{
 fixture(go);for(const v of ['0,1,0','1.2,3,0','11,10,0','1,1,-1','1,1,NaN'])assert.throws(()=>go('jigMatrix(slot,'+v+')'))
});
mesa('Giros ortogonales conservan escala, posición central y operaciones',go=>{
 fixture(go);
 for(const angle of [0,90,180,270]){
  go('globalThis.fixtureCopy=jigLayout(project.objects,[{...slot,turn:'+angle+'}]).placed[0].positioned[0]');
  assert.ok(go('geom(fixtureCopy).cx===80&&geom(fixtureCopy).cy===125&&fixtureCopy.w===40&&fixtureCopy.h===20&&fixtureCopy.operation===current().operation'));
  assert.equal(go('fixtureCopy.angle'),angle)
 }
});
mesa('Margen interior insuficiente nunca reduce el diseño',go=>{
 fixture(go);assert.throws(()=>go('jigLayout(project.objects,[{...slot,margin:11}])'));assert.equal(go('current().w'),40)
});
mesa('Bloqueos, referencia visible y exceso de objetos impiden repetir',go=>{
 fixture(go);assert.throws(()=>go('current().locked=true;jigLayout(project.objects,slots)'));
 go("current().locked=false;const source=project.objects.slice();add('ellipse',{x:60,y:110,w:15,h:12})");
 assert.throws(()=>go('jigLayout(source,slots)'));assert.throws(()=>go('jigLayout(Array(44).fill(current()),slots)'))
});
mesa('Una base guardada se aísla por perfil y descarta entradas dañadas',go=>{
 fixture(go);go("writeStore(jigKey(),[{name:'A',slots},{name:'B',slots:[{}]}])");assert.equal(go('jigLibrary().length'),1);
 assert.equal(go("selectProfile('twotrees-tts10');jigLibrary().length"),0)
});
mesa('Guía SVG con escala milimétrica, regla y nombre escapado',go=>{
 fixture(go);const guide=go("jigGuide(slots,'<test>')");
 assert.match(guide,/width="400mm" height="417mm" viewBox="0 0 400 417"/);assert.match(guide,/100 mm/);
 assert.ok(guide.includes('&lt;test&gt;')&&!guide.includes('<test>'));assert.equal(go('project.objects.length'),1)
});
mesa('Repetir en doce posiciones invalida la aprobación y admite deshacer',go=>{
 fixture(go);go('approved={};const before=snap(),sheet=batchSheet(jigLayout(project.objects,slots),slots.map(()=>[]),null,0)');
 assert.ok(go('approved&&snap()===before'));assert.ok(go('batchApply(sheet)&&!approved&&allFit()'));
 assert.equal(go('validate(portableProject()).objects.length'),12);assert.ok(go('undo();snap()===before'))
});
mesa('El registro trece inicia la segunda plancha sin duplicar filas',go=>{
 fixture(go);go("current().type='text';const layout=jigLayout(project.objects,slots,13),values=Array.from({length:13},(_,i)=>[String(i+1).padStart(3,'0')]),fields=[{kind:'text'}]");
 assert.equal(go('layout.pages'),2);assert.equal(go('batchSheet(layout,values,fields,0).rows.length'),12);
 assert.equal(go('batchSheet(layout,values,fields,1).data.objects[0].text'),'013');
 assert.equal(go('batchSheet(layout,values,fields,1).data.objects[0].x'),60)
});
mesa('Los grupos repetidos conservan sus relaciones internas',go=>{
 fixture(go);go("current().group='g';add('text',{x:110,y:151,w:20,h:10,group:'g',text:'ABC'});const sheet=batchSheet(jigLayout(project.objects,slots),slots.map(()=>[]),null,0)");
 assert.ok(go('sheet.data.objects[0].group===sheet.data.objects[1].group&&sheet.data.objects[1].group!==sheet.data.objects[3].group'));
 assert.equal(go('sheet.data.objects[1].text'),'ABC')
});
mesa('Una plantilla incompatible con el nuevo margen no se aplica',go=>{
 fixture(go);go('project.piece.margin=15');assert.throws(()=>go('jigLayout(project.objects,slots)'));assert.equal(go('undoStack.length'),0)
});
mesa('La vista previa no toca el proyecto ni el estado de verificación',go=>{
 go('const before=snap();approved={};const prev=revision;const proposal=nestPlan({count:6,gap:3,margin:7})');
 assert.equal(go('proposal.placed.length'),6);
 assert.ok(go('snap()===before&&approved&&revision===prev&&!undoStack.length'))
});
mesa('Distribución exacta con margen y separación decimal',go=>{
 go('project.piece={x:30,y:50,w:92.5,h:30,margin:0};const n=nestPlan({count:2,gap:2.5,margin:5})');
 assert.ok(go('!n.error&&n.placed[0].x===35&&n.placed[1].x===77.5'));
 assert.ok(go('Math.abs(n.percent-1600/16.5)<1e-7'))
});
mesa('Las propuestas parciales no eliminan ni agregan piezas',go=>{
 go('project.piece={x:30,y:50,w:80,h:20,margin:0};const n=nestPlan({count:2,gap:1,margin:0})');
 assert.equal(go('n.placed.length'),1);assert.equal(go('nestApply(n)'),false);
 assert.equal(go('project.objects.length'),1);assert.equal(go('undoStack.length'),0)
});
mesa('La veta se conserva salvo giro explícito',go=>{
 go('project.piece={x:30,y:50,w:20,h:40,margin:0};const opts={count:1,gap:0,margin:0}');
 assert.ok(go('nestPlan(opts).error'));assert.ok(go('nestApply(nestPlan({...opts,turn:true}))'));
 assert.equal(go('current().angle'),90);assert.ok(go('allFit()'))
});
mesa('El giro de grupos conserva distancias y crea grupos distintos',go=>{
 go("add('rect',{x:150,y:150,w:40,h:20});project.objects.forEach(o=>o.group='g');project.piece={x:0,y:0,w:45,h:90,margin:0}");
 assert.ok(go('nestApply(nestPlan({count:2,gap:5,margin:0,turn:true}))'));
 assert.ok(go('project.objects.length===4&&new Set(project.objects.map(o=>o.group)).size===2'));
 assert.equal(go('project.objects[1].y-project.objects[0].y'),50);
 assert.equal(go('validate(portableProject()).objects.length'),4)
});
mesa('Las posiciones bloqueadas reservan su superficie',go=>{
 go("current().locked=true;add('rect',{x:200,y:150,w:40,h:20});const n=nestPlan({count:20,gap:4,margin:10})");
 assert.ok(go('n.fixed.length===1&&n.placed.every(b=>!nestOverlap(b,n.fixed[0],4))'));
 assert.ok(go('nestApply(n)&&project.objects[0].x===100&&project.objects[0].y===150'))
});
mesa('El modo selección mantiene inmóviles los demás objetos',go=>{
 go("add('rect',{x:185,y:150,w:30,h:20});const n=nestPlan({count:3,gap:1,margin:0,one:true})");
 assert.ok(go('nestApply(n)&&project.objects.length===4&&project.objects[0].x===100'))
});
mesa('Las capas ocultas, de referencia y bloqueadas no se duplican',go=>{
 go('project.layers=listOf().map(l=>({...l}))');
 for(const field of ['visible:false','enabled:false','locked:true',"operation:'reference'"])
  assert.ok(go('project.layers=[{...TRAZAR_JOB.layerList({})[0],'+field+'}];nestPlan({count:3,gap:1,margin:0}).error'))
});
mesa('Se aprovechan sobrantes entre zonas excluidas sin perder separación',go=>{
 go('const zones=[{x:100,y:90,w:40,h:180},{x:240,y:120,w:25,h:100}];const n=nestPlan({count:16,gap:3,margin:10,zones})');
 assert.ok(go('!n.error&&n.placed.every((b,i)=>[...zones,...n.placed.slice(i+1)].every(z=>!nestOverlap(z,b,3)))'))
});
mesa('Una zona excluida que toca una pieza fija bloquea la propuesta',go=>{
 go("current().locked=true;add('ellipse');const n=nestPlan({count:1,gap:0,margin:0,zones:[{x:100,y:150,w:10,h:10}]})");
 assert.ok(go('n.error&&!nestApply(n)'))
});
mesa('Límites numéricos y de objetos antes del cálculo',go=>{
 for(const option of ['count:0','count:1.2','count:501','margin:Infinity','margin:101','gap:-1','gap:NaN'])
  assert.ok(go('nestPlan({count:1,gap:0,margin:0,'+option+'}).error'));
 assert.ok(go("add('ellipse');nestPlan({count:251,gap:0,margin:0}).error"))
});
mesa('Límite acumulado de nodos vectoriales',go=>{
 go("Object.assign(current(),{type:'vector',nodes:Array.from({length:81},(_,i)=>[i/80,0]),closed:false,fill:'outline'})");
 assert.ok(go('nestPlan({count:200,gap:0,margin:0}).error'))
});
mesa('Aplicar invalida aprobaciones y se deshace en un paso',go=>{
 go('const before=snap();approved={};nestApply(nestPlan({count:5,gap:5,margin:7}))');
 assert.equal(go('approved'),null);assert.equal(go('undoStack.length'),1);
 assert.ok(go('project.piece.margin===7&&new Set(project.objects.map(o=>o.id)).size===5'));
 assert.ok(go('undo();snap()===before'));assert.equal(go('redo();project.objects.length'),5)
});
mesa('Los vectores copiados conservan nodos independientes',go=>{
 go("Object.assign(current(),{type:'vector',nodes:[[0,0],[1,1]],closed:false,fill:'outline'});nestApply(nestPlan({count:2,gap:0,margin:0}))");
 assert.equal(go('validate(portableProject()).objects.length'),2);
 assert.ok(go('project.objects[0].nodes!==project.objects[1].nodes'))
});
mesa('Distribuciones reproducibles con orientaciones y tamaños mixtos',go=>{
 go("for(let i=1;i<15;i++)add('rect',{w:6+i,h:9+i,angle:i*13});const options={count:2,gap:1.5,margin:5,turn:true};const a=nestPlan(options)");
 assert.ok(go('!a.error&&JSON.stringify(a)===JSON.stringify(nestPlan(options))'));
 assert.ok(go('a.placed.every((b,i)=>a.placed.slice(i+1).every(v=>!nestOverlap(v,b,1.5)))&&nestApply(a)&&allFit()'))
});
mesa('El inicio no guarda el ejemplo automáticamente',go=>{
 assert.equal(go('workspace'),'home');assert.equal(go('storeCurrent();allRecent().length'),0);
 assert.equal(go("$('startlaser').onclick();project.objects.length"),0)
});
mesa('Historial común de las tres herramientas y reapertura sin duplicados',go=>{
 go("resumeJob({tool:'laser',example:true});goHome();$('startrouter').onclick();sk.paths=[[[10,10],[20,20]]];$('skTitle').value='Marco';goHome();$('startdraw').onclick();sk.paths=[[[1,1],[3,3]]];goHome()");
 assert.equal(go("allRecent().map(v=>v.tool).join()"),'draw,router,laser');
 go('resumeJob(allRecent()[1])');assert.equal(go('jobTitle'),'Marco');assert.equal(go('sk.paths[0][1][1]'),20);
 assert.equal(go("goHome();allRecent().map(v=>v.tool).join()"),'router,draw,laser')
});
mesa('Cambiar de herramienta no conserva autorizaciones ni deshacer del láser',go=>{
 go("resumeJob({tool:'laser',example:true});approved={};goHome();$('startdraw').onclick();goHome();resumeJob(allRecent()[0])");
 assert.equal(go('approved'),null);assert.equal(go('undoStack.length'),0);assert.equal(go('project.objects.length'),5)
});
mesa('Se conservan los proyectos locales previos y el historial de G-Code',go=>{
 go("writeStore(STORE.project,portableProject());jobHistory=[{name:'a.nc',at:'2026-01-01T00:00:00Z'}]");
 assert.equal(go('allRecent().length'),2);assert.equal(go('allRecent()[0].index'),0);
 assert.equal(go('resumeJob(allRecent()[1]);project.objects[0].x'),100)
});
mesa('El inicio limita a doce las copias editables',go=>{
 go("for(let i=0;i<14;i++){newIdentity('P'+i);rememberLaser()}");
 assert.equal(go('recentProjects().length'),12);assert.equal(go('recentProjects().at(-1).title'),'P2')
});
mesa('Router calcula la última pasada parcial y el retorno de la fresa',go=>{
 go("$('startrouter').onclick();sk.depth=2.5;sk.paths=[[[10,10],[13,14]]];const result=skPlan(sk)");
 assert.equal(go('result.depths.join()'),'1,2,2.5');assert.equal(go('result.contact'),15);assert.equal(go('result.travel'),10)
});
mesa('Dibujo separa traslados y tinta y exporta solo los trazos',go=>{
 go("$('startdraw').onclick();sk.paths=[[[10,10],[20,10]],[[23,14],[33,14]]]");
 assert.equal(go('skPlan(sk).travel'),5);assert.equal(go('skPlan(sk).contact'),20);
 assert.equal(go("sketchSvg(sk).match(/<polyline/g).length"),2);assert.match(go('sketchSvg(sk)'),/width="300mm"/)
});
mesa('El radio de la fresa cuenta en el control de bordes',go=>{
 go("$('startrouter').onclick();sk.paths=[[[1,2],[50,50]]];paintSketch()");
 assert.equal(go("$('skSvg').disabled"),true);assert.throws(()=>go('sketchSvg(sk)'))
});
mesa('Archivos con herramienta, coordenadas, tinta o profundidad inválidas se rechazan',go=>{
 go("$('startdraw').onclick()");
 for(const data of ["tool:'laser'","paths:[[[0,0],[301,4]]]","ink:'url(x)'","step:0","depth:Infinity","format:'otro'"])
  assert.throws(()=>go('validateSketch({...sk,'+data+'})'));
 assert.throws(()=>go('resumeJob({tool:"router",data:sk})'));assert.equal(go('workspace'),'draw')
});
mesa('Rectángulos y elipses cierran y se pueden deshacer y rehacer',go=>{
 go("$('startdraw').onclick();sk.paths=['Rect','Oval'].map(m=>skShape(m,[10,10],[70,60]))");
 assert.ok(go('sk.paths.every(p=>p.at(-1)===p[0])'));assert.equal(go('skUndo(false);sk.paths.length'),1);
 assert.equal(go('skUndo(true);sk.paths.length'),2)
});
mesa('Fallo de almacenamiento conserva la tarea abierta si se cancela la salida',go=>{
 go("resumeJob({tool:'laser',example:true});localStorage.setItem=()=>{throw Error()};globalThis.confirm=()=>false;goHome()");
 assert.equal(go('workspace'),'laser');assert.equal(go('project.objects.length'),5)
});
mesa('Vaciar el dibujo actualiza su copia sin recuperar trazos borrados',go=>{
 go("$('startdraw').onclick();sk.paths=[[[1,1],[10,10]]];storeCurrent();skUndo(false);goHome()");
 assert.equal(go('allRecent()[0].data.paths.length'),0)
});
mesa('Consulta de posición conserva límites y tramo anterior en cada unión',go=>{
 go("const path=pathPlan([{points:[{x:3,y:4},{x:3,y:8},{x:9,y:8}],kind:'obra'}])");
 assert.equal(go('positionAt(path,-1).x'),0);
 assert.equal(go("positionAt(path,5).kind"),'Desplazamiento virtual');
 assert.equal(go("positionAt(path,7).y"),6);
 assert.equal(go('positionAt(path,Infinity).x'),9);
 assert.equal(go('positionAt(pathPlan([]),0)'),null)
});
mesa('El índice de distancia coincide con la referencia lineal en 13000 tramos',go=>{
 assert.ok(go(`(()=>{
 const path=pathPlan([{points:Array.from({length:13000},(_,i)=>({x:i+1,y:i%7}))}]);
 for(let i=0;i<=100;i++){
  const d=path.total*i/100,p=positionAt(path,d),s=path.segments.find(s=>s.end>=d)||path.segments.at(-1);
  const ratio=(d-s.offset)/s.len;
  if(Math.abs(p.x-(s.a.x+(s.b.x-s.a.x)*ratio))>1e-7||Math.abs(p.y-(s.a.y+(s.b.y-s.a.y)*ratio))>1e-7)return false
 }
 return true})()`))
});
const runFixture="mode='run';running={state:'running',plan:virtualPlan(project),project:copy(project),distance:0};render()";
mesa('El porcentaje permanece por debajo de 100 hasta finalizar',go=>{
 go(runFixture);go('running.distance=running.plan.total*.999;syncRun()');
 assert.equal(go("$('runPercent').textContent"),'99%');
 go("running.state='finished';running.distance=running.plan.total;syncRun()");
 assert.equal(go("$('runPercent').textContent"),'100%')
});
mesa('La simulación reutiliza el fondo y no duplica el trazo al pausar',go=>{
 go(runFixture);go("const layer=runSurfaces.get(running);running.distance=running.plan.total*.9;render();const count=layer.drawn;running.state='paused';render()");
 assert.ok(go('count>0&&layer===runSurfaces.get(running)&&layer.drawn===count'))
});
mesa('El retroceso y el cambio de tamaño regeneran el fondo de la simulación',go=>{
 go(runFixture);go('running.distance=running.plan.total;render();const old=runSurfaces.get(running);running.distance=0;render();const fresh=runSurfaces.get(running)');
 assert.ok(go('old!==fresh&&fresh.drawn===0'));
 go('canvas.width+=3;render()');assert.ok(go('runSurfaces.get(running)!==fresh'))
});
mesa('Las imágenes descartadas no siguen en memoria ni disparan redibujos',go=>{
 go("project.objects=[defaults('image',{src:'A'})];const a=getImage('A'),b=getImage('B');pruneImages()");
 assert.ok(go("cache.size===1&&cache.get('A')===a&&b.onload===null&&b.onerror===null"));
 go("project.objects=[];pruneImages()");assert.equal(go('cache.size'),0)
});
mesa('Un proyecto nuevo no hereda el G-Code ni el trabajo preparado',go=>{
 go("globalThis.confirm=()=>true;jobInput={name:'viejo.nc'};jobPrepared={key:jobKey()};$('newProject').onclick()");
 assert.ok(go('!jobInput&&!jobPrepared&&!jobBusy&&!jobTrial'))
});
(async()=>{
 run("$('startlaser').onclick();Object.assign($('jobModal'),{showModal(){this.open=true},close(){this.open=false}});globalThis.slowFile=(name)=>({target:{files:[{name,size:20,text:()=>new Promise(resolve=>globalThis.finishRead=resolve)}]}})");
 run("openJob();globalThis.waiting=$('jobFile').onchange(slowFile('tarde.nc'));closeJob();openJob();finishRead('tarde')");
 await run('waiting');assert.ok(run('!jobInput&&!jobBusy&&!jobPrepared'));run('closeJob()');
 n++;console.log('OK · Una lectura tardía no entra en el panel reabierto');
 run("globalThis.waiting=$('projectFile').onchange(slowFile('primero.lasear'));globalThis.saved=JSON.stringify(portableProject())");
 await run("$('projectFile').onchange({target:{files:[{name:'segundo.lasear',size:20,text:async()=>saved}]}})");
 run('finishRead(saved)');await run('waiting');assert.equal(run('jobTitle'),'segundo');
 n++;console.log('OK · Dos aperturas simultáneas conservan la más reciente');
 run("globalThis.waiting=$('projectFile').onchange(slowFile('anterior.lasear'));add('ellipse');globalThis.edited=snap();finishRead(saved)");
 await run('waiting');assert.equal(run('snap()'),run('edited'));assert.equal(run('jobTitle'),'segundo');
 n++;console.log('OK · La edición posterior a una apertura lenta no se pierde');
 run("globalThis.waiting=$('projectFile').onchange(slowFile('obsoleto.lasear'));goHome();$('startrouter').onclick();finishRead(saved)");
 await run('waiting');assert.equal(run('workspace'),'router');run('goHome()');
 n++;console.log('OK · Cambiar de herramienta descarta el proyecto pendiente');
 for(const tool of ['router','draw']){
  run("sketchExample('"+tool+"');globalThis.fileData=JSON.stringify(sk);$('skOpen').onclick()");
  assert.equal(run("$('hubFile').dataset.tool"),tool);
  await run("$('hubFile').onchange({target:{dataset:$('hubFile').dataset,files:[{name:'Otro.trazar',size:100,text:async()=>fileData}]}})");
  assert.equal(run('jobTitle'),'Otro');assert.equal(run('workspace'),tool);run('goHome()')
 }
 run("$('startlaser').onclick();globalThis.laserFile=JSON.stringify(portableProject())");
 await run("$('projectFile').onchange({target:{files:[{name:'Muestra.lasear',size:100,text:async()=>laserFile}]}})");
 assert.equal(run('jobTitle'),'Muestra');run('goHome()');
 n++;console.log('OK · Abrir recupera proyectos dentro de cada editor');
 run("globalThis.alert=msg=>globalThis.warning=msg;$('startrouter').onclick();$('skOpen').onclick()");
 await run("$('hubFile').onchange({target:{dataset:$('hubFile').dataset,files:[{name:'Boceto.trazar',size:100,text:async()=>fileData}]}})");
 assert.equal(run('workspace'),'router');assert.match(run('warning'),/Dibujo/);run('goHome()');
 n++;console.log('OK · Un dibujo abierto desde Router CNC indica la tarjeta correcta');
 await assert.rejects(run("serialQuery('G0 X10','ok')"),/no autorizada/);await assert.rejects(run("serialQuery('$$','ok')"),/no autorizada/);n++;console.log('OK · Lista cerrada: rechaza comandos de movimiento y consultas sin autorización');
 run("serialPort={close:async()=>{}}; $('knownGrbl').checked=true; $('physicalSafe').checked=true; diag=emptyDiagnosis(); serialWriter={releaseLock:()=>{},abort:async()=>{},write:async(value)=>{let cmd=new TextDecoder().decode(value);if(cmd==='?')onSerialLine('<Idle|MPos:0.000,0.000,0.000>');else if(cmd.trim()==='$I'){onSerialLine('[VER:1.1h.20190825:]');onSerialLine('ok')}else if(cmd.trim()==='$$'){onSerialLine('$130=410.000');onSerialLine('$131=415.000');onSerialLine('ok')}else if(cmd.trim()==='$G'){onSerialLine('[GC:G0 G54 G17 G21 G90 G94 M5 M9 T0 F0 S0]');onSerialLine('ok')}else throw Error('Comando inesperado')}}");
 await run('readSerial()');assert.equal(run('diag.complete'),true);assert.equal(run('diag.settings[130]'),410);n++;console.log('OK · Diagnóstico GRBL simulado: cinco consultas y respuestas correctamente interpretadas');
 run("serialWriter={releaseLock:()=>{},abort:async()=>{},write:async(value)=>{let cmd=new TextDecoder().decode(value);if(cmd==='?')onSerialLine('<Run|MPos:0,0,0>');else throw Error('No debería enviar otras consultas')}}");
 await run('readSerial()');assert.equal(run('diag.complete'),false);assert.equal(run('serialPort'),null);n++;console.log('OK · Si la máquina no está Idle, detiene la secuencia y cierra el puerto');
 console.log('TOTAL: '+n+' pruebas de lógica aprobadas; sin prueba de hardware.');
})().catch(e=>{console.error(e);process.exitCode=1});

