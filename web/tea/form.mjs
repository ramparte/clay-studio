import * as original from './legacy.mjs';
import {relief,patterns,textureOf} from './surfaces.mjs';
export {patterns,textureOf};
export const {preset,stl,random}=original;
const {PI,cos,sin,pow,abs,sqrt,max,min}=Math,TAU=PI*2;
const clamp=(x,a=0,b=1)=>min(b,max(a,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
// Nominal transverse span, height, foot %, mouth %, shoulder height %, roundness, wall, sides
export const kinds={
 cup:['Teacup'],bowl:['Tea bowl',128,75,44,99,93,73,4,0],
 serving:['Serving bowl',268,96,37,100,96,61,6,0],plate:['Plate',255,32,54,100,96,28,5,0],
 bottle:['Bottle',102,220,68,27,56,74,4,0],moon:['Moon jar',194,180,52,47,48,91,6,0],
 vase:['Vase',123,205,56,60,39,60,5,0],planter:['Planter',165,143,74,100,95,24,7,0],
 box:['Formed box',123,108,87,94,55,58,5,4],folded:['Folded vessel',136,136,65,93,78,8,6,5],
 petals:['Petal vessel',148,122,52,77,59,72,5,6],prism:['Twisted prism',124,166,76,82,62,12,5,5],
 drape:['Draped bowl',225,85,36,99,91,72,6,5],shell:['Joined shells',170,146,56,70,62,66,5,4],
 free:['Free study',145,150,62,65,55,73,5,0]
};
export const extra={
 width:['Nominal width',50,420,1,' mm'],rise:['Height',18,420,1,' mm'],base:['Base width',20,100,1,'%'],lip:['Mouth width',17,110,1,'%'],
 shoulder:['Shoulder height',12,98,1,'%'],round:['Fullness',0,100,1,'%'],wall:['Wall target',2,12,.5,' mm'],
 neck:['Neck rise',1,38,1,'%'],well:['Well radius',10,86,1,'%'],rim:['Rim movement',0,12,.5,' mm'],
 panels:['Panels',3,10,1,''], twist:['Twist',-65,65,1,'°'],corner:['Edge softness',0,100,1,'%'],
 bow:['Panel bow',-12,18,1,'%'],aspect:['Front to back',45,125,1,'%'],curveMix:['Outline influence',0,100,1,'%'],
 warp:['Distortion',0,100,1,'%'],blend:['Second layer',0,100,1,'%']
};
export const fields={...original.fields,...extra};
export const kindOf=p=>p.kind||'cup';
export const isPanel=p=>Boolean(kinds[kindOf(p)][8]);
export const surfaceKeys=['depth','count','flow','wild','soft','quiet','warp','blend'];
export function formKeys(p){
 if(kindOf(p)==='cup')return ['mouth','height','belly','foot','flare','wave','uneven'];
 const k=p.kind;
 return ['width','rise',...(p.curve?['curveMix']:[]),'base',...(k==='plate'?['well']:['lip','shoulder']), 'round',
  ...(['vase','bottle','moon'].includes(k)?['neck']:[]),...(isPanel(p)?['panels','twist','corner','bow']:[]),
  'aspect','rim','wall'];
}
export function transfer(p,kind){
 const [label,width,rise,base,lip,shoulder,round,wall,sides]=kinds[kind];
 const v={...p,kind};
 if(kind==='cup')return v;
 return {...v,width,rise,base,lip,shoulder,round,wall,panels:sides||4,
  aspect:kind==='shell'?68:kind==='box'?84:100,neck:kind==='bottle'?24:7,well:51,
  twist:kind==='prism'?42:kind==='shell'?16:0,corner:kind==='folded'||kind==='prism'?4:kind==='box'?32:68,
  bow:kind==='petals'?11:kind==='shell'?13:kind==='box'?3:0,rim:kind==='drape'?8:kind==='petals'?5:1,
  curveMix:p.curve?(kind==='free'?100:32):0};
}
export function valid(p){
 if(!original.valid(p)||(p.kind!==undefined&&typeof p.kind!=='string')||!Object.hasOwn(kinds,kindOf(p)))return false;
 const allowed=['id','repeat','seed','mix','second','secondSeed','left','right','kind','texture','layer','curve'];
 if(Object.keys(p).some(k=>!allowed.includes(k)&&!Object.hasOwn(fields,k)))return false;
 if(p.kind!=='cup'&&p.kind&&Object.keys(extra).some(k=>!['warp','blend'].includes(k)&&p[k]===undefined))return false;
 for(const k of ['texture','layer'])if(p[k]!==undefined&&(typeof p[k]!=='string'||!Object.hasOwn(patterns,p[k])))return false;
 for(const [k,[,a,b]] of Object.entries(extra)){
  if(p[k]===undefined&&!formKeys(p).includes(k))continue;
  if(!Number.isFinite(p[k])||p[k]<a||p[k]>b)return false;
 }
 if(p.panels!==undefined&&!Number.isInteger(p.panels))return false;
 if(p.curve!==undefined&&(!Array.isArray(p.curve)||p.curve.length!==33||!p.curve.every(x=>Number.isFinite(x)&&x>=.08&&x<=1)))return false;
 return true;
}
export function profile(p,t){
 const s=p.shoulder/100,f=p.round/100,b=p.base/100,l=p.lip/100;
 let r;
 if(p.kind==='plate'){
   const u=clamp(t),start=p.well/100;
   r=b+(1-b)*(start*u+(1-start)*pow(u,.39+f*.6));
 }else if(t<s){
   const u=t/s;
   r=b+(1-b)*((1-f)*u+f*sqrt(u*(2-u)));
 }else{
   const neck=['bottle','moon','vase'].includes(p.kind)?min(p.neck/100,(1-s)*.86):0;
   const u=clamp((t-s)/(1-s-neck));
   const eased=neck?smooth(u):1-sqrt(max(0,1-u*u));
   r=1+(l-1)*((1-f)*u+f*eased);
   if(neck&&t>1-neck)r+=l*.075*smooth((t-1+neck)/neck);
 }
 if(p.curve){
  const i=min(31,Math.floor(t*32)),d=t*32-i;
  r+=(p.curve[i]*(1-d)+p.curve[i+1]*d-r)*p.curveMix*.01;
 }
 return r;
}
function section(p,a,t){
 if(!isPanel(p))return 1;
 const n=p.panels,half=PI/n,local=Math.atan2(sin(a*n),cos(a*n))/n;
 const plane=cos(half)/cos(local);
 const bulge=p.bow*.01*sin(PI*t)*(1+cos(n*a))*.5;
 return plane+(1-plane)*p.corner*.01+bulge;
}
export function geometry(p,n=360,m=120,positive=false){
 if(!valid(p))throw Error('Invalid vessel recipe');
 if(kindOf(p)==='cup'){
  const override=p.texture||p.layer||p.warp?relief(p):null;
  return original.geometry(p,n,m,positive,override);
 }
 const slab=isPanel(p),sides=slab?p.panels:3;
 n=Math.ceil(n/(6*sides))*6*sides;
 const aStep=TAU/n,rad=p.width*.5,H=p.rise,Y=p.aspect*.01;
 const plate=p.kind==='plate';
 const W=min(p.wall,H*.18,rad*.18,rad*Y*.24);
 const footH=slab?0:min(4,H*.082);
 const wallAngle=p.twist*PI/180,roll=W*.48;
 const floor=min(1.22*W,H*.22,min(.5,p.shoulder*.009)*(H-footH-roll)*.42);
 const rimMove=min(p.rim,.085*H);
 const cut=relief(p);
 const coords=[],paint=[],indices=[],seams=[],outer=[],inner=[];
 let maxRadius=0,maxZ=0,capacity=0,flagged=0,checked=0,outerEnd;
 function vertex(x,y,z,shade,deep=0){
  coords.push(x,y,z);paint.push(shade,deep,0);maxRadius=max(maxRadius,Math.hypot(x,y));maxZ=max(maxZ,z);
 }
 const R=t=>max(W*1.9,profile(p,t)*rad);
 const twist=t=>slab?wallAngle*t:0;
 const height=(a,t)=>footH+(H-footH-roll)*t+rimMove*smooth((t-.62)/.38)*(.68*sin(sides*a+.75)+.32*cos(2*sides*a));
 function pos(a,t,r){const u=a+twist(t);return [r*sin(u),-Y*r*cos(u)]}
 const surfaceAt=(a,t)=>{
   const scaled=clamp(cut(a,t),-3,3)*smooth(t*10)*smooth((1-t)*10);
   return scaled*min(1,W*.43);
 };
 const rings=[];
 function ring(fn){
   rings.push(coords.length/3);
   for(let i=0;i<n;i++)fn(i*aStep,i);
 }
 const baseRadius=R(0);
 if(footH>0){
   for(const [factor,z] of [[.93,0],[.96,.25],[.965,.82]])ring(a=>vertex(...pos(a,0,baseRadius*factor),footH*z,.65));
 }
 for(let j=0;j<=m;j++){
   const t=j/m;
   ring((a,i)=>{
    const d=surfaceAt(a,t),r=R(t)*section(p,a,t),z=height(a,t);
    const allowance=min(W,r*.37);
    const surf=plate?0:d;
    const xyz=pos(a,t,r+surf);
    vertex(...xyz,z,.68+.32*smooth(t*4),-surf);
    outer.push([xyz[0],xyz[1],z]);
    // Use a vertical floor allowance only on the lower rising part of a profile.
    const bottomFactor=plate?1-t:1-smooth(t/min(.5,p.shoulder*.009));
    const insideR=max(.5,r-allowance+min(0,surf)*.45);
    const innerZ=z+floor*bottomFactor;
    const [xi,yi]=pos(a,t,insideR);
    inner.push([xi,yi,innerZ,plate?clamp(d,-floor*.65,floor*.65)*(1-t):0]);
   });
 }
 outerEnd=rings.length;
 if(!positive){
  for(let j=1;j<10;j++){
   const u=PI*j/10;
   ring(a=>{
    const r=R(1)*section(p,a,1),v=min(W,r*.37)*.5;
    vertex(...pos(a,1,r-v*(1-cos(u))),height(a,1)+roll*sin(u),1,-.28*sin(u));
   });
  }
  let prev=0;
  for(let j=m;j>=0;j--){
    let sectionArea=0;
    ring((a,i)=>{
      const [x,y,z,d]=inner[j*n+i];
      const next=inner[j*n+(i+1)%n];
      sectionArea+=(x*next[1]-y*next[0])*.5;
      vertex(x,y,z,.69+.29*j/m,.2-d);
    });
    if(j<m)capacity+=(sectionArea+prev)*.5*(inner[(j+1)*n][2]-inner[j*n][2])/1000;
    prev=sectionArea;
  }
 }
 const bottom=coords.length/3;vertex(0,0,0,.6);
 const top=coords.length/3;vertex(0,0,positive?H-roll:footH+floor,.7);
 const end=rings.at(-1);
 for(let i=0;i<n;i++){
   const b=(i+1)%n;
   indices.push(bottom,b,i,top,end+i,end+b);
   for(let j=1;j<rings.length;j++){
    const a=rings[j-1]+i,c=rings[j-1]+b;
    indices.push(a,c,c+n,a,c+n,a+n);
    if(j>=outerEnd)continue;
    for(const [one,two,three] of [[a,c,c+n],[a,c+n,a+n]]){
     const x=3*one,y=3*two,z=3*three;
     const ang=Math.atan2(coords[x],-coords[x+1]);
     const dir=Math.round(ang*3/TAU)*TAU/3;
     const ux=coords[y]-coords[x],uy=coords[y+1]-coords[x+1],uz=coords[y+2]-coords[x+2];
     const vx=coords[z]-coords[x],vy=coords[z+1]-coords[x+1],vz=coords[z+2]-coords[x+2];
     checked++;
     if((uy*vz-uz*vy)*sin(dir)-(uz*vx-ux*vz)*cos(dir)<-1e-8){
       flagged++;paint[x+2]=paint[y+2]=paint[z+2]=1;
     }
    }
   }
 }
 for(let s=0;s<sides;s++){
  const line=[];
  for(let j=0;j<=m;j++)line.push(...outer[j*n+Math.round(n*(s+.5)/sides)%n]);
  seams.push(line);
 }
 return {position:new Float32Array(coords),index:new Uint32Array(indices),color:new Float32Array(paint),seams,outerEnd,n,flagged,checked,maxRadius,maxZ,capacity};
}
export function vary(p,keys,strength,locks,r=Math.random){
 const v={...p};
 for(const k of keys){
   if(locks.has(k))continue;
   const [,lo,hi,step]=fields[k];
   const start=v[k]??(k==='blend'?35:0);
   const span=k==='width'||k==='rise'?start*1.5:hi-lo;
   const delta=(r()+r()-1)*span*strength;
   v[k]=+clamp(Math.round((start+delta)/step)*step,lo,hi).toFixed(3);
 }
 return v;
}
export function invented(p,r=Math.random){
 const points=Array.from({length:5},()=>.32+.68*r());
 const curve=Array.from({length:33},(_,i)=>{
  const j=min(3,Math.floor(i/8)),a=smooth((i-j*8)/8);
  return points[j]*(1-a)+points[j+1]*a;
 });
 return {...transfer(p,'free'),curve,curveMix:100,rise:Math.round(65+180*r())};
}
export function variations(base,mode,locks=new Set(),strength=.34,saved=[],r=Math.random){
 const {p,finish}=base;
 const family=['cup','bowl','serving','plate','bottle','moon','vase','box','petals'];
 const pick=arr=>arr[Math.floor(r()*arr.length)];
 const collection=saved.filter(o=>valid(o.p));
 return Array.from({length:9},(_,i)=>{
  let q={...p},f=finish;
  if(mode==='discover'){q=invented(p,r);for(const k of locks)if(p[k]!==undefined)q[k]=p[k]}
  else if(mode==='glaze')f=(finish+i+1)%12;
  else if(mode==='family')q=transfer(p,family[i]);
  else{
   const scale=mode==='refine'?strength*.29:mode==='explore'?strength*1.45:strength;
   if(mode==='taste'&&collection.length){
     const ref=pick(collection);
     const same=collection.filter(o=>kindOf(o.p)===kindOf(p));
     const match=same.length?pick(same).p:p;
     for(const k of formKeys(p))if(!locks.has(k))q[k]=match[k]??p[k];
     for(const k of surfaceKeys)if(!locks.has(k)&&ref.p[k]!==undefined)q[k]=ref.p[k];
     q.texture=textureOf(ref.p);f=ref.finish;
   }
   if(mode!=='surface'&&mode!=='textures')q=vary(q,formKeys(p),scale,locks,r);
   if(q.curve&&mode!=='surface'&&mode!=='textures'&&!locks.has('curveMix')){
    // Bend the whole profile smoothly, keeping the sampled outline recognizable.
    const target=invented(p,r).curve;
    const curve=q.curve.map((v,j)=>v+(target[j]-v)*min(.86,scale*.84));
    const peak=max(...curve);
    q.curve=curve.map(v=>clamp(v/peak,.08,1));
   }
   if(mode!=='form'){
    q=vary(q,surfaceKeys,scale,locks,r);
    if(mode!=='refine')q.seed=Math.floor(r()*2147483647);
    if(!locks.has('depth')&&q.depth===0&&textureOf(q)!=='plain')q.depth=.6;
    if(mode==='textures'||(mode==='explore'&&r()<.52)){
      q.texture=pick(Object.keys(patterns).slice(1));delete q.layer;
      if(!locks.has('depth'))q.depth=max(1,q.depth);
    }
   }
  }
  return {p:q,finish:f};
 });
}
export function cross(a,b,locks,r=Math.random){
 const q={...a,texture:textureOf(a),layer:textureOf(b),blend:locks.has("blend")?(a.blend??35):50};
 for(const k of [...surfaceKeys,...formKeys(q)]){
   if(!locks.has(k)&&a[k]!==undefined&&b[k]!==undefined){
     const step=fields[k][3],weight=r();
     q[k]=+(Math.round((a[k]*weight+b[k]*(1-weight))/step)*step).toFixed(2);
   }
 }
 if(a.curve&&b.curve&&!locks.has('curveMix'))q.curve=a.curve.map((v,j)=>(v+b.curve[j])*.5);
 return q;
}
