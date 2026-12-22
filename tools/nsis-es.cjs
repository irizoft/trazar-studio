'use strict';
// electron-builder 26.18.0 contiene la localización es para asistente,
// pero omite una traducción de mensajes base. Se completa antes de compilar.
// No cambia la lógica del instalador ni los mecanismos de seguridad.
const fs=require('node:fs'),path=require('node:path');
function patchSpanishMessages(source){
  const lines=source.replace(/\r\n/g,'\n').split('\n');
  const start=lines.findIndex(line=>line==='appClosing:');
  if(start<0)throw Error('No se encontró el mensaje appClosing de NSIS; revisar versión.');
  let end=start+1;while(end<lines.length&&!/^[A-Za-z][\w-]*:/.test(lines[end]))end++;
  const body=lines.slice(start+1,end);
  if(!body.some(line=>/^  en:/.test(line)))throw Error('Plantilla NSIS inesperada.');
  if(body.some(line=>/^  es:/.test(line)))return source;
  const idx=start+1+body.findIndex(line=>/^  en:/.test(line))+1;
  lines.splice(idx,0,'  es: "Cerrando ${PRODUCT_NAME}, espera un momento..."');
  return lines.join('\n');
}
function validateConfig(pkg){
  const nsis=pkg.build?.nsis;
  if(!nsis||nsis.multiLanguageInstaller!==true||nsis.language!=='3082'||nsis.displayLanguageSelector!==false||JSON.stringify(nsis.installerLanguages)!=='["es_ES"]')throw Error('Configuración NSIS incompatible con el instalador en español.');
}
if(require.main===module){
  const root=path.resolve(__dirname,'..');
  const pkg=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));validateConfig(pkg);
  const lib=path.dirname(require.resolve('app-builder-lib/package.json',{paths:[root]}));
  const installed=JSON.parse(fs.readFileSync(path.join(lib,'package.json'),'utf8'));
  if(installed.version!==pkg.devDependencies['electron-builder'])throw Error('Versión de plantilla NSIS distinta de la fijada; revisar traducciones.');
  const file=path.join(lib,'templates','nsis','messages.yml');
  const original=fs.readFileSync(file,'utf8');
  const revised=patchSpanishMessages(original);
  if(original!==revised)fs.writeFileSync(file,revised,'utf8');
  console.log('Plantilla NSIS: español internacional (3082) como único idioma.');
}
module.exports={patchSpanishMessages,validateConfig};
