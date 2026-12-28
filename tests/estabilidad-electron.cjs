'use strict';
// Ensayo repetible del lienzo real con reloj de animación simulado y sin dispositivos.
const {app,BrowserWindow}=require('electron'),fs=require('node:fs'),path=require('node:path');
const dir=path.resolve(__dirname,'../.tmp/estabilidad');
fs.mkdirSync(dir,{recursive:true});
app.setPath('userData',dir);
const out=x=>fs.writeFileSync(path.join(dir,'resultado.json'),JSON.stringify(x,null,2));
app.whenReady().then(async()=>{
 const w=new BrowserWindow({show:false,width:1366,height:768,webPreferences:{partition:"estabilidad",sandbox:true,contextIsolation:true,nodeIntegration:false}});
 const wc=w.webContents;wc.session.setPermissionCheckHandler(()=>false);wc.session.setPermissionRequestHandler((_,p,cb)=>cb(false));
 await w.loadFile(path.resolve(__dirname,'../dist/index.html'));
 out(await wc.executeJavaScript(`(async()=>{
 $('startlaser').click();add('rect',{x:100,y:150,w:40,h:20});add('ellipse',{x:160,y:160,w:30,h:20});
 const before=snap(),langs=new Set(),stats={finished:0,cancelled:0};
 const requireState=(x,v)=>{if(!x)throw Error(v)};
 let i=0;const frames=new Map();
 window.requestAnimationFrame=fn=>{frames.set(++i,fn);return i};
 window.cancelAnimationFrame=id=>frames.delete(id);
 const tick=t=>{const batch=[...frames.values()];frames.clear();for(const f of batch)f(t)};
 const pixels=()=>ctx.getImageData(0,0,canvas.width,canvas.height).data;
 for(let cycle=0;cycle<50;cycle++){
  setMode('design');virtual={connected:true,homed:true,alarm:false,obstacle:false,focus:true,protection:true};
  lowResource=cycle%2===0;setMode('check');requireState(requestFrame(),'frame');
  for(let t=0;t<2500;t+=100)tick(t);
  requireState(approveJob()&&startRun(),'start');
  tick(0);tick(100);tick(200);requireState(pauseOrContinue(),'pause');
  const dist=running.distance;updateLanguage(SUPPORTED_LANGUAGES[cycle%5],false);langs.add(language);
  requireState(running.distance===dist&&running.state==='paused','resume state');
  if(cycle%10===0){
   const a=pixels();runSurfaces.delete(running);render();const b=pixels();requireState(a.every((v,k)=>v===b[k]),'pixels')
  }
  requireState(pauseOrContinue(),'resume');
  if(cycle%2){requireState(cancelRun(),'cancel')}else{for(let t=300;t<15000&&running.state==='running';t+=100)tick(t)}
  requireState(running.state===(cycle%2?'cancelled':'finished'),'estado final');stats[running.state]++;requireState(!approvedOK()&&frames.size===0,'frames or approval');
  const prev=running;setMode('design');requireState(!runSurfaces.has(prev),'stale canvas');
  requireState(snap()===before&&!serialPort&&!direct,'unexpected mutation');
  if(cycle%5===4)await new Promise(resolve=>setTimeout(resolve,5))
 }
 requireState(langs.size===5,'idiomas');return {stats,langs:[...langs],pending:frames.size,serial:!!serialPort}
 })()`));app.quit()
}).catch(e=>{out(String(e));app.exit(1)})
