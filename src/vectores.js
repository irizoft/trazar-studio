// Geometría local en mm. No se insertan elementos del archivo en el DOM del editor.
const VECTORES=(()=>{
 const invalid=()=>{throw Error('Geometría o pieza incompatible.')};
 const check=ok=>{if(!ok)invalid()};
 const numeric=/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
 const number=s=>{check(numeric.test(String(s).trim())&&Math.abs(+s)<=1e7);return +s};
 function tokens(s,commands=false){
  const out=[],rx=/[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|[a-z]/igy;
  let i=0;
  while(i<s.length){
   if(/\s/.test(s[i])){i++;continue}
   if(s[i]===','){check(typeof out.at(-1)==='number'&&/^\s*[+\-.\d]/.test(s.slice(i+1)));i++;continue}
   rx.lastIndex=i;const m=rx.exec(s);check(m);
   if(numeric.test(m[0]))out.push(number(m[0]));
   else{check(commands);out.push(m[0])}
   i=rx.lastIndex
  }
  return out
 }
 const rad=Math.PI/180,identity=[1,0,0,1,0,0];
 const map=([a,b,c,d,e,f],[x,y])=>[a*x+c*y+e,b*x+d*y+f];
 function mul(m,[a,b,c,d,e,f]){
  const [u,v,w,z]=m;
  return [u*a+w*b,v*a+z*b,u*c+w*d,v*c+z*d,...map(m,[e,f])]
 }
 function transform(s){
  let m=identity;
  while(s.trim()){
   const part=/^\s*,?\s*(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^()]*)\)/.exec(s);
   check(part);s=s.slice(part[0].length);
   const args=tokens(part[2]),[x,y,z]=args,n=args.length,co=Math.cos(x*rad),si=Math.sin(x*rad);
   switch(part[1]){
    case 'matrix':check(n===6);m=mul(m,args);break;
    case 'translate':check(n===1||n===2);m=mul(m,[1,0,0,1,x,y??0]);break;
    case 'scale':check(n===1||n===2);m=mul(m,[x,0,0,y??x,0,0]);break;
    case 'rotate':check(n===1||n===3);m=mul(m,[co,si,-si,co,(y||0)*(1-co)+(z||0)*si,(z||0)*(1-co)-(y||0)*si]);break;
    default:check(n===1);m=mul(m,[1,part[1]==='skewY'?Math.tan(x*rad):0,part[1]==='skewX'?Math.tan(x*rad):0,1,0,0])
   }
   check(m.every(Number.isFinite))
  }
  return m
 }
 const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
 // Subdivisión en coordenadas finales. Se limita el presupuesto antes de añadir cada punto.
 function builder(){
  const paths=[];let points=[],total=0;
  function push(p){
   check(p.every(v=>Number.isFinite(v)&&Math.abs(v)<=1e7)&&++total<=16000);
   if(!points.length||distance(points.at(-1),p)>1e-8)points.push(p)
  }
  function end(closed=false){
   if(!points.length)return;
   if(points.length>2&&distance(points[0],points.at(-1))<1e-8){points.pop();closed=true}
   check(points.length>=(closed?3:2)&&paths.length<500);paths.push({points,closed});points=[]
  }
  function curve(a,b,c,d,level=0){
   const flat=p=>{
    const x=d[0]-a[0],y=d[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1)));
    return distance(p,[a[0]+t*x,a[1]+t*y])
   };
   if(Math.max(flat(b),flat(c))<=.05)return push(d);
   check(level<16);
   const ab=mid(a,b),bc=mid(b,c),cd=mid(c,d),l=mid(ab,bc),r=mid(bc,cd),h=mid(l,r);
   curve(a,ab,l,h,level+1);curve(h,r,cd,d,level+1)
  }
  function arc(m,cx,cy,rx,ry,start,sweep){
   check(rx>0&&ry>0&&sweep!==0);
   const radius=Math.max(rx,ry)*Math.hypot(...m.slice(0,4));
   const n=4*Math.max(1,Math.ceil(Math.abs(sweep)/4/Math.min(Math.PI/8,Math.sqrt(.4/radius))));
   check(n<=16000);
   for(let i=0;i<=n;i++){const t=start+sweep*i/n;push(map(m,[cx+rx*Math.cos(t),cy+ry*Math.sin(t)]))}
  }
  return {paths,push,end,curve,arc}
 }
 function svgPath(s,m,out){
  const t=tokens(s,true);let i=0,cmd,p=[0,0],start,last,control;
  const take=()=>{const n=t[i++];check(typeof n==='number');return n};
  const tr=q=>map(m,q);
  while(i<t.length){
   if(typeof t[i]==='string')cmd=t[i++];
   check(cmd);const op=cmd.toUpperCase(),rel=cmd!==op;
   const x=rel?p[0]:0,y=rel?p[1]:0,pair=()=>[x+take(),y+take()];
   const reflected=()=>[2*p[0]-control[0],2*p[1]-control[1]];
   if(op==='M'){out.end();p=pair();start=p;out.push(tr(p));cmd=rel?'l':'L'}
   else{
    check(start);
    if(op==='Z'){out.end(true);p=start;start=null;cmd=null}
    else if('LHV'.includes(op)){p=op==='L'?pair():op==='H'?[x+take(),p[1]]:[p[0],y+take()];out.push(tr(p))}
    else if('CSQT'.includes(op)){
     const cubic=op==='C'||op==='S';
     let b=op==='C'||op==='Q'?pair():(cubic?'CS':'QT').includes(last)?reflected():p;
     let c=cubic?pair():b;control=c;const d=pair();
     if(!cubic){b=b.map((v,j)=>(2*v+p[j])/3);c=c.map((v,j)=>(2*v+d[j])/3)}
     out.curve(tr(p),tr(b),tr(c),tr(d));p=d
    }else if(op==='A'){
     let rx=take(),ry=take();const a=take()*rad,large=take(),sweep=take(),d=pair();
     check(rx>=0&&ry>=0&&[0,1].includes(large)&&[0,1].includes(sweep));
     if(!rx||!ry)out.push(tr(d));
     else if(distance(p,d)>1e-8){
      const co=Math.cos(a),si=Math.sin(a),dx=(p[0]-d[0])/2,dy=(p[1]-d[1])/2;
      const u=co*dx+si*dy,v=-si*dx+co*dy,k=Math.max(1,Math.hypot(u/rx,v/ry));rx*=k;ry*=k;
      const f=(large===sweep?-1:1)*Math.sqrt(Math.max(0,1/((u/rx)**2+(v/ry)**2)-1));
      const cx=f*rx*v/ry,cy=-f*ry*u/rx;
      const begin=Math.atan2((v-cy)/ry,(u-cx)/rx);
      let delta=Math.atan2((-v-cy)/ry,(-u-cx)/rx)-begin;
      if(sweep&&delta<0)delta+=2*Math.PI;if(!sweep&&delta>0)delta-=2*Math.PI;
      out.arc(mul(m,[co,si,-si,co,(p[0]+d[0])/2,(p[1]+d[1])/2]),cx,cy,rx,ry,begin,delta)
     }
     p=d
    }else invalid()
   }
   last=op
  }
  out.end()
 }
 function svg(root,scale=1){
  const out=builder(),get=k=>root.getAttribute(k);
  const length=s=>{
   const match=/^([+\-.\deE]+)(mm|cm|in|px|pt|pc)?$/.exec(s.trim());check(match);
   const n=number(match[1]);check(n>0);
   return n*({mm:1,cm:10,in:25.4,px:25.4/96,pt:25.4/72,pc:25.4/6}[match[2]||'px'])
  };
  let sx=25.4/96,sy=sx;
  if(get('viewBox')!=null){
   const box=tokens(get('viewBox'));check(box.length===4&&box[2]>0&&box[3]>0);
   if(get('width'))sx=length(get('width'))/box[2];
   if(get('height'))sy=length(get('height'))/box[3];
   if(!get('width'))sx=sy;if(!get('height'))sy=sx;
   const fit=get('preserveAspectRatio')||'xMidYMid meet';
   if(fit!=='none')sx=sy=fit.includes('slice')?Math.max(sx,sy):Math.min(sx,sy)
  }
  function visit(el,parent,depth){
   check(depth<48);const attr=k=>el.getAttribute(k),n=(k,v)=>number(attr(k)??v),tag=el.localName;
   const m=mul(parent,transform(attr('transform')||''));
   check(Math.abs(m[0]*m[3]-m[1]*m[2])>1e-14&&+ (attr('opacity')??1)>0);
   if(tag==='title'||tag==='desc')return;
   if(el===root||tag==='g'){for(const child of el.children)visit(child,m,depth+1);return}
   const push=(x,y)=>out.push(map(m,[x,y]));
   if(tag==='path'){check(attr('d')?.trim());svgPath(attr('d'),m,out);return}
   if(tag==='line'){push(n('x1',0),n('y1',0));push(n('x2',0),n('y2',0))}
   else if(tag==='rect'){
    const x=n('x',0),y=n('y',0),w=n('width'),h=n('height');check(w>0&&h>0);
    const rx=Math.min(w/2,n('rx',n('ry',0))),ry=Math.min(h/2,n('ry',n('rx',0)));check(rx>=0&&ry>=0);
    if(rx&&ry)[[x+w-rx,y+ry],[x+w-rx,y+h-ry],[x+rx,y+h-ry],[x+rx,y+ry]].forEach(([u,v],i)=>out.arc(m,u,v,rx,ry,(i-1)*Math.PI/2,Math.PI/2));
    else{push(x,y);push(x+w,y);push(x+w,y+h);push(x,y+h)}
   }else if(tag==='ellipse'||tag==='circle'){
    const rx=n(tag==='circle'?'r':'rx');out.arc(m,n('cx',0),n('cy',0),rx,tag==='circle'?rx:n('ry'),0,2*Math.PI)
   }else if(tag==='polyline'||tag==='polygon'){
    const pts=tokens(attr('points'));check(pts.length>=4&&pts.length%2===0);
    for(let i=0;i<pts.length;i+=2)push(pts[i],pts[i+1])
   }else invalid();
   out.end(!['line','polyline'].includes(tag))
  }
  visit(root,[sx*scale,0,0,sy*scale,0,0],0);check(out.paths.length);return out.paths
 }
 function dxf(text,unit=1,scale=1){
  const lines=text.replace(/^\uFEFF/,'').trim().split(/\r\n?|\n/);check(lines.length%2===0&&lines.length<=100000);
  const pairs=[];
  for(let i=0;i<lines.length;i+=2){check(/^\d+$/.test(lines[i].trim()));pairs.push([+lines[i],lines[i+1].trim()])}
  const header=pairs.findIndex(([k,v])=>k===9&&v==='$INSUNITS');
  if(header>=0){check(pairs[header+1]?.[0]===70);const code=number(pairs[header+1][1]);if(code)unit=({1:25.4,2:304.8,4:1,5:10,6:100,9:.0254,14:100})[code]}
  check(unit>0&&unit<=305);
  const out=builder(),m=[unit*scale,0,0,-unit*scale,0,0];
  let i=pairs.findIndex(([k,v])=>k===2&&v==='ENTITIES');
  check(i>0&&pairs[i-1][0]===0&&pairs[i-1][1]==='SECTION');i++;
  let poly=null,done=false;
  while(i<pairs.length){
   const [code,type]=pairs[i++];check(code===0);
   if(type==='ENDSEC'){done=true;break}
   const fields=[];while(i<pairs.length&&pairs[i][0]!==0)fields.push(pairs[i++]);
   const n=(key,fallback)=>number(fields.find(([k])=>k===key)?.[1]??fallback);
   check([30,31,38,39,60,67,210,220].every(k=>n(k,0)===0)&&n(230,1)===1);
   if(poly!==null){
    if(type==='SEQEND'){out.end(poly);poly=null;continue}
    check(type==='VERTEX'&&n(42,0)===0&&n(70,0)===0);
    out.push(map(m,[n(10),n(20)]));continue
   }
   if(type==='POLYLINE'){check([0,1,128,129].includes(n(70,0)));poly=!!(n(70,0)&1);continue}
   if(type==='LINE'){out.push(map(m,[n(10),n(20)]));out.push(map(m,[n(11),n(21)]));out.end()}
   else if(type==='LWPOLYLINE'){
    let x,count=0;
    for(const [k,v] of fields){
     if(k===10){check(x===undefined);x=number(v)}
     if(k===20){check(x!==undefined);out.push(map(m,[x,number(v)]));x=undefined;count++}
     if(k===42)check(number(v)===0)
    }
    check(count>=2&&x===undefined&&count===n(90)&&[0,1,128,129].includes(n(70,0)));out.end(!!(n(70,0)&1))
   }else if(type==='CIRCLE'||type==='ARC'){
    const circle=type==='CIRCLE',a=circle?0:n(50),b=circle?360:n(51),s=b-a;
    check(Math.abs(s)<=360&&s!==0);
    out.arc(m,n(10),n(20),n(40),n(40),a*rad,(s<0?s+360:s)*rad);out.end(circle)
   }else invalid()
  }
  check(poly===null&&done&&out.paths.length&&pairs.at(-1)[0]===0&&pairs.at(-1)[1]==='EOF');
  return {paths:out.paths,unit,declared:header>=0&&+pairs[header+1][1]!==0}
 }
 function box(points){
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys);
  return {x,y,w:Math.max(...xs)-x,h:Math.max(...ys)-y}
 }
 function shape({points,closed}){
  const {x,y,w,h}=box(points);check(Math.max(w,h)>=.01&&Math.max(w,h)<=2000);
  const width=Math.max(w,.01),height=Math.max(h,.01);
  const nodes=points.map(([u,v])=>[Math.min(1,(u-x)/width),Math.min(1,(v-y)/height)]);
  return {type:'vector',x,y,w:width,h:height,nodes,closed,fill:'outline'}
 }
 return {svg,dxf,box,shape,transform,svgPath,builder}
})();
