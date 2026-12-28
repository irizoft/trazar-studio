'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),file=path.join(root,'dist','index.html');
const readText=p=>fs.readFileSync(p,'utf8').replace(/\r\n/g,'\n');
let html=readText(file);
for(const name of ['validacion-usb','fabricacion','trabajos-ui','usb-directo','mesa','capas','vectores','vectores-ui','simulacion','smartcheck','materiales','inicio','distribucion','codigos','lotes','maquinas','plantillas']){
 const start='// BEGIN '+name+' (generated)',end='// END '+name+' (generated)';
 const a=html.indexOf(start),b=html.indexOf(end);
 if(a<0||b<a)throw Error('Missing embed markers: '+name);
 const source=readText(path.join(root,'src',name+'.js')).trimEnd();
 html=html.slice(0,a+start.length)+'\n'+source+'\n'+html.slice(b);
}
if(process.argv.includes('--check')){if(html!==readText(file))throw Error('dist/index.html no coincide con las fuentes')}
else fs.writeFileSync(file,html);
