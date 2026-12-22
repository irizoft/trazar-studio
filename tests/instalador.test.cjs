'use strict';
const assert=require('node:assert/strict');
const {patchSpanishMessages,validateConfig}=require('../tools/nsis-es.cjs');
const pkg=require('../package.json');
let n=0;
function test(label,fn){fn();n++;console.log('OK · '+label)}
test('NSIS usa únicamente español internacional; no fuerza el fallback inglés',()=>{assert.doesNotThrow(()=>validateConfig(pkg))});
test('Rechaza el ajuste que producía el instalador en inglés',()=>{const copy=JSON.parse(JSON.stringify(pkg));copy.build.nsis.multiLanguageInstaller=false;assert.throws(()=>validateConfig(copy))});
test('Completa únicamente appClosing sin modificar la lógica ni otros idiomas',()=>{
 const source='appRunning:\n  es: Ejecutando\nappClosing:\n  en: "Closing running ${PRODUCT_NAME}..."\n  fr: "Fermeture"\nnextMessage:\n  en: Hi\n';
 const result=patchSpanishMessages(source);
 assert.ok(result.includes('  es: "Cerrando ${PRODUCT_NAME}, espera un momento..."'));assert.equal(result.replace('  es: "Cerrando ${PRODUCT_NAME}, espera un momento..."\n',''),source);
 assert.equal(patchSpanishMessages(result),result);
});
test('No sustituye una traducción ya existente y falla si la plantilla cambia',()=>{
 const source='appClosing:\n  en: Closing\n  es: Cerrando\n';assert.equal(patchSpanishMessages(source),source);assert.throws(()=>patchSpanishMessages('otro:\n  en: Hi'));
});
console.log('TOTAL: '+n+' pruebas de configuración y traducción NSIS aprobadas.');
