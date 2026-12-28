'use strict';
// Comprobación adicional con una imagen sintética en un origen local vacío.
const fs=require('node:fs'),http=require('node:http'),path=require('node:path');
async function checkMaterials(){
 const report=document.createElement('pre');document.body.prepend(report);
 function ok(condition,caption){if(!condition)throw Error(caption);report.textContent+='OK · '+caption+'\n'}
 try{
  if(localStorage.getItem(materialStore)!==null)throw Error('Se requiere un origen de prueba vacío');
  const c=document.createElement('canvas');c.width=960;c.height=640;
  const ctx=c.getContext('2d');ctx.fillStyle='#946631';ctx.fillRect(0,0,960,640);
  const file=new File([await new Promise(resolve=>c.toBlob(resolve,'image/png'))],'muestra.png',{type:'image/png'});
  materialOpen();materialField('name').value='Muestra';await materialFile({files:[file]},true);
  ok(materialPhoto.startsWith('data:image/jpeg;base64,'),'Conversión de PNG a miniatura JPEG');
  const image=new Image();image.src=materialPhoto;await image.decode();
  ok(image.naturalWidth===480&&image.naturalHeight===320,'Miniatura proporcional de 480 × 320');
  materialSave();const raw=materialRaw;
  ok(materialRows[0].photo===materialPhoto,'Guardado local con foto');
  materialPersist([]);const backup=new File([raw],'materiales.json',{type:'application/json'});
  await materialFile({files:[backup]},false);await materialFile({files:[backup]},false);
  ok(materialRows.length===1&&materialRaw===raw,'Restauración sin duplicación');
  const bad=JSON.parse(raw);bad.records[0].photo='data:image/jpeg;base64,/9j/AAAA';
  await materialFile({files:[new File([JSON.stringify(bad)],'mala.json')]},false);
  ok(materialRaw===raw&&$('matMessage').textContent===tr(materialErrors.file),'Rechazo de imagen dañada sin alterar los datos');
  ok($('jobPhysical').disabled&&serialPort===null,'Sin conexión física');
  $('materialDialog').close();document.title='Biblioteca verificada'
 }catch(e){$('materialDialog').close();report.textContent+='ERROR · '+e.message}
}
const html=fs.readFileSync(path.join(__dirname,'../dist/index.html'),'utf8').replace('</body>',()=>'<script>('+checkMaterials.toString()+')()</script></body>');
const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html)});
server.listen(0,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'/'));
