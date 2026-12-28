'use strict';
// Pruebas integradas del flujo Web Serial con streams reales de Node y puerto simulado.
// No accede a puertos USB, no transmite órdenes a hardware ni valida seguridad física.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { ReadableStream, WritableStream } = require('node:stream/web');
const src = fs.readFileSync(__dirname + '/../dist/index.html', 'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
const noop = () => {};
const delay = ms => new Promise(r => setTimeout(r, ms));
const idle = '<Idle|MPos:0.000,0.000,0.000>';
const happy = cmd => {
  if (cmd === '?') return idle + '\r\n';
  if (cmd === '$I\n') return '[VER:1.1h.20190825:]\r\nok\r\n';
  if (cmd === '$$\n') return '$130=410.000\r\n$131=415.000\r\n$32=1\r\n$30=1000\r\nok\r\n';
  if (cmd === '$G\n') return '[GC:G0 G54 G17 G21 G90 G94 M5 M9 T0 F0 S0]\r\nok\r\n';
  throw Error('Consulta inesperada: ' + JSON.stringify(cmd));
};
const sequence = ['?', '$I\n', '$$\n', '$G\n', '?'];
function setup({ respond=happy, secure=true, available=true, pick, openError }={}) {
  const elements=new Map(), storage=new Map(), writes=[], events=new Map();
  const draw=new Proxy({measureText:t=>({width:t.length*12})},{get:(o,k)=>k in o?o[k]:noop,set:(o,k,v)=>(o[k]=v,true)});
  function el(k=''){
    if(elements.has(k))return elements.get(k);
    const node={checked:false,disabled:false,value:k==='baudRate'?'115200':'',style:{},dataset:{},classList:{toggle:noop},clientWidth:640,clientHeight:640,width:640,height:640,getContext:()=>draw,addEventListener:noop,replaceChildren:noop,append:noop,querySelector:()=>({}),click:noop,remove:noop};
    elements.set(k,node);return node;
  }
  let controller, openCount=0, closeCount=0, picked=0, options;
  const port={
    async open(opts){
      openCount++;options=opts;
      if(openError)throw Error(openError);
      this.readable=new ReadableStream({start(c){controller=c}});
      this.writable=new WritableStream({async write(bytes){
        const cmd=new TextDecoder().decode(bytes);writes.push(cmd);
        const reply=await respond(cmd,writes.length);
        // Emula fragmentación real: los datos llegan en múltiples bloques.
        if(reply!=null){const data=new TextEncoder().encode(reply);const split=Math.max(1,Math.floor(data.length/2));controller.enqueue(data.slice(0,split));if(split<data.length)controller.enqueue(data.slice(split));}
      }});
    },
    getInfo(){return {usbVendorId:0x1a86,usbProductId:0x7523}},
    async close(){closeCount++}
  };
  const serial={addEventListener:(type,fn)=>events.set(type,((prev)=>e=>{prev?.(e);fn(e)})(events.get(type))),requestPort:async()=>{picked++;return pick?pick(port):port}};
  const sandbox={document:{getElementById:el,createElement:()=>el(),querySelectorAll:()=>[],addEventListener:noop,body:el('body')},
    window:{devicePixelRatio:1,isSecureContext:secure,addEventListener:noop},navigator:available?{serial}:{},
    localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},TextEncoder,TextDecoder,
    // Reducimos únicamente el timeout de consulta de 3500 ms para pruebas rápidas.
    setInterval,clearInterval,setTimeout:(fn,ms)=>setTimeout(fn,ms===3500?80:ms),clearTimeout,ResizeObserver:class{observe(){}},
    console,Image:class{},Date,Map,Math,JSON,Number,Object,String,requestAnimationFrame:()=>1,cancelAnimationFrame:noop};
  vm.createContext(sandbox);vm.runInContext(src,sandbox);
  const run=s=>vm.runInContext(s,sandbox);
  return {run,el,writes,port,stats:()=>({picked,openCount,closeCount,options}),consent:()=>{el('knownGrbl').checked=true;el('physicalSafe').checked=true},unplug:()=>events.get('disconnect')?.({port}),async close(){if(run('serialPort'))await run('disconnectSerial()')}};
}
async function connected(opts){const s=setup(opts);s.consent();await s.run('connectSerial()');assert.equal(s.run('serialPort!==null'),true);return s}
let n=0;
async function test(name,fn){await fn();n++;console.log('OK · '+name)}
async function until(fn){for(let i=0;i<100;i++){if(fn())return;await delay(2)}throw Error('Tiempo de espera del test')}
(async()=>{
  await test('Contexto no seguro y navegador sin Web Serial: bloquea conexión',async()=>{
    for(const opts of [{secure:false},{available:false}]){const s=setup(opts);s.consent();await s.run('connectSerial()');assert.equal(s.stats().picked,0);assert.equal(s.run('serialAvailable()'),false)}
  });
  await test('No pide puerto sin confirmaciones de seguridad',async()=>{
    const s=setup();await s.run('connectSerial()');assert.equal(s.stats().picked,0);assert.deepEqual(s.writes,[]);
  });
  await test('Cancelación del selector de puertos: vuelve al estado desconectado',async()=>{
    const s=setup({pick:()=>{const e=Error('Cancelado');e.name='NotFoundError';throw e}});s.consent();await s.run('connectSerial()');
    assert.equal(s.run('serialPort'),null);assert.equal(s.run('serialConnecting'),false);assert.deepEqual(s.writes,[]);assert.match(s.el('serialStatus').textContent,/No se seleccionó/);
  });
  await test('Puerto ocupado o inaccesible: no escribe ni queda conectado',async()=>{
    const s=setup({openError:'Puerto ocupado'});s.consent();await s.run('connectSerial()');
    assert.equal(s.stats().openCount,1);assert.equal(s.run('serialPort'),null);assert.deepEqual(s.writes,[]);assert.match(s.el('serialStatus').textContent,/Puerto ocupado/);
  });
  await test('Apertura USB y cierre: nunca emite consultas automáticas',async()=>{
    const s=await connected();await delay(5);
    assert.equal(s.stats().options.baudRate,115200);assert.equal(s.stats().options.dataBits,8);assert.deepEqual(s.writes,[]);assert.equal(s.run('diag.complete'),false);
    await s.close();assert.equal(s.stats().closeCount,1);assert.equal(s.run('serialConsent()'),false);
  });
  await test('Con puerto abierto y consentimiento: bloquea movimientos, emisión y cambios de configuración',async()=>{
    const s=await connected();
    for(const cmd of ['G0 X10','G1 X20','M3 S1000','M4','M5','$H','$X','$32=1','!','~','\x18']){
      await assert.rejects(s.run('serialQuery('+JSON.stringify(cmd)+',"ok")'),/no autorizada/);
    }
    assert.deepEqual(s.writes,[]);await s.close();
  });
  await test('Flujo completo: selector, puerto, fragmentación, cinco consultas permitidas',async()=>{
    const s=await connected();await s.run('readSerial()');assert.deepEqual(s.writes,sequence);
    assert.equal(s.run('diag.complete'),true);assert.equal(s.run('diag.version'),'1.1h.20190825');assert.equal(s.run('diag.settings[130]'),410);assert.equal(s.run('diag.settings[32]'),1);
    await s.close();
  });
  await test('Estado Alarm inicialmente: no consulta firmware ni configuración',async()=>{
    const s=await connected({respond:()=>'<Alarm|MPos:0,0,0>\r\n'});await s.run('readSerial()');
    assert.deepEqual(s.writes,['?']);assert.equal(s.run('serialPort'),null);assert.equal(s.run('diag.complete'),false);
  });
  await test('Firmware diferente de GRBL 1.1: no consulta configuración ni estado modal',async()=>{
    const s=await connected({respond:cmd=>cmd==='$I\n'?'[VER:0.9j:]\r\nok\r\n':happy(cmd)});
    await s.run('readSerial()');assert.deepEqual(s.writes,['?','$I\n']);assert.equal(s.run('serialPort'),null);assert.equal(s.run('diag.complete'),false);
  });
  await test('Configuración inválida: finaliza diagnóstico sin consultar estado modal',async()=>{
    const s=await connected({respond:cmd=>cmd==='$$\n'?'ruido\r\nok\r\n':happy(cmd)});
    await s.run('readSerial()');assert.deepEqual(s.writes,['?','$I\n','$$\n']);assert.equal(s.run('serialPort'),null);assert.equal(s.run('diag.complete'),false);
  });
  await test('Respuesta error de controladora: no intenta reanudar o desbloquear',async()=>{
    const s=await connected({respond:cmd=>cmd==='$I\n'?'error:2\r\n':happy(cmd)});
    await s.run('readSerial()');assert.deepEqual(s.writes,['?','$I\n']);assert.equal(s.run('serialPort'),null);assert.equal(s.run('diag.complete'),false);
  });
  await test('Cambio de estado al finalizar: diagnóstico se invalida y cierra',async()=>{
    const s=await connected({respond:(cmd,n)=>n===5?'<Run|MPos:0,0,0>\r\n':happy(cmd)});
    await s.run('readSerial()');assert.deepEqual(s.writes,sequence);assert.equal(s.run('serialPort'),null);assert.equal(s.run('diag.complete'),false);
  });
  await test('Timeout sin respuesta: cierra, no reintenta ni manda otros comandos',async()=>{
    const s=await connected({respond:()=>null});await s.run('readSerial()');assert.deepEqual(s.writes,['?']);assert.equal(s.run('serialPort'),null);assert.equal(s.run('diag.complete'),false);assert.match(s.el('serialStatus').textContent,/Tiempo de espera/);
  });
  await test('Desconexión USB durante diagnóstico: cierra y no reanuda',async()=>{
    const s=await connected({respond:()=>null});const pending=s.run('readSerial()');
    await until(()=>s.writes.length===1);s.unplug();await pending;await until(()=>s.stats().closeCount===1);
    assert.deepEqual(s.writes,['?']);assert.equal(s.run('serialPort'),null);assert.equal(s.run('diag.complete'),false);
  });
  await test('Retiro de consentimiento durante diagnóstico: cierra y bloquea nuevas consultas',async()=>{
    const s=await connected({respond:()=>null});const pending=s.run('readSerial()');
    await until(()=>s.writes.length===1);s.el('physicalSafe').checked=false;s.el('physicalSafe').onchange();await pending;await until(()=>s.stats().closeCount===1);
    assert.deepEqual(s.writes,['?']);assert.equal(s.run('serialPort'),null);assert.equal(s.run('serialConsent()'),false);
  });
  await test('Retiro del consentimiento durante selector: no abre el puerto',async()=>{
    let resolve;const s=setup({pick:port=>new Promise(r=>{resolve=()=>r(port)})});s.consent();
    const pending=s.run('connectSerial()');await until(()=>typeof resolve==='function');
    s.el('physicalSafe').checked=false;s.el('physicalSafe').onchange();resolve();await pending;
    assert.equal(s.stats().openCount,0);assert.equal(s.run('serialPort'),null);assert.deepEqual(s.writes,[]);
  });
  await test('Estado no Idle durante consulta ampliada: aborta antes de nuevas consultas',async()=>{
    const s=await connected({respond:cmd=>cmd==='$I\n'?'[VER:1.1h.20190825:]\r\n<Run|MPos:0,0,0>\r\nok\r\n':happy(cmd)});
    await s.run('readSerial()');assert.deepEqual(s.writes,['?','$I\n']);assert.equal(s.run('serialPort'),null);assert.equal(s.run('diag.complete'),false);
  });
  function cutter(override=()=>undefined){
    let xy='0,0';
    const s=setup({respond:(cmd,n)=>{
      const alt=override(cmd,n);if(alt!==undefined)return alt;
      if(cmd==='?')return '<Idle|WPos:'+xy+',0|WCO:0,0,0|FS:0,0|Ov:100,100,100>\r\n';
      if(cmd==='$$\n')return '$130=300\n$131=300\n$110=3000\n$111=3000\n$13=0\n$31=0\n$30=1000\n$32=1\nok\n';
      if(cmd==='$N\n')return '$N0=\n$N1=\nok\n';
      if(cmd.startsWith('$'))return happy(cmd);
      if(cmd==='\x18')return null;
      const m=cmd.match(/^G[01] X([\d.]+) Y([\d.]+)/);if(m)xy=m[1]+','+m[2];
      return 'ok\r\n'
    }});
    s.run("directDelay=async()=>{};$('usbDirect').showModal=()=>{$('usbDirect').open=true};$('usbDirect').close=()=>{$('usbDirect').open=false};$('jobCutter').value='twotrees-tts10';$('jobCutter').onchange();project.objects=[];add('rect',{operation:'cut',x:80,y:130,w:20,h:20});jobFields.forEach((id,i)=>$(id).value=[1000,2000,600,20,1,1][i])");
    assert.ok(s.run('prepareJob()'),s.run('JSON.stringify([jobError,jobConfig(),project.objects])'));return s
  }
  async function link(s){
    assert.ok(s.run('openDirect()'));s.el('directSafe').checked=true;await s.run('linkDirect()')
  }
  async function dry(s){
    await link(s);assert.equal(s.run('direct.phase'),'ready');
    s.el('directClear').checked=true;await s.run('runDirect(false)')
  }
  function arm(s){s.el('directConfirm').checked=true;s.el('directName').value='twotrees-tts10'}
  await test('USB directo exige perfil, diseño validado, puerto exclusivo y consentimiento',async()=>{
    const s=cutter();
    assert.equal(s.run("cutterId='';openDirect()"),false);
    assert.equal(s.run("cutterId=project.machineId;jobInput={name:'externo'};openDirect()"),false);
    assert.equal(s.run("jobInput=null;serialPort={};openDirect()"),false);
    assert.ok(s.run('serialPort=null;openDirect()'));await s.run('linkDirect()');
    assert.equal(s.stats().picked,0);assert.deepEqual(s.writes,[])
  });
  await test('USB directo recompila y rechaza un trabajo alterado',async()=>{
    const s=cutter();assert.equal(s.run("jobPrepared.result.code+='G1';openDirect()"),false);
    assert.equal(s.stats().picked,0)
  });
  await test('USB directo no mueve al conectar ni inicia emisión antes del ensayo',async()=>{
    const s=cutter();await link(s);arm(s);await s.run('runDirect(true)');await s.run('runDirect(false)');
    assert.equal(s.run('direct.phase'),'ready');assert.ok(s.writes.every(x=>x==='?'||x.startsWith('$')));
    await s.run('endDirect(direct,"")')
  });
  await test('USB directo recorre a potencia cero y exige identificación exacta',async()=>{
    const s=cutter();await dry(s);assert.equal(s.run('direct.phase'),'tested');
    s.el('directConfirm').checked=true;s.el('directName').value='otra';await s.run('runDirect(true)');
    assert.ok(s.writes.some(x=>x.startsWith('G1 ')));assert.ok(!s.writes.some(x=>/M4|S[1-9]/.test(x)));
    await s.run('endDirect(direct,"")')
  });
  await test('USB directo completa una única ejecución, sincroniza y cierra tras Idle',async()=>{
    const s=cutter();await dry(s);arm(s);await s.run('runDirect(true)');
    assert.equal(s.run('direct.phase'),'closed');assert.equal(s.stats().closeCount,1);
    const i=s.writes.indexOf('M4 S0\n');assert.ok(i>0);
    assert.deepEqual(s.writes.slice(i-2,-2),JSON.parse(s.run('JSON.stringify(jobPrepared.result.lines)')).map(x=>x+'\n'));
    assert.deepEqual(s.writes.slice(-2),['G4 P0.01\n','?']);await s.run('runDirect(true)');
    assert.equal(s.writes.filter(x=>x==='M4 S0\n').length,1)
  });
  for(const [name,cmd,bad] of [
    ['modo láser desactivado','$$\n','$32=0\nok\n'],
    ['controladora en alarma','?','<Alarm|WPos:0,0,0>\n'],
    ['arranque programado','$N\n','$N0=G1\n$N1=\nok\n'],
    ['firmware incompatible','$I\n','[VER:0.9:]\nok\n'],
    ['origen distinto de G54','$G\n','[GC:G55 G21 M5 S0 M9]\nok\n'],
    ['ajustes manuales activos','?','<Idle|WPos:0,0,0|Ov:110,100,100>\n'],
    ['sin respuesta','?',null],
    ['posición incompleta','?','<Idle|WPos:1,,0|WCO:0,0,0|FS:0,0|Ov:100,100,100>\n'],
    ['sin referencia WCO','?','<Idle|WPos:0,0,0|FS:0,0|Ov:100,100,100>\n'],
    ['potencia distinta de cero','?','<Idle|WPos:0,0,0|WCO:0,0,0|FS:0,60|Ov:100,100,100>\n'],
    ['límite activo','?','<Idle|WPos:0,0,0|WCO:0,0,0|FS:0,0|Pn:X|Ov:100,100,100>\n']
  ])await test('USB directo bloquea '+name,async()=>{
    const s=cutter(x=>x===cmd?bad:undefined);await link(s);await until(()=>s.stats().closeCount===1);
    assert.ok(!s.writes.some(x=>/^[GM]/.test(x)))
  });
  await test('USB directo invalida el ensayo si cambian los parámetros',async()=>{
    const s=cutter();await dry(s);arm(s);s.el('jobFeed').value=700;await s.run('runDirect(true)');
    assert.ok(!s.writes.includes('M4 S0\n'));await s.run('endDirect(direct,"")')
  });
  await test('USB directo cancela al recibir error, sin más movimientos ni desbloqueo',async()=>{
    const s=cutter(x=>x.startsWith('G1 ')?'error:20\n':undefined);await dry(s);await until(()=>s.stats().closeCount===1);
    assert.equal(s.writes.filter(x=>x.startsWith('G1 ')).length,1);assert.equal(s.writes.at(-1),'\x18')
  });
  for(const stop of ['botón','desconexión'])await test('USB directo detiene la cola por '+stop,async()=>{
    const s=cutter(x=>x.startsWith('G1 ')?null:undefined);await link(s);s.el('directClear').checked=true;
    const p=s.run('runDirect(false)');await until(()=>s.writes.some(x=>x.startsWith('G1 ')));
    if(stop==='botón')s.el('directStop').onclick();else s.unplug();
    await p;await until(()=>s.stats().closeCount===1);
    assert.equal(s.writes.at(-1),'\x18');assert.equal(s.stats().picked,1)
  });
  await test('USB directo interrumpe ante cambio de referencia entre ensayo y emisión',async()=>{
    let changed=false;
    const s=cutter(x=>changed&&x==='?'?'<Idle|WPos:80,170,0|WCO:1,0,0|FS:0,0|Ov:100,100,100>\n':undefined);
    await dry(s);arm(s);changed=true;await s.run('runDirect(true)');
    await until(()=>s.stats().closeCount===1);assert.ok(!s.writes.includes('M4 S0\n'))
  });
  await test('USB directo invalida la confirmación si el cabezal se desplazó',async()=>{
    let moved=false;
    const s=cutter(x=>moved&&x==='?'?'<Idle|WPos:5,5,0|WCO:0,0,0|FS:0,0|Ov:100,100,100>\n':undefined);
    await dry(s);arm(s);moved=true;await s.run('runDirect(true)');
    assert.equal(s.stats().closeCount,1);assert.ok(!s.writes.includes('M4 S0\n'))
  });
  await test('USB directo no continúa frente a alarma durante el trabajo autorizado',async()=>{
    const s=cutter(x=>/^G1 .* S[1-9]/.test(x)?'ALARM:1\n':undefined);
    await dry(s);arm(s);await s.run('runDirect(true)');await until(()=>s.stats().closeCount===1);
    assert.equal(s.writes.filter(x=>/^G1 .* S[1-9]/.test(x)).length,1);assert.equal(s.writes.at(-1),'\x18')
  });
  await test('USB directo verifica el estado mientras espera el acuse de un bloque',async()=>{
    let waiting=false;
    const s=cutter(x=>{
      if(x.startsWith('G1 ')){waiting=true;return null}
      if(waiting&&x==='?')return '<Door:0|WPos:0,0,0|FS:0,0>\n'
    });
    await dry(s);await until(()=>s.stats().closeCount===1);
    assert.deepEqual(s.writes.slice(-2),['?','\x18'])
  });
  await test('USB directo no informa fin si falta reposo tras el drenaje del planificador',async()=>{
    let drain=false;
    const s=cutter(x=>{
      if(x==='G4 P0.01\n')drain=true;
      if(drain&&x==='?')return '<Run|WPos:80,170,0|FS:0,0>\n'
    });
    await dry(s);assert.equal(s.run('direct.phase'),'closed');assert.equal(s.writes.at(-1),'\x18')
  });
  const validSettings='$130=300\n$131=300\n$110=3000\n$111=3000\n$13=0\n$31=0\n$30=1000\n$32=1\nok\n';
  for(const [name,cmd,bad] of [
    ['velocidad máxima insuficiente','$$\n',validSettings.replace('$110=3000','$110=100')],
    ['potencia máxima diferente','$$\n',validSettings.replace('$30=1000','$30=900')],
    ['recorrido distinto del perfil','$$\n',validSettings.replace('$131=300','$131=299')],
    ['unidades incompatibles','$$\n',validSettings.replace('$13=0','$13=1')],
    ['configuración duplicada','$$\n','$32=0\n'+validSettings],
    ['estado modal duplicado','$G\n','[GC:G55 G21 M5 M9 S0]\n'+happy('$G\n')],
    ['modos incompatibles simultáneos','$G\n','[GC:G54 G21 M5 M03 M9 S0]\nok\n'],
    ['identificación de firmware mal formada','$I\n','[VER:1.1invalido:]\nok\n'],
    ['firmware ambiguo','$I\n','[VER:0.9:]\n'+happy('$I\n')],
    ['dos estados de avance','?','<Idle|WPos:0,0,0|WCO:0,0,0|FS:2,0|FS:0,0|Ov:100,100,100>\n'],
    ['potencia ausente','?','<Idle|WPos:0,0,0|WCO:0,0,0|FS:0,|Ov:100,100,100>\n'],
    ['posición fuera de la mesa','?','<Idle|WPos:301,0,0|WCO:0,0,0|FS:0,0|Ov:100,100,100>\n']
  ])await test('Banco USB · rechaza '+name,async()=>{
    const s=cutter(x=>x===cmd?bad:undefined);await link(s);
    await until(()=>s.stats().closeCount===1);assert.ok(!s.writes.some(v=>/^[GM]/.test(v)))
  });
  for(const when of ['antes','durante','tras la verificación'])await test('Banco USB · autorización vencida '+when,async()=>{
    let expire=false;
    const s=cutter(x=>{
      if(expire&&((when==='durante'&&x==='$I\n')||(when==='tras la verificación'&&x==='G21 G90 G17 G94\n')))s.run('direct.testedAt-=121000')
    });
    await dry(s);arm(s);expire=true;
    if(when==='antes')s.run('direct.testedAt-=121000');
    await s.run('runDirect(true)');await until(()=>s.stats().closeCount===1);
    assert.ok(!s.writes.includes('M4 S0\n'));assert.equal(s.stats().picked,1)
  });
  await test('Banco USB · MPos y WCO intermitente producen posición de trabajo coherente',async()=>{
    let i=0;
    const s=cutter(x=>x==='?'?++i===1?'<Idle|MPos:-290,-280,0|WCO:-300,-300,0|FS:0,0>\n':'<Idle|MPos:-290,-280,0|FS:0,0|Ov:100,100,100>\n':undefined);
    await link(s);assert.equal(s.run('direct.phase'),'ready');assert.equal(s.run('direct.xy.join()'),'10,20,0');
    await s.run('closeDirect()');assert.equal(s.stats().closeCount,1)
  });
  await test('Banco USB · ocultar el documento invalida la sesión sin reanudar',async()=>{
    const s=cutter();await link(s);s.run('document.hidden=true;abortDirect()');
    await until(()=>s.stats().closeCount===1);s.run('document.hidden=false');await s.run('runDirect(false)');
    assert.ok(!s.writes.some(x=>/^[GM]/.test(x)));assert.equal(s.stats().picked,1)
  });
  await test('Ficha USB · perfil real y diagnóstico completo sin órdenes adicionales',async()=>{
    const s=await connected({respond:x=>x==='$$\n'?validSettings:happy(x)});
    s.run("selectProfile('twotrees-tts10',false)");await s.run('readSerial()');
    assert.equal(s.run('usbRecord.summary'),'Sin diferencias en los datos comparados');
    const txt=s.run("usbRecordLines(usbRecord).join(' ')");
    assert.doesNotMatch(txt,/vendorId|productId|twotrees|TTS-10|1a86|7523|\[VER:|←|→/i);
    assert.match(txt,/ni autoriza la emisión/);await s.close();
    s.run("selectProfile('virtual',false)");assert.equal(s.run("usbRecordLines(usbRecord).join(' ')"),txt);
    assert.deepEqual(s.writes,sequence);assert.equal(s.run('direct'),null)
  });
  await test('Ficha USB · perfil virtual no permite concluir compatibilidad',async()=>{
    const s=await connected();await s.run('readSerial()');
    assert.equal(s.run('usbRecord.real'),false);assert.match(s.run('usbRecord.summary'),/real/);await s.close()
  });
  await test('Ficha USB · falta de límites y alarma quedan pendientes',async()=>{
    for(const respond of [happy,()=>'<Alarm|MPos:0,0,0>\n']){
      const s=await connected({respond});s.run("selectProfile('twotrees-tts10',false)");await s.run('readSerial()');
      assert.equal(s.run('usbRecord.summary'),'Revisión pendiente');
      assert.ok(s.run("usbRecord.rows.some(x=>x.status==='Sin datos')"));await s.close()
    }
  });
  await test('Ficha USB · datos duplicados no quedan marcados como válidos',async()=>{
    const s=await connected({respond:x=>x==='$$\n'?'$32=0\n'+validSettings:happy(x)});
    s.run("selectProfile('twotrees-tts10',false)");await s.run('readSerial()');
    assert.equal(s.stats().closeCount,1);assert.equal(s.run('usbRecord.complete'),false);assert.equal(s.run('usbRecord.summary'),'Revisión pendiente');await s.close()
  });
  await test('Ficha USB · una nueva conexión borra los datos de la anterior',async()=>{
    const s=await connected();await s.run('readSerial()');await s.close();s.consent();await s.run('connectSerial()');
    assert.equal(s.run('usbRecord'),null);assert.ok(s.el('usbRecordExport').disabled);await s.close()
  });
  console.log('TOTAL: '+n+' pruebas de conexión Web Serial simulada aprobadas; sin hardware físico.');
})().catch(e=>{console.error(e);process.exitCode=1});
