'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),file=path.join(root,'dist','index.html');
let html=fs.readFileSync(file,'utf8');
for(const name of ['fabricacion','trabajos-ui']){
 const start='// BEGIN '+name+' (generated)',end='// END '+name+' (generated)';
 const a=html.indexOf(start),b=html.indexOf(end);
 if(a<0||b<a)throw Error('Missing embed markers: '+name);
 const source=fs.readFileSync(path.join(root,'src',name+'.js'),'utf8').trimEnd();
 html=html.slice(0,a+start.length)+'\n'+source+'\n'+html.slice(b);
}
if(process.argv.includes('--check')){if(html!==fs.readFileSync(file,'utf8'))throw Error('dist/index.html no coincide con las fuentes')}
else fs.writeFileSync(file,html);
