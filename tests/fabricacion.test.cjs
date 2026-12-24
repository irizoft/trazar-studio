'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(__dirname+'/../src/fabricacion.js','utf8');
const api=vm.runInNewContext(source+'\nTRAZAR_JOB',{setTimeout,clearTimeout});
const config={width:100,height:100,piece:{x:10,y:10,w:80,h:80,margin:5},sMax:1000,maxFeed:2000,power:100,feed:500,passes:1,resolution:.5};
const rect={type:'rect',x:20,y:20,w:20,h:10,operation:'cut',fill:'outline'};
const p=(objects=[rect])=>({width:100,height:100,objects});
const valid='M5 S0\nG21 G90 G17 G94\nM4 S0\nG0 X20 Y70 S0\nG1 X40 Y70 F500 S100\nM5 S0\n';
let count=0;
function test(name,fn){fn();count++;console.log('OK · '+name)}
function fail(s,c=config){assert.throws(()=>api.inspect(s,c))}
const base=api.layerList({})[0],mark={...base,id:'m',operation:'mark',feed:650,power:90,passes:2};
const mixed=(layer=mark)=>({...p([rect,{...rect,layer:'m',fill:'fill'}]),layers:[base,layer]});
test('La inspección conserva el avance modal y distingue línea original y bloque normalizado',()=>{
 const result=api.inspect('; comentario\n'+valid.replace('M5 S0\nG21','M5 S0\n\nG21').replace('F500 S100','F500 S100\nG1 X45 S0'),config);
 assert.equal(result.segments.length,2);
 const [a,b]=result.segments;
 assert.equal(a.line,7);assert.equal(a.block,4);assert.equal(a.feed,500);
 assert.equal(b.feed,500);assert.equal(b.power,0);assert.equal(b.emitting,false);
 assert.equal(result.lines[b.block],'G1 X45 S0');
});
test('Los metadatos de origen no alteran el G-Code ni se atribuyen a archivos externos',()=>{
 const result=api.compile({...p([{...rect,id:'pieza'}]),layers:[{...base,passes:2}]},config);
 assert.equal(result.segments[0].source.id,'pieza');assert.equal(result.segments.at(-1).source.pass,2);
 const imported=api.inspect(result.code,config);
 assert.equal(imported.code,result.code);assert.ok(imported.segments.every(s=>!s.source));
});
test('Marcado de contorno con parámetros propios antes del corte',()=>{
 const r=api.compile(mixed(),config);
 const strokes=r.lines.filter(l=>l.startsWith('G1 '));
 assert.equal(strokes.length,12);
 assert.ok(strokes.slice(0,8).every(l=>l.endsWith('F650 S90')));
 assert.ok(strokes.slice(8).every(l=>l.endsWith('F500 S100')));
});
test('Las capas excluidas nunca producen trayectorias',()=>{
 for(const flags of [{visible:false},{enabled:false},{operation:'reference'}]){
  const design=mixed({...mark,...flags});
  assert.equal(api.compile(design,config).code,api.compile(p(),config).code);
  design.objects.shift();assert.throws(()=>api.compile(design,config));
 }
});
test('Los máximos de la máquina también rigen por capa',()=>{
 for(const flags of [{power:1001},{feed:2001},{passes:6},{passes:1.5},{power:0},{feed:'500'}])
  assert.throws(()=>api.compile(mixed({...mark,...flags}),config));
});
test('Se rechazan capas ambiguas, huérfanas y operaciones no compatibles',()=>{
 for(const flags of [{id:'base'},{id:'otra'},{operation:'otro'},{visible:1}])
  assert.throws(()=>api.compile(mixed({...mark,...flags}),config));
 for(const type of ['text','image'])for(const operation of ['mark','cut']){
  const design=mixed({...mark,operation});Object.assign(design.objects[1],{type,operation:'engrave'});
  assert.throws(()=>api.validateLayers(design));
 }
});
const vector={...rect,type:'vector',nodes:[[0,0],[1,0],[1,1]],closed:false};
test('Un vector abierto nunca recibe una línea de cierre',()=>{
 const open=api.compile(p([vector]),config),closed=api.compile(p([{...vector,closed:true}]),config);
 assert.equal(open.lit,2);assert.equal(closed.lit,3);
 assert.equal(open.lines[5],'G1 X40 Y70 F500 S100');
});
test('Giro y pasadas de capa respetan los nodos originales',()=>{
 const design={...p([{...vector,angle:90}]),layers:[{...base,passes:2,operation:'mark'}]};
 const r=api.compile(design,config);
 assert.equal(r.lit,4);assert.equal(r.lines[3],'G0 X30 Y80 S0');assert.equal(r.lines[5],'G1 X20 Y60 F500 S100');
});
test('Se rechazan nodos corruptos, fuera de caja y contornos degenerados',()=>{
 for(const nodes of [[[0,0]],[[0,0],[1,NaN]],[[0,0],[-1,1]],[[0,0],[0,0]],[[0,0],[2,1]],[[0,0],['1',1]],Array(16001).fill([0,0])])
  assert.throws(()=>api.compile(p([{...vector,nodes}]),config));
 assert.throws(()=>api.compile(p([{...vector,fill:'fill'}]),config));
});
test('El giro vectorial conserva la trayectoria al invertir el eje Y',()=>{
 const r=api.compile(p([{...rect,angle:90}]),config);
 assert.deepEqual([r.bounds.xmin,r.bounds.ymin,r.bounds.xmax,r.bounds.ymax],[20,60,30,80]);
 assert.equal(r.lines[3],'G0 X30 Y80 S0');assert.equal(r.lit,4);
});
test('Raster girado con píxeles parciales coincide con la vista de diseño',()=>{
 const obj={...rect,type:'image',operation:'engrave',w:2,h:1,angle:90};
 const r=api.compile(p([obj]),config,()=>Uint8Array.of(1,0,0,0,0,0,0,0));
 assert.deepEqual([r.bounds.xmin,r.bounds.xmax,r.bounds.ymin,r.bounds.ymax],[20.75,20.75,79.5,80]);
});
test('Giros inválidos o que exceden el margen no generan un trabajo',()=>{
 for(const angle of [NaN,Infinity,'30',361])assert.throws(()=>api.compile(p([{...rect,angle}]),config));
 assert.throws(()=>api.compile(p([{...rect,y:74,angle:90}]),config),e=>e.message===api.messages.geometry);
});
test('G-Code vectorial con origen inferior izquierdo, apagado inicial/final y límite de potencia',()=>{let r=api.compile(p(),config);assert.equal(r.lines[0],'M5 S0');assert.equal(r.lines.at(-1),'M5 S0');assert.ok(r.code.includes('G0 X20 Y80 S0'));assert.equal(r.lit,4);assert.equal(r.bounds.ymin,70);assert.equal(r.bounds.ymax,80)});
test('Importación directa: no requiere haber simulado ni encuadrado',()=>{let r=api.inspect(valid,config);assert.equal(r.lit,1);assert.equal(r.distance,20);assert.equal(r.lines.length,6)});
test('Acepta comentarios ASCII, CRLF y minúsculas, normaliza sin perder precisión',()=>{let r=api.inspect(valid.toLowerCase().replaceAll('\n',' ; review\r\n'),config);assert.equal(r.code,valid)});
test('Rechaza comandos de firmware, relativos, offsets, ejes extra, arcos y potencia constante',()=>{for(const s of ['$32=1','G91','G92 X0','G1 Z0','G2 X30 Y70 I5 J0','M3','M2','G20','G28','G10 L2 P1 X0','~','!','?','M8','%'])fail(valid.replace('M4 S0','M4 S0\n'+s))});
test('Rechaza coordenadas fuera de área, viajes negativos y grabado fuera de pieza',()=>{for(const [a,b] of [['X40','X101'],['X20','X-1'],['X40','X86'],['Y70','Y95']])fail(valid.replace(a,b))});
test('Rechaza potencia excesiva, avance excesivo, valores negativos y duplicados',()=>{for(const [a,b] of [['S100','S1001'],['F500','F2001'],['F500','F-5'],['X40','X40 X50'],['S100','S1e2']])fail(valid.replace(a,b))});
test('Sin M5 inicial o final, modo dinámico, unidades o absoluto no se autoriza',()=>{for(const s of [valid.replace('M5 S0\n',''),valid.replace(/M5 S0\n$/,''),valid.replace('M4 S0\n',''),valid.replace('G21 ','').replace('G90 ',''),valid.replace('G94','')])fail(s)});
test('Bloquea desplazamiento con potencia positiva y encendido sin trayectoria',()=>{fail(valid.replace('G0 X20 Y70 S0','G0 X20 Y70 S100'));fail(valid.replace('M4 S0','M4 S100'));fail(valid.replace('G1 X40 Y70 F500 S100','G1 X20 Y70 F500 S100'));fail(valid.replace('G1 X40 Y70 F500 S100','G1 X40 Y70 F500 S0'))});
test('Requiere coordenada inicial con ambos ejes, no presume origen o estado',()=>{fail(valid.replace('G0 X20 Y70 S0','G0 X20 S0'));fail(valid.replace('G0 X20 Y70 S0','G1 X20 Y70 F500 S100'))});
test('No permite herencia implícita de potencia en movimiento activo',()=>{fail(valid.replace('M5 S0\n','M5 S0\n').replace('M5 S0\n','M5 S0\n').replace(/M5 S0\n$/,'G1 X50 Y70\nM5 S0\n'))});
test('Límites no finitos, pieza inválida y parámetros sin calibración bloqueados',()=>{for(const c of [{...config,sMax:NaN},{...config,maxFeed:0},{...config,piece:{...config.piece,margin:50}},{...config,power:0}])assert.throws(()=>api.compile(p(),c))});
test('Genera grabado antes de corte, respeta pasadas y ordena contornos pequeños',()=>{const line={type:'line',x:20,y:20,w:10,h:5,operation:'engrave',fill:'outline'};const r=api.compile(p([rect,line]),{...config,passes:2});assert.equal(r.lit,10);assert.ok(r.code.indexOf('X30 Y75')<r.code.indexOf('X40 Y80'))});
test('Elipse discretizada mantiene límites y texto no se corta por caja',()=>{const r=api.compile(p([{...rect,type:'ellipse'}]),config);assert.ok(r.lit>=32);assert.throws(()=>api.compile(p([{...rect,type:'text'}]),config))});
test('Raster usa únicamente píxeles marcados, no una caja genérica',()=>{const o={...rect,type:'image',operation:'engrave',w:2,h:1};const r=api.compile(p([o]),config,(_o,w,h)=>{let mask=new Uint8Array(w*h);mask[0]=1;return mask});assert.equal(r.lit,1);assert.equal(r.bounds.xmax,20.5);assert.equal(r.bounds.xmin,20)});
test('Raster vacío, no cargado, fuera de área o excesivo no produce archivo',()=>{const o={...rect,type:'image',operation:'engrave'};assert.throws(()=>api.compile(p([o]),config,()=>new Uint8Array(0)));assert.throws(()=>api.compile(p([o]),config,(_o,w,h)=>new Uint8Array(w*h)));assert.throws(()=>api.compile(p([{...o,x:90}]),config));assert.throws(()=>api.rasterPaths({...o,w:2000,h:2000},.25,new Uint8Array(0)))});
test('Rechaza archivos grandes, líneas largas y caracteres de control',()=>{fail('a'.repeat(api.MAX_BYTES+1));fail(valid+';'+ 'a'.repeat(300));fail(valid.replace('M4 S0','M4\tS0\x00'))});
test('Un raster vacío bloquea todo el trabajo aunque haya un corte válido',()=>{
 const image={...rect,type:'image',operation:'engrave'};
 const mixed=p([rect,image]);
 assert.throws(()=>api.compile(mixed,config,(_,w,h)=>new Uint8Array(w*h)),e=>e.message===api.messages.emptyRaster);
 const result=api.compile(mixed,config,(_,w,h)=>{const mask=new Uint8Array(w*h);mask[0]=1;return mask});
 assert.equal(result.lit,5);
});
test('El avance requiere milímetros y modo de avance por minuto explícitos',()=>{
 const withFeed=setup=>valid.replace('G21 G90 G17 G94',setup).replace(' F500 S100',' S100');
 for(const setup of ['F500\nG21 G90 G17 G94','G21 F500\nG90 G17 G94','G94 F500\nG21 G90 G17']){
  assert.throws(()=>api.inspect(withFeed(setup),config),e=>e.message===api.messages.setup&&e.line===2);
 }
 assert.equal(api.inspect(withFeed('G21 G90 G17 G94 F500'),config).lit,1);
});
function compactJob(pairs){
 const pair='G1X40.123456Y70F500S100\nG1X20.123456Y70F500S100\n';
 return valid.replace('G1 X40 Y70 F500 S100\n',pair.repeat(pairs));
}
test('Rechaza un archivo compacto si la normalización supera el límite',()=>{
 const input=compactJob(9500);
 assert.equal(input.length,456048);
 assert.throws(()=>api.inspect(input,config),e=>e.message===api.messages.size);
});
test('Una salida de exactamente 500000 bytes admite reimportación sin cambios',()=>{
 const input=compactJob(8927).replace('M4 S0','G21\n'.repeat(10)+'M4 S0');
 const result=api.inspect(input,config);
 assert.equal(result.code.length,api.MAX_BYTES);
 assert.equal(api.inspect(result.code,config).code,result.code);
});
test('No usa transporte físico: estado inicial y pausa no envían',()=>{const t=new api.TrialStream(api.inspect(valid,config));assert.equal(t.index,0);assert.equal(t.start(),true);assert.equal(t.pause(),true);assert.equal(t.state,'paused');assert.equal(t.resume(),true)});
(async()=>{
 const result=api.inspect(valid,config);
 const t=new api.TrialStream(result);let sent=[];t.start();while(t.state==='running')await t.step(async l=>{sent.push(l);return 'ok'});assert.equal(t.state,'finished');assert.equal(t.index,result.lines.length);assert.deepEqual(sent,Array.from(result.lines));count++;console.log('OK · Transporte simulado uno por uno con acuse exacto y finalización');
 const e=new api.TrialStream(result);e.start();await e.step(async()=> 'error:2');assert.equal(e.state,'failed');assert.equal(e.index,0);assert.equal(await e.step(async()=>{throw Error('no debe enviar')}),false);count++;console.log('OK · Error detiene la cola, sin reintentos');
 const u=new api.TrialStream(result);u.start();await u.step(()=>new Promise(()=>{}),10);assert.equal(u.state,'failed');assert.equal(u.error,'timeout');count++;console.log('OK · Timeout detiene el envío simulado');
 const z=new api.TrialStream(result);z.start();let resolve;const pending=z.step(()=>new Promise(r=>resolve=r));await Promise.resolve();assert.equal(z.cancel(),true);resolve('ok');await pending;assert.equal(z.index,0);assert.equal(z.state,'cancelled');count++;console.log('OK · Cancelación ignora acuse tardío y no reanuda');
 const k=new api.TrialStream(result);k.start();let reply;const first=k.step(()=>new Promise(r=>reply=r));await Promise.resolve();assert.equal(await k.step(()=>{throw Error('concurrente')}),false);assert.equal(k.pause(),true);reply('ok');await first;assert.equal(k.index,1);assert.equal(k.state,'paused');assert.equal(await k.step(()=>{throw Error('pausado')}),false);assert.equal(k.resume(),true);count++;console.log('OK · Pausa y exclusión de escrituras simultáneas');
 console.log('TOTAL: '+count+' pruebas de preparación y transporte simulado aprobadas; sin hardware.');
})().catch(e=>{console.error(e);process.exitCode=1});
