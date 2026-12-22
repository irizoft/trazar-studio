'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const yaml=fs.readFileSync(path.join(__dirname,'../.github/workflows/windows-release.yml'),'utf8').replace(/\r\n/g,'\n');
const [build,publish]=yaml.split('\n  publicar:\n');
let count=0;
function test(name,fn){fn();count++;console.log('OK · '+name)}
test('Solo el trabajo de publicación obtiene escritura tras compilar',()=>{
 assert.match(build,/\npermissions:\n  contents: read\n/);
 assert.doesNotMatch(build,/contents: write|gh release create/);
 assert.match(publish,/^    needs: compilar\n    if: >-\n/);
 assert.match(publish,/\n    permissions:\n      contents: write\n/);
 assert.equal(yaml.match(/gh release create/g)?.length,1);
});
test('La aprobación es opcional al compilar y está desmarcada por defecto',()=>{
 assert.match(build,/workflow_dispatch:\n    inputs:\n      aprobar:\n        description: .+\n        type: boolean\n        required: true\n        default: false\n/);
});
test('La condición completa exige al titular, ejecución nueva, versión y SHA de main',()=>{
 const guard=publish.match(/    if: >-\n((?:      .+\n)+)    runs-on:/)[1];
 assert.deepEqual(guard.trim().split(/\s+&&\s+/).sort(),[
  "github.event_name == 'workflow_dispatch'", "github.repository == 'irizoft/trazar-studio'",
  "github.ref == 'refs/heads/main'", "github.actor_id == '372417250'",
  "github.actor == 'irizoft'", "github.triggering_actor == 'irizoft'",
  "github.run_attempt == '1'", "needs.compilar.result == 'success'",
  'inputs.aprobar == true','inputs.version == needs.compilar.outputs.version','inputs.revision == github.sha'
 ].sort());
});
test('Se comprueban integridad, etiquetas y publicaciones antes de crear la preliminar',()=>{
 const before=publish.split('gh release create')[0];
 for(const check of ['set -euo pipefail','sha256sum -c SHA256SUMS.txt','git/matching-refs/tags/$tag','gh api --paginate','grep -Fxq "refs/tags/$tag"','grep -Fxq "$tag"'])assert.ok(before.includes(check),check);
 assert.match(publish,/gh release create .+--target "\$GITHUB_SHA".+--prerelease/);
});
console.log('TOTAL: '+count+' pruebas de configuración de publicación aprobadas; sin publicar.');
