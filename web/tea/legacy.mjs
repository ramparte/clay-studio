// All dimensions are fired millimetres. +Z up, first pull along -Y.
export const families=['Eroded tessellation','Carved clay','Windblown snow','Hybrid','Soft drifts','Horizontal strata'];
export const levels=['Subtle','Expressive','Dramatic'];
export const fields={
  depth:['Relief depth',0,3.6,.1,' mm'], count:['Gestures per third',1,10,1,''],
  flow:['Direction',-70,70,1,'°'], wild:['Irregularity',0,100,1,'%'],
  soft:['Erosion',0,100,1,'%'], quiet:['Quiet upper wall',5,60,1,'%'],
  mouth:['Mouth Ø',48,76,1,' mm'],height:['Height',38,66,1,' mm'],
  belly:['Fullness',0,9,.1,' mm'],foot:['Foot Ø',23,39,1,' mm'],
  flare:['Lip flare',-2,4,.1,' mm'], wave:['Rim variation',0,1.8,.1,' mm'],
  uneven:['Asymmetry',0,1.5,.1,' mm']
};
const profiles=[
  [.65,6,10,54,72,40],[1.45,6,14,63,33,28],[2.15,5,8,68,14,12],
  [1.05,4,12,33,43,29],[2.05,4,33,54,16,21],[2.95,4,39,78,6,10],
  [.85,2,16,46,58,42],[2.0,3,34,62,27,25],[3.05,4,41,79,15,12],
  [1.05,6,44,52,65,34],[1.96,5,52,70,21,24],[2.8,5,57,85,15,10],
  [1.0,1,12,44,72,45],[1.4,2,21,58,56,36],[1.7,3,24,64,49,30],
  [.9,2,4,48,66,49],[1.2,3,8,63,48,41],[1.5,4,11,68,43,34]
];
export function preset(id){
  const [depth,count,flow,wild,soft,quiet]=profiles[id];
  return {id,depth:+depth.toFixed(1),count,flow,wild,soft,quiet,mouth:56,height:48,
    belly:3.6,foot:31,flare:.3,wave:.3,uneven:.4,seed:145+id*73,repeat:true};
}
function validGroup(group){
  return group===undefined || (Array.isArray(group)&&group.length>0&&group.length<=4&&
    group.every(o=>o&&Number.isInteger(o.id)&&o.id>=0&&o.id<profiles.length&&Number.isSafeInteger(o.seed)&&
      Number.isFinite(o.w)&&o.w>0&&o.w<=1)&&abs(group.reduce((sum,o)=>sum+o.w,0)-1)<1e-6);
}
// Retain the most influential patterns as the user crosses successive generations.
function ancestry(p){
  const v=(p.mix||0)/100;
  const group=p.left||[{id:p.id,seed:p.seed,w:1}];
  const second=p.right||[{id:p.second,seed:p.secondSeed,w:1}];
  const contributions=[...group.map(o=>({...o,w:o.w*(1-v)})),...second.map(o=>({...o,w:o.w*v}))];
  const seen=new Map();
  for(const item of contributions){
    const key=item.id+'_'+item.seed;
    if(seen.has(key))seen.get(key).w+=item.w;
    else if(item.w>0)seen.set(key,item);
  }
  const sorted=[...seen.values()].sort((a,b)=>b.w-a.w).slice(0,4);
  const sum=sorted.reduce((s,o)=>s+o.w,0);
  return sorted.map(o=>({...o,w:o.w/sum}));
}
export function valid(p){
  return p && validGroup(p.left)&&validGroup(p.right)&& (p.mix===undefined || (Number.isInteger(p.mix)&&p.mix>=0&&p.mix<=100&&
    Number.isInteger(p.second)&&p.second>=0&&p.second<profiles.length&&Number.isSafeInteger(p.secondSeed)))&&
    Number.isInteger(p.id)&&p.id>=0&&p.id<profiles.length&&typeof p.repeat==='boolean'&&
    Number.isSafeInteger(p.seed)&&Object.entries(fields).every(([k,[,a,b]])=>Number.isFinite(p[k])&&p[k]>=a&&p[k]<=b)&&Number.isInteger(p.count);
}
const TAU=Math.PI*2, third=TAU/3, {sin,cos,sqrt,min,max,abs,exp}=Math;
const clamp=(t,l=0,h=1)=>min(h,max(l,t));
function smooth(a,b,x){const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
export function random(seed){
  let s=seed>>>0;
  return ()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296);
}
export function offspring(a,b,locks,r=Math.random,strength=.12){
  const out={...a,seed:Math.floor(r()*2147483647)};
  // Preserve the actual two cut patterns. A fresh seed is only for single-parent exploration.
  if(b){
    out.left=ancestry(a);out.right=ancestry(b);
    out.seed=out.left[0].seed;out.id=out.left[0].id;
    out.second=out.right[0].id;
    out.secondSeed=out.right[0].seed;
    out.mix=15+Math.floor(r()*71);
  }else if(a.mix!==undefined){
    out.secondSeed=Math.floor(r()*2147483647);
    if(out.left)out.left=out.left.map((o,i)=>({...o,seed:out.seed+i}));
    if(out.right)out.right=out.right.map((o,i)=>({...o,seed:out.secondSeed+i}));
  }
  for(const [k,[,lo,hi,step]] of Object.entries(fields)){
    if(locks.has(k))continue;
    const base=b?a[k]+(b[k]-a[k])*r():a[k];
    const v=base+(r()+r()-1)*(hi-lo)*strength;
    out[k]=+clamp(Math.round(v/step)*step,lo,hi).toFixed(2);
  }
  return out;
}
// One field on a cylinder. Periodic copies let every cut straddle an insert edge.
function relief(p){
  const rng=random(p.seed),family=Math.floor(p.id/3),k=p.repeat?3:1,
    period=TAU/k, n=p.count*3/k, h=p.height-4, w=p.wild/100, e=p.soft/100,
    angle=p.flow*Math.PI/180, scale=p.mouth*.54, pitch=period*scale/n;
  const rows=family===1?2:family===3?6:7, spacing=family===1?.44:family===3?.17:.18;
  const points=[],swells=[];
  for(let j=-1;j<=rows;j++){
    for(let i=0;i<n;i++){
      const cx=(i+((j+2)%2)*.48+(rng()-.5)*w*.91)*pitch;
      const cz=(j+(rng()-.5)*w*.89)*spacing;
      points.push([cx,cz,1+(rng()-.5)*.38*w]);
    }
  }
  for(let i=0;i<p.count;i++)swells.push([rng()*TAU,rng()*TAU,rng(),rng()]);
  const circumference=period*scale;
  const blend=.009+e*e*.92;
  return (a,t)=>{
    const q=a*k, upper=1-p.quiet/100+.06*w*sin(q+.4)+.032*w*cos(q*3);
    const mask=smooth(.015,.205,t)*(1-smooth(.89,.99,t))*(1-smooth(upper-.2,upper+.05,t));
    if(mask===0||!p.depth)return 0;
    let f=0;
    if(family===4 || family===5){
      // Low, overlapping shelves on the lower belly. The crest is rounded
      // on both sides and its height varies continuously across the split.
      const snow=family===4;
      const length=snow?.196:.123;
      const width=length/(1+.12*(p.count-1));
      let bank=0;
      for(let j=0;j<p.count;j++){
        const [u,v,b,c]=swells[j];
        const turn=q+(j%2)*Math.PI+.9*w*(b-.5)+.25;
        const amp=(snow?.019:.003)+(snow?.34:.17)*sin(angle);
        const z0=.134+(.82-p.quiet*.01)*(j+.5)/p.count;
        const track=z0+amp*sin(turn)+w*(snow?.035:.023)*sin(2*q+u);
        const span=(t-track)/width;
        const cap=.055+e*.16;
        const arch=sqrt(span*span+cap*cap)-cap;
        const envelope=max(0,1-arch);
        const strength=.84+.14*cos(q+v)+.05*cos(2*q+c);
        const blade=strength*envelope*(.82-.15*span);
        const round=.05+e*.26;
        bank=max(bank,blade)+max(0,round-abs(bank-blade))**2/(4*round)*min(1,blade*6);
      }
      // Fade completely before the fingertip band, including at the seams.
      const pad=1-smooth(.86-p.quiet/100,1-p.quiet/100,t);
      return p.depth*mask*pad*bank;
    }
    if(family===2){
      // Intersect the envelopes of wind-cut banks, with a sharp lee face.
      for(let i=0;i<swells.length;i++){
        const [u,v,b,c]=swells[i];
        const crest=.10+(.75-p.quiet*.004)*(i+.65)/p.count+
           (.035+.155*abs(sin(angle)))*sin(q+u+(p.flow*.022))+.045*w*cos(q*2+v);
        const z=(t-crest)*(.8+p.count*.15);
        const d=z/(z<0?.205+e*.08:.084+e*.14);
        const lane=exp(-d*d)*(.68+.28*cos(q+v)+.15*b);
        const cut=lane*(1+.18*w*sin(q*3+c*6));
        f=max(f,cut)+max(0,blend-abs(f-cut))**2/(4*blend)*min(1,cut*4);
      }
      return p.depth*mask*(.19-f);
    }
    // Distance to the nearest irregular tool centres, in a sheared chart.
    const x=a*scale-h*(t-.35)*Math.tan(angle)*.76+
      pitch*w*(.13*sin(8*t+q)+.06*sin(17*t-q*2));
    const y=t+w*(.033*sin(q+5*t)+.018*cos(3*q-4*t));
    let d=5;
    for(const [cx,cy,weight] of points){
      const dy=(y-cy)/spacing;
      if(abs(dy)>1.35)continue;
      let dx=x-cx;dx=(dx-circumference*Math.round(dx/circumference))/pitch;
      if(abs(dx)>1.4)continue;
      const val=(dx*dx+dy*dy)*weight;
      const overlap=max(0,blend-abs(d-val));
      d=min(d,val)-overlap*overlap/(4*blend);
    }
    const amplitude=family===1?1.68:family===3?1.52:1.35;
    let cut=clamp(.78-amplitude*d,-.25,1.2);
    if(family===3)cut=.84*cut+.16*cos(14*t-2*q+.7*sin(q));
    return -p.depth*mask*(cut-.17);
  };
}
export function combine(p,group){
  if(!group)return relief(p);
  const cuts=group.map(o=>({w:o.w,fn:relief({...p,id:o.id,seed:o.seed})}));
  if(cuts.length===1)return cuts[0].fn;
  return (a,t)=>{
    let value=0;
    for(const cut of cuts)value+=cut.w*cut.fn(a,t);
    return value;
  };
}
export function geometry(p,n=360,m=120,positive=false,override=null){
  if(!valid(p)||n%3)throw Error('Invalid cup settings or sampling');
  const first=combine(p,p.left), other=p.mix===undefined?null:combine({...p,id:p.second,seed:p.secondSeed},p.right);
  const carve=override || (other?(a,t)=>first(a,t)*(1-p.mix/100)+other(a,t)*p.mix/100:first);
  const F=p.foot/2, H=p.height, R=p.mouth/2;
  const coords=[],indices=[],paint=[],seams=[],rings=[],sector=n/3;
  let capacity=0, maxRadius=0, maxZ=0, outerEnd=0;
  const row=()=>rings.push(coords.length/3);
  function add(a,r,z,occlusion,deposit=0){
    coords.push(r*sin(a),-r*cos(a),z);
    paint.push(occlusion,deposit,0);maxRadius=max(maxRadius,r);maxZ=max(z,maxZ);
  }
  function circle(r,z,shade){
    row();for(let i=0;i<n;i++)add(TAU*i/n,r,z,shade);
  }
  // Solid, level base has no recessed foot that would trap a side-pulled mold.
  circle(F-1,0,.54);circle(F-.36,.055,.63);circle(F-.1,.29,.72);circle(F,.64,.79);
  circle(F+.10,2.45,.72);circle(F+.32,2.85,.62);
  const rim=1.05, steps=n/3, wall=2.25;
  const outside=Array.from({length:n},()=>[]);
  const a=i=>TAU*i/n, phase=i=>p.repeat?TAU*(i%steps)/steps:a(i);
  const wave=i=>p.wave*(.68*sin(phase(i)+.7)+.32*sin(phase(i)*2+2));
  const height=(i,t)=>3+(H-rim-3)*t+wave(i)*smooth(.64,1,t);
  function radius(i,t){
    const q=phase(i), b=F+.68, swell=R+p.belly;
    const u=clamp(t/.48), roll=sqrt(max(0,u*(2-u)));
    return b+(swell-b)*roll-p.belly*smooth(.48,1,t)+p.flare*smooth(.81,1,t)
      +p.uneven*(.64*cos(q-.7+t*2)+.36*sin(q*2+t))*smooth(.015,.35,t);
  }
  for(let j=0;j<=m;j++){
    row();const t=j/m;
    for(let i=0;i<n;i++){
      const v=p.repeat && i>=steps?outside[i%steps][j]:carve(a(i),t);
      outside[i][j]=v;
      add(a(i),radius(i,t)+v,height(i,t),.69+.31*smooth(0,.3,t),-v);
    }
  }
  outerEnd=rings.length;
  for(let s=0;s<3;s++){
    const i=s*sector+sector/2;
    const line=[];
    for(const start of rings)line.push(...coords.slice((start+i)*3,(start+i)*3+3));
    seams.push(line);
  }
  if(!positive){
    for(let j=1;j<=10;j++){
      row();
      const u=j*Math.PI/10;
      for(let i=0;i<n;i++)add(a(i),radius(i,1)-rim*(1-cos(u)),height(i,1)+rim*sin(u),1,-.45*sin(u));
    }
    // Smooth inner bowl, recessed by a conservative allowance for the deepest cut.
    // It is a visual volume estimate, not a prediction of slip buildup.
    const prev=[];
    for(let j=m-1;j>=0;j--){
      row();const t=j/m;
      for(let i=0;i<n;i++){
        const z=height(i,t)+(1-t)*4.5;
        const upper=1-p.quiet/100+.065;
        const allowance=p.depth*(1-smooth(upper-.18,upper+.05,t));
        const r=radius(i,t)-2*rim-(wall-2*rim)*(1-t)-allowance*(1-smooth(.84,1,t));
        add(a(i),r,z,.61+.34*t,.22+.45*(1-t));
        const [lastZ,lastR]=prev[i]||[height(i,1),radius(i,1)-2*rim];
        capacity+=(lastZ-z)*Math.PI*(lastR*lastR+r*r)/2/n/1000;
        prev[i]=[z,r];
      }
    }
  }
  const bottom=coords.length/3;add(0,0,0,.58);
  const top=coords.length/3;add(0,0,positive?H-rim:7.5,.61,.67);
  const end=rings.at(-1);
  for(let i=0;i<n;i++){
    const b=(i+1)%n;
    indices.push(bottom,b,i,top,end+i,end+b);
  }
  // Signed projected triangle area for three horizontal pulls. Ignore the
  // horizontal floor and rolled lip, which require their own tooling review.
  let flagged=0,checked=0;
  function tri(i,j,l,check,dx,dy){
    indices.push(i,j,l);
    if(!check)return;
    checked++;
    i*=3;j*=3;l*=3;
    const ux=coords[j]-coords[i],uy=coords[j+1]-coords[i+1],uz=coords[j+2]-coords[i+2];
    const vx=coords[l]-coords[i],vy=coords[l+1]-coords[i+1],vz=coords[l+2]-coords[i+2];
    if((uy*vz-uz*vy)*dx+(uz*vx-ux*vz)*dy < -1e-9){
      flagged++;paint[i+2]=paint[j+2]=paint[l+2]=1;
    }
  }
  for(let i=0;i<n;i++){
    const dir=Math.round((i+.5)/sector)*third,dx=sin(dir),dy=-cos(dir);
    for(let j=1;j<rings.length;j++){
      const b=rings[j-1]+i,c=rings[j-1]+(i+1)%n;
      tri(b,c,c+n,j<outerEnd,dx,dy);tri(b,c+n,b+n,j<outerEnd,dx,dy);
    }
  }
  return {position:new Float32Array(coords),color:new Float32Array(paint),index:new Uint32Array(indices),
    capacity,maxRadius,maxZ,seams,flagged,checked,outerEnd,n};
}
export function stl(mesh,scale=1){
  const {position:pos,index}=mesh;
  const data=new ArrayBuffer(84+index.length/3*50),view=new DataView(data);
  view.setUint32(80,index.length/3,true);
  let offset=84;
  function write(v){view.setFloat32(offset,v,true);offset+=4}
  for(let i=0;i<index.length;i+=3){
    const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3;
    const x=pos[b]-pos[a],y=pos[b+1]-pos[a+1],z=pos[b+2]-pos[a+2],
      u=pos[c]-pos[a],v=pos[c+1]-pos[a+1],w=pos[c+2]-pos[a+2];
    const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u,norm=Math.hypot(nx,ny,nz)||1;
    write(nx/norm);write(ny/norm);write(nz/norm);
    for(const j of [a,b,c])for(let k=0;k<3;k++)write(pos[j+k]*scale);
    offset+=2;
  }
  return data;
}
