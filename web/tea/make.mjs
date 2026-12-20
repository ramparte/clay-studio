import {geometry,isPanel,kindOf} from './form.mjs';
import {ShapeUtils,Vector2} from '../vendor/three.module.js';
const {sin,cos,PI,max,min,hypot,abs,sqrt,round}=Math,TAU=2*PI;
const point=(g,j,i)=>Array.from(g.position.subarray((j*g.n+(i+g.n)%g.n)*3,(j*g.n+(i+g.n)%g.n)*3+3));
const dist=(a,b)=>hypot(...a.map((v,k)=>v-b[k]));
const mul=(p,s)=>p.map(x=>x*s);
const path=a=>a.map(x=>x.map(y=>y.toFixed(3)).join(',')).join(' ');
const bounds=a=>[0,1].map(i=>[min(...a.map(p=>p[i])),max(...a.map(p=>p[i]))]);
const svg=(w,h,body)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}"><g font-family="sans-serif" font-size="3.6" fill="#222">${body}</g></svg>`;
const calibration='<path d="M10 15v-4m0 2h50m0 2v-4" fill="none" stroke="black" stroke-width=".25"/><text x="64" y="14">50 mm · print at 100%</text>';
export function profileSVG(p,shrink){
 const g=geometry(p,360,140),s=1/(1-shrink*.01);
 const points=Array.from({length:g.outerEnd},(_,j)=>{const [x,y,z]=point(g,j,0);return [10+hypot(x,y)*s,28+(g.maxZ-z)*s]});
 const h=g.maxZ*s+28,w=max(150,g.maxRadius*s+40);
 return svg(w,h+15,calibration+`<text x="10" y="22">Outside profile · wet size · ${shrink}% shrinkage · radial section at 0°</text>
 <polygon points="10,${h} ${path(points)} 10,${points.at(-1)[1]}" fill="none" stroke="#171f22" stroke-width=".3"/>
 <path d="M10 26V${h+4}" stroke="#a85528" stroke-width=".25" stroke-dasharray="2 2"/>
 <text x="10" y="${h+10}">Left edge is the axis · trim near the lip by hand</text>`);
}
// Approximate development of the slab mid-surface. Each horizontal station
// preserves arc length. Compare longitudinal and diagonal geodesic samples.
export function unroll(p,shrink){
 const count=isPanel(p)?p.panels:6, m=60, scale=1/(1-shrink*.01);
 const g=geometry({...p,depth:0},count*36,m);
 const start=g.outerEnd-m-1,N=g.n/count;
 const panels=[],base=[];
 let error=0;
 const at=(j,i)=>{
   const v=point(g,start+j,i),r=hypot(v[0],v[1]),k=1-min(.32,(p.wall||2.25)*.5/r);
   return [v[0]*k*scale,v[1]*k*scale,(v[2]+(isPanel(p)?min(p.wall,p.rise*.18,p.width*.09,p.width*p.aspect*.0012)*.48*j/m:0))*scale];
 };
 for(let i=0;i<g.n;i++)base.push(at(0,i).slice(0,2));
 for(let k=0;k<count;k++){
  const left=[],right=[],heat=[];
  let prev,prior,drift=0,height=0;
  for(let j=0;j<=m;j++){
   const row=Array.from({length:N+1},(_,i)=>at(j,k*N+i-N/2));
   const arc=[0];
   for(let i=1;i<=N;i++)arc.push(arc[i-1]+dist(row[i-1],row[i]));
   const w=arc[N];
   if(j){
    const da=dist(row[0],prev[0]),db=dist(row[N],prev[N]),dw=w-prior;
    const shift=abs(dw)>.001?max(-.7*da,min(.7*da,(db*db-da*da)/(2*dw))):0;
    drift+=shift;
    height+=.5*(sqrt(max(.0001,da**2-(shift-dw*.5)**2))+sqrt(max(.0001,db**2-(shift+dw*.5)**2)));
   }
   const flat=arc.map(x=>[drift+x-w/2,height]);
   left.push(flat[0]);right.push(flat[N]);
   let err=0;
   if(j){
     for(let i=0;i<=N;i++)for(const l of [i,min(N,i+1)]){
       const expected=dist(row[i],prev[l]);
       err=max(err,abs(dist(flat[i],prev.flatRow[l])/max(.001,expected)-1));
     }
   }
   heat.push(err);error=max(error,err);
   row.flatRow=flat;prev=row;prior=w;
  }
  panels.push({left,right,heat});
 }
 return {panels,base,error,scale};
}
export function layout(p,shrink,maxWidth=600,maxLength=900){
 const {panels,base,error,scale}=unroll(p,shrink);
 const pieces=panels.map(({left,right,heat},i)=>({points:left.concat([...right].reverse()),label:'Panel '+(i+1)+'   ·   '+String.fromCharCode(65+i)+' → '+String.fromCharCode(65+(i+1)%panels.length),heat,left,right}));
 pieces.push({label:'Base · centerline, trim to fit',points:base});
 let x=10,y=40,high=0,width=245,body=calibration;
 body+='<text x="10" y="21">Wet slab patterns · '+shrink+'% shrinkage · slab '+((p.wall||2.25)*scale).toFixed(1)+' mm · peak estimated distortion '+(100*error).toFixed(1)+'%</text>';
 body+='<text x="10" y="28">Join matching letters bottom up. Fit the base last. Orange bands need shaping. Trial in paper before cutting clay.</text>';
 body+='<text x="10" y="34">Neutral surface · no overlap. Starting miter '+(180/panels.length).toFixed(1)+'° off square for straight panels. Adjust at curved seams.</text>';
 for(const item of pieces){
  const [[l,r],[b,t]]=bounds(item.points),w=r-l,h=t-b;
  if(x>10&&x+w>maxWidth){x=10;y+=high+18;high=0}
  const origin=[x-l,y+t+10];
  body+='<text x="'+x+'" y="'+(y+5)+'">'+item.label+(w>maxWidth||h>maxLength?' · oversize':'')+'</text>';
  body+='<g transform="translate('+origin.join(' ')+') scale(1 -1)">';
  if(item.heat){
    for(let j=1;j<item.heat.length;j++){
      if(item.heat[j]>.025)body+='<polygon fill="#db743d" opacity="'+min(.72,item.heat[j]*2)+'" points="'+path([item.left[j-1],item.left[j],item.right[j],item.right[j-1]])+'"/>';
      if(j%15===0&&j<60)for(const [a,d] of [[item.left[j],1],[item.right[j],-1]]){
        body+='<path stroke="#694123" stroke-width=".3" d="M'+a.join(' ')+'h'+3*d+'"/>';
      }
    }
  }
  body+='<polygon stroke="#242421" stroke-width=".28" fill="none" points="'+path(item.points)+'"/></g>';
  width=max(width,x+w+12);x+=max(63,w)+14;high=max(high,h);
 }
 return svg(width,y+high+24,body);
}
// Closed solids from angular sections. End caps are triangulated in the radial plane.
function loft(tracks,closed){
 const pos=[],idx=[],ids=new Map();
 const vertex=v=>{
  const key=v.map(x=>x.toFixed(6)).join(',');
  if(!ids.has(key)){ids.set(key,pos.length/3);pos.push(...v)}
  return ids.get(key);
 };
 const grid=tracks.map(row=>row.map(vertex)),N=grid.length;
 function tri(a,b,c){if(a!==b&&b!==c&&a!==c)idx.push(a,b,c)}
 for(let i=0;i<(closed?N:N-1);i++){
  const a=grid[i],b=grid[(i+1)%N];
  for(let j=0;j<a.length-1;j++){tri(a[j],b[j],b[j+1]);tri(a[j],b[j+1],a[j+1])}
 }
 if(!closed)for(const i of [0,N-1]){
   const flat=tracks[i].map(([x,y,z])=>new Vector2(hypot(x,y),z));
   for(let [a,b,c] of ShapeUtils.triangulateShape(flat,[])){
     if(i)[b,c]=[c,b];tri(grid[i][a],grid[i][b],grid[i][c]);
   }
 }
 return {position:new Float32Array(pos),index:new Uint32Array(idx)};
}
export function tooling(p,type,section=0){
 const g=geometry(p,360,120),n=g.n,H=g.maxZ+8,r=g.maxRadius+20;
 if(type==='hump'){
  const tracks=[];
  for(let i=0;i<n;i++){
    const line=[[0,0,0]],end=(g.position.length/3-2)/n;
    for(let j=g.outerEnd+9;j<end;j++){
      const [x,y,z]=point(g,j,i);
      if(j===g.outerEnd+9)line.push([x,y,0]);
      line.push([x,y,H-z]);
    }
    line.push([0,0,line.at(-1)[2]]);tracks.push(line);
  }
  return loft(tracks,true);
 }
 // Interpolate each actual ring at a fixed radial plane, including twisted forms.
 const tracks=[];
 for(let j=0;j<g.outerEnd;j++){
   const row=[];
   let prev=-Infinity;
   for(let i=0;i<n;i++){
     const v=point(g,j,i);let a=Math.atan2(v[0],-v[1]);while(a<prev)a+=TAU;
     row.push([a,hypot(v[0],v[1]),v[2]]);prev=a;
   }
   row.push([row[0][0]+TAU,...row[0].slice(1)]);
   for(let k=0;k<=n/3;k++){
     const a=TAU*(section/3-1/6+k/n);
     let t=a;while(t<row[0][0])t+=TAU;while(t>=row[n][0])t-=TAU;
     let l=0,h=n;
     while(h-l>1){const mid=(l+h)>>1;if(row[mid][0]<=t)l=mid;else h=mid}
     const f=(t-row[l][0])/(row[h][0]-row[l][0]);
     const interp=z=>row[l][z]*(1-f)+row[h][z]*f;
     (tracks[k]??=[]).push([interp(1)*sin(a),-interp(1)*cos(a),interp(2)]);
   }
 }
 return loft(tracks.map((track,k)=>{
   const a=TAU*(section/3-1/6+k/n);
   const [x,y]=track.at(-1);
   if(type==='insert')return [[0,0,0],...track,[x,y,H],[0,0,H]];
   const outside=z=>[r*sin(a),-r*cos(a),z];
   return [[0,0,0],outside(0),outside(H+18),[x,y,H+18],...track.reverse().map(([u,v,z])=>[u,v,z+18]),[0,0,18]];
 }),false);
}
