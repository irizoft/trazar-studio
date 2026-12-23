'use strict';
// Prueba opcional en navegador. Solo sirve el editor con los dos ejemplos locales en memoria.
const fs=require('node:fs'),http=require('node:http'),path=require('node:path');
function comprobar(ejemplos){
 const report=document.createElement('pre');
 document.body.prepend(report);
 const ok=(condition,msg)=>{if(!condition)throw Error(msg);report.textContent+='OK · '+msg+'\n'};
 async function load(name){
  const file=new File([ejemplos[name]],name);
  await $('vectorFile').onchange({target:{files:[file]}});
  ok($('vectorDialog').open&&!$('vectorApply').disabled&&$('vectorStats').textContent.startsWith('50 × 30 mm'),name+' · 50 × 30 mm')
 }
 async function test(){
  const before=snap();
  await load('curvas.svg');
  $('vectorScale').value=200;previewVectors();
  ok($('vectorStats').textContent.startsWith('100 × 60 mm'),'Escala al 200 %');
  $('vectorApply').click();
  ok(members(current()).length===2&&current().w===100,'Dos contornos agrupados');
  undo();ok(snap()===before,'Deshacer importación');
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  await load('placa.dxf');$('vectorApply').click();
  ok(current().closed&&current().nodes.length===4,'DXF de cuatro nodos');
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  $('editNodes').click();$('nodeAdd').click();$('vectorApply').click();
  ok(current().nodes.length===5&&validate(portableProject()).objects.at(-1).nodes.length===5,'Edición y reapertura v6');
  ok($('jobPhysical').disabled&&serialPort===null,'Ejecución física bloqueada');
  document.title='Pruebas vectoriales aprobadas'
 }
 test().catch(e=>{report.textContent+='ERROR · '+e.message;document.title='Error de prueba vectorial'})
}
const ejemplos=Object.fromEntries(['curvas.svg','placa.dxf'].map(name=>[name,fs.readFileSync(path.join(__dirname,'ejemplos',name),'utf8')]));
const html=fs.readFileSync(path.join(__dirname,'../dist/index.html'),'utf8');
const script='<script>('+comprobar.toString()+')('+JSON.stringify(ejemplos).replaceAll('<','\\u003c')+')</script>';
http.createServer((req,res)=>{
 res.setHeader('Content-Type','text/html; charset=utf-8');
 res.end(html.replace('</body>',()=>script+'</body>'))
}).listen(4185,'127.0.0.1',()=>console.log('http://127.0.0.1:4185/'));
