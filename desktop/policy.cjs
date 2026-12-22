'use strict';
// Política de confianza independiente de Electron para permitir pruebas unitarias.
const APP_URL='trazar://studio/index.html';
function trustedOrigin(value){
  try{const u=new URL(value);return u.protocol==='trazar:'&&u.hostname==='studio'&&!u.port&&!u.username&&!u.password}
  catch{return false}
}
function trustedPage(value){
  try{const u=new URL(value);return trustedOrigin(value)&&u.pathname==='/index.html'&&!u.search}
  catch{return false}
}
function serialPermission({permission,requestingOrigin,currentUrl,isMainFrame=true,ownWindow=false}){
  return ownWindow&&isMainFrame!==false&&permission==='serial'&&trustedOrigin(requestingOrigin)&&trustedPage(currentUrl)
}
const PUBLIC_MANUFACTURER_LINKS=new Set([
 'https://atomstack.com/products/atomstack-a10-pro-v2-laser-engraver',
 'https://eu.sculpfun.com/products/sculpfun-s9-laser-engraver',
 'https://ortur.net/blogs/ortur-blog-center/ortur-laser-master-3-frequently-asked-questions-1',
 'https://twotrees3d.com/collections/machine/products/tts-10-pro-diode-laser-engraver-twotrees',
 'https://www.creality.com/products/cr-laser-falcon-laser-engraver-10w',
 'https://www.sculpfun.com/products/sculpfun-s10-laser-engraver-machine',
 'https://www.sculpfun.com/products/sculpfun-s30-laser-engraver-machine-5w',
 'https://xtool.zendesk.com/hc/en-us/articles/14109952045463-D1-Pro-Product-Introduction'
]);
const CODE_SIGNING_POLICY_URL='https://irizoft.github.io/trazar-studio/docs/firmas.html';
const mayOpenExternal=url=>url===CODE_SIGNING_POLICY_URL||PUBLIC_MANUFACTURER_LINKS.has(url);
const cleanLabel=value=>String(value??'').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').trim().slice(0,80);
function portChoices(ports){
  const seen=new Set(),choices=[];
  for(const p of Array.isArray(ports)?ports:[]){
    if(!p||typeof p.portId!=='string'||!p.portId||seen.has(p.portId))continue;
    const name=cleanLabel(p.portName),description=cleanLabel(p.displayName);
    if(!name)continue;seen.add(p.portId);
    choices.push({id:p.portId,label:name+(description&&description!==name?' · '+description:'')});
  }
  return choices;
}
const TEXT=Object.freeze({
 'es-AR':{title:'Seleccionar puerto USB',help:'Elegí únicamente el puerto de tu controladora GRBL. TRAZAR STUDIO no enviará comandos al abrirlo.',cancel:'Cancelar',more:'Más puertos…',none:'No se encontraron puertos seriales. Verificá la conexión sin activar el láser.',ok:'Aceptar',page:'Página'},
 en:{title:'Select USB port',help:'Select only your GRBL controller port. TRAZAR STUDIO will not send commands when opening it.',cancel:'Cancel',more:'More ports…',none:'No serial ports found. Check the connection without activating the laser.',ok:'OK',page:'Page'},
 'pt-BR':{title:'Selecionar porta USB',help:'Selecione somente a porta do controlador GRBL. O TRAZAR STUDIO não enviará comandos ao abri-la.',cancel:'Cancelar',more:'Mais portas…',none:'Nenhuma porta serial encontrada. Verifique a conexão sem ativar o laser.',ok:'OK',page:'Página'},
 fr:{title:'Sélectionner le port USB',help:'Sélectionnez uniquement le port de votre contrôleur GRBL. TRAZAR STUDIO n’enverra aucune commande à son ouverture.',cancel:'Annuler',more:'Autres ports…',none:'Aucun port série trouvé. Vérifiez la connexion sans activer le laser.',ok:'OK',page:'Page'},
 hi:{title:'USB पोर्ट चुनें',help:'केवल अपने GRBL नियंत्रक का पोर्ट चुनें। TRAZAR STUDIO पोर्ट खोलते समय कोई कमांड नहीं भेजेगा।',cancel:'रद्द करें',more:'और पोर्ट…',none:'कोई सीरियल पोर्ट नहीं मिला। लेज़र सक्रिय किए बिना कनेक्शन जाँचें।',ok:'ठीक है',page:'पृष्ठ'}
});
const languageText=lang=>Object.hasOwn(TEXT,lang)?TEXT[lang]:TEXT['es-AR'];
// El diálogo siempre tiene Cancelar como opción predeterminada.
// No hay selección automática, permisos persistentes ni elección de puertos recién conectados.
async function chooseSerialPort(ports,{locale='es-AR',show,available=()=>true}={}){
  const t=languageText(locale),choices=portChoices(ports);
  if(!choices.length){await show({type:'info',title:t.title,message:t.none,buttons:[t.ok],defaultId:0,cancelId:0,noLink:true});return ''}
  const pageSize=6,pages=Math.ceil(choices.length/pageSize);
  for(let page=0;page<pages;){
    const listed=choices.slice(page*pageSize,(page+1)*pageSize);
    const more=pages>1;
    const buttons=[...listed.map(p=>p.label),...(more?[t.more]:[]),t.cancel];
    const cancelId=buttons.length-1;
    const result=await show({type:'question',title:t.title,message:t.help,detail:pages>1?t.page+' '+(page+1)+' / '+pages:'',buttons,defaultId:cancelId,cancelId,noLink:true});
    const selected=result?.response;
    if(!Number.isInteger(selected)||selected<0||selected>=buttons.length||selected===cancelId)return '';
    if(more&&selected===listed.length){page=(page+1)%pages;continue}
    return listed[selected]&&available(listed[selected].id)?listed[selected].id:'';
  }
  return '';
}
module.exports={APP_URL,trustedOrigin,trustedPage,serialPermission,mayOpenExternal,portChoices,chooseSerialPort,languageText};
