'use strict';
const {app,BrowserWindow,session,protocol,dialog,shell}=require('electron');
const fs=require('node:fs/promises');
const path=require('node:path');
const policy=require('./policy.cjs');

protocol.registerSchemesAsPrivileged([{scheme:'trazar',privileges:{standard:true,secure:true,supportFetchAPI:true}}]);
const isSelfTest=process.argv.includes('--self-test');
let win=null,choosing=null;
const ownWindow=wc=>!!win&&!win.isDestroyed()&&wc===win.webContents&&!wc.isDestroyed();
const pageOf=wc=>ownWindow(wc)?wc.getURL():'';
async function chooseLocale(wc){
  if(!policy.trustedPage(pageOf(wc)))return 'es-AR';
  try{return await wc.executeJavaScript('document.documentElement.lang')}catch{return 'es-AR'}
}
function setupSession(ses){
  ses.protocol.handle('trazar',async request=>{
    if(request.method!=='GET'||!policy.trustedPage(request.url))return new Response('No disponible',{status:404});
    const content=await fs.readFile(path.join(app.getAppPath(),'dist','index.html'),'utf8');
    return new Response(content,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
  });
  ses.setPermissionCheckHandler((wc,permission,requestingOrigin,details)=>policy.serialPermission({
    permission,requestingOrigin,currentUrl:pageOf(wc),ownWindow:ownWindow(wc),isMainFrame:details?.isMainFrame
  }));
  ses.setPermissionRequestHandler((wc,permission,callback,details)=>callback(policy.serialPermission({
    permission,requestingOrigin:details?.requestingUrl||details?.securityOrigin||pageOf(wc),
    currentUrl:pageOf(wc),ownWindow:ownWindow(wc),isMainFrame:details?.isMainFrame
  })));
  // Electron conserva únicamente en memoria los permisos de dispositivos seleccionados explícitamente.
  // No se define setDevicePermissionHandler ni se llama getPorts para preautorizar dispositivos.
  ses.on('select-serial-port',(event,portList,wc,callback)=>{
    event.preventDefault();
    if(isSelfTest||!ownWindow(wc)||!policy.trustedPage(pageOf(wc))||choosing){callback('');return}
    const pending={wc,available:new Set(policy.portChoices(portList).map(p=>p.id))};choosing=pending;
    const finish=id=>{if(choosing===pending)choosing=null;try{callback(id||'')}catch{}};
    (async()=>{
      const locale=await chooseLocale(wc);
      if(!ownWindow(wc)||!policy.trustedPage(pageOf(wc))){finish('');return}
      const selected=await policy.chooseSerialPort(portList,{
        locale,show:opts=>dialog.showMessageBox(win,opts),
        available:id=>choosing===pending&&ownWindow(wc)&&policy.trustedPage(pageOf(wc))&&pending.available.has(id)
      });
      finish(selected);
    })().catch(()=>finish(''));
  });
  ses.on('serial-port-removed',(_event,port,wc)=>{if(choosing&&choosing.wc===wc)choosing.available.delete(port.portId)});
}
async function runSelfTest(){
  // El test nunca pide permiso de puerto y no conecta hardware: valida la app empaquetada.
  const res=await win.webContents.executeJavaScript(`(() => {
    const original=snap(),beforeRevision=revision;
    const codes=[...document.getElementById('languageSelect').options].map(o=>o.value);
    const originalLanguage=document.documentElement.lang;
    const expected=['es-AR','en','pt-BR','fr','hi'];
    const translations=[],warnings=new Set();
    document.getElementById('saveBaseline').click();
    const baselineSaved=!!reviewBaseline(designReport());
    for(const code of expected){
      updateLanguage(code,false);
      const warning=tr('Ejecución física deshabilitada.');
      if(reviewText().includes(warning)&&reviewText().includes(tr('Referencia → actual')))warnings.add(warning)
    }
    const reviewVerified=baselineSaved&&warnings.size===expected.length;
    for(const code of expected){updateLanguage(code,false);translations.push(document.getElementById('stageTitle').textContent)}
    updateLanguage('es-AR',false);
    document.getElementById('sendToTrazar').click();
    const jobModalOpened=document.getElementById('jobModal').open===true;
    for(const [id,v] of [['jobSMax',1000],['jobMaxFeed',1000],['jobFeed',100],['jobPower',1],['jobPasses',1],['jobResolution',1]])document.getElementById(id).value=v;
    const generated=prepareJob();
    const jobValidation=generated&&jobPrepared.result.lines.length>5&&!document.getElementById('jobExport').disabled&&document.getElementById('jobPhysical').disabled;
    const safeSvgValid=safeSvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>').ratio===1;
    let svgRejected=false;try{safeSvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><script>alert(1)</script></svg>')}catch{svgRejected=true}
    closeJob();
    return {reviewVerified,jobModalOpened,jobValidation,safeSvgValid,svgRejected,title:document.title,edition:document.getElementById('editionLabel').textContent,secureContext:window.isSecureContext,webSerial:!!navigator.serial,originalLanguage,codes,translations,projectUnchanged:original===snap(),revisionUnchanged:beforeRevision===revision,usbDisconnected:serialPort===null,queryWhitelist:Object.keys(queryCommands).sort()};
  })()`);
  const ok=res.reviewVerified&&res.jobModalOpened&&res.jobValidation&&res.safeSvgValid&&res.svgRejected&&res.title.includes('TRAZAR STUDIO')&&res.edition.includes('Windows')&&res.secureContext===true&&res.webSerial===true&&res.originalLanguage==='es-AR'&&JSON.stringify(res.codes)===JSON.stringify(['es-AR','en','pt-BR','fr','hi'])&&new Set(res.translations).size===5&&res.projectUnchanged&&res.revisionUnchanged&&res.usbDisconnected&&JSON.stringify(res.queryWhitelist)===JSON.stringify(['$$','$G','$I','?'].sort());
  await writeReport({...res,ok,hardwareTested:false});
  if(!ok)throw Error('La prueba de arranque del escritorio no pasó.');
}
async function writeReport(report){
  const output=process.env.TRAZAR_SELFTEST_REPORT;
  if(isSelfTest&&output)await fs.writeFile(path.resolve(output),JSON.stringify(report,null,2),'utf8');
}
async function launch(){
  // El modo de autoprueba usa una partición en memoria y no afecta preferencias reales.
  const ses=session.fromPartition(isSelfTest?'trazar-selftest':'persist:trazar-studio');
  setupSession(ses);
  win=new BrowserWindow({show:!isSelfTest,width:1440,height:900,minWidth:760,minHeight:580,backgroundColor:'#10141b',title:'TRAZAR STUDIO',webPreferences:{session:ses,contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true,allowRunningInsecureContent:false}});
  win.removeMenu();
  win.webContents.setWindowOpenHandler(({url})=>{
    if(!isSelfTest&&policy.mayOpenExternal(url))shell.openExternal(url).catch(()=>{});
    return {action:'deny'};
  });
  win.webContents.on('will-navigate',(event,url)=>{if(!policy.trustedPage(event.url||url))event.preventDefault()});
  win.webContents.on('will-frame-navigate',event=>{if(!event.isMainFrame||!policy.trustedPage(event.url))event.preventDefault()});
  win.on('closed',()=>{win=null});
  await win.loadURL(policy.APP_URL);
  if(isSelfTest){await runSelfTest();app.exit(0)}
}
app.whenReady().then(launch).catch(async error=>{
  console.error(error);
  if(isSelfTest){try{await writeReport({ok:false,error:String(error.message),hardwareTested:false})}catch{};app.exit(1)}
  else{dialog.showErrorBox('TRAZAR STUDIO','No se pudo iniciar la aplicación.');app.quit()}
});
app.on('window-all-closed',()=>app.quit());
