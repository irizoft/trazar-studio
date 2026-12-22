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
  const serial={addEventListener:(type,fn)=>events.set(type,fn),requestPort:async()=>{picked++;return pick?pick(port):port}};
  const sandbox={document:{getElementById:el,createElement:()=>el(),querySelectorAll:()=>[],addEventListener:noop,body:el('body')},
    window:{devicePixelRatio:1,isSecureContext:secure,addEventListener:noop},navigator:available?{serial}:{},
    localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},TextEncoder,TextDecoder,
    // Reducimos únicamente el timeout de consulta de 3500 ms para pruebas rápidas.
    setTimeout:(fn,ms)=>setTimeout(fn,ms===3500?80:ms),clearTimeout,ResizeObserver:class{observe(){}},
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
  console.log('TOTAL: '+n+' pruebas de conexión Web Serial simulada aprobadas; sin hardware físico.');
})().catch(e=>{console.error(e);process.exitCode=1});
