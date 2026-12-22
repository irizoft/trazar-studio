'use strict';
// Política de permisos y selector serial nativo con diálogo simulado. No se abre hardware.
const assert=require('node:assert/strict');
const {trustedOrigin,trustedPage,serialPermission,mayOpenExternal,portChoices,chooseSerialPort,languageText}=require('../desktop/policy.cjs');
let n=0;async function test(name,fn){await fn();n++;console.log('OK · '+name)}
const ports=[{portId:'p1',portName:'COM3',displayName:'USB Serial',serialNumber:'NO MOSTRAR'}, {portId:'p2',portName:'COM8',displayName:'Controladora'}];
(async()=>{
 await test('Origen exclusivo de aplicación local; rechaza web, archivo y origen falsificado',()=>{
  assert.equal(trustedPage('trazar://studio/index.html'),true);assert.equal(trustedOrigin('trazar://studio'),true);
  for(const v of ['https://irizoft.github.io/trazar-studio/','file:///C:/malicioso.html','trazar://studio.evil/index.html','trazar://otro/index.html','trazar://studio:12/index.html','trazar://user@studio/index.html','trazar://studio/secreto','trazar://studio/index.html?x=1'])assert.equal(trustedPage(v),false,v);
 });
 await test('Permisos: solo serial y ventana principal propia con origen verificado',()=>{
  const b={permission:'serial',requestingOrigin:'trazar://studio',currentUrl:'trazar://studio/index.html',ownWindow:true,isMainFrame:true};
  assert.equal(serialPermission(b),true);
  for(const changed of [{permission:'usb'},{permission:'camera'},{permission:'hid'},{permission:'geolocation'},{ownWindow:false},{isMainFrame:false},{requestingOrigin:'https://example.com'},{currentUrl:'https://example.com'}])assert.equal(serialPermission({...b,...changed}),false);
 });
 await test('Los enlaces externos solo pueden abrir fichas oficiales conocidas y la política de firma',()=>{
  assert.equal(mayOpenExternal('https://eu.sculpfun.com/products/sculpfun-s9-laser-engraver'),true);
  assert.equal(mayOpenExternal('https://irizoft.github.io/trazar-studio/docs/firmas.html'),true);
  for(const v of ['https://irizoft.github.io/trazar-studio/docs/firmas.html?url=evil','https://irizoft.github.io.evil.test/trazar-studio/docs/firmas.html','file:///C:/Windows/notepad.exe','https://sculpfun.com.evil.test/','https://eu.sculpfun.com/otro','javascript:alert(1)','ms-settings:'])assert.equal(mayOpenExternal(v),false);
 });
 await test('Etiquetas de puertos no incluyen números de serie ni caracteres de control',()=>{
  const c=portChoices([...ports,{portId:'p1',portName:'COM9'},{portId:'p3',portName:'COM\u202e3',displayName:'USB\nSerial'}, {portId:'invalid'}]);
  assert.equal(c.length,3);assert.ok(!JSON.stringify(c).includes('NO MOSTRAR'));assert.ok(!JSON.stringify(c).includes('\u202e'));
 });
 await test('Aun con un solo puerto, Cancelar es predeterminado y no hay selección automática',async()=>{
  const selected=await chooseSerialPort([ports[0]],{show:async opts=>{assert.equal(opts.defaultId,opts.cancelId);assert.equal(opts.buttons.at(-1),'Cancelar');return {response:opts.cancelId}}});assert.equal(selected,'');
 });
 await test('Se devuelve exclusivamente el puerto elegido por el usuario',async()=>{
  assert.equal(await chooseSerialPort(ports,{show:async()=>({response:1})}),'p2');
 });
 await test('Un puerto retirado mientras el diálogo estaba abierto no es autorizado',async()=>{
  assert.equal(await chooseSerialPort(ports,{show:async()=>({response:1}),available:id=>id!=='p2'}),'');
 });
 await test('Ningún puerto disponible produce aviso sin autorización',async()=>{
  assert.equal(await chooseSerialPort([],{show:async opts=>{assert.match(opts.message,/No se encontraron/);return {response:0}}}),'');
 });
 await test('El selector nativo ofrece paginación sin autorizar por defecto',async()=>{
  const many=Array.from({length:8},(_,i)=>({portId:'P'+i,portName:'COM'+i}));let count=0;
  const selected=await chooseSerialPort(many,{show:async opts=>{assert.equal(opts.defaultId,opts.cancelId);return {response:count++===0?6:1}}});assert.equal(selected,'P7');
 });
 await test('Diálogo de selección en cinco idiomas con castellano como alternativa segura',()=>{
  assert.equal(languageText('xx').cancel,'Cancelar');assert.equal(languageText('en').cancel,'Cancel');assert.equal(languageText('fr').cancel,'Annuler');assert.equal(languageText('hi').cancel,'रद्द करें');assert.equal(languageText('pt-BR').cancel,'Cancelar');
 });
 console.log('TOTAL: '+n+' pruebas de escritorio aprobadas; no se abrió ningún puerto.');
})().catch(e=>{console.error(e);process.exitCode=1});
