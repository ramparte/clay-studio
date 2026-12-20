import {combine,random} from './legacy.mjs';
const {sin,cos,abs,max,min,sqrt,exp,PI}=Math,TAU=PI*2;
const clamp=x=>max(0,min(1,x));
export const patterns={
  plain:'Uncarved',cells:'Eroded cells',knife:'Carved clay',snow:'Windblown snow',hybrid:'Hybrid',drift:'Soft drifts',strata:'Horizontal strata',
  pleat:'Fan pleats',tiles:'Cut diamonds',stars:'Eight-point stars',braid:'Interlaced waves',moiré:'Interference',
  rock:'Fractal terraces',agate:'Agate',ripple:'Water rings',seed:'Seed spiral',fern:'Branching veins',coral:'Reaction diffusion',
  pinch:'Thumbprints',grain:'Wood grain',fold:'Folded silk',crystal:'Crystalline fans'
};
const ids=Object.keys(patterns);
export const textureOf=p=>p.texture||ids[1+Math.floor(p.id/3)];
const fields=new Map();
// Periodic Gray–Scott simulation. Cache concentration fields across mesh resolutions.
function coral(seed){
  if(fields.has(seed))return fields.get(seed);
  const N=64,r=random(seed),L=N*N;
  let a=new Float32Array(L).fill(1),b=new Float32Array(L),c=a.slice(),d=b.slice();
  for(let j=0;j<24;j++){
    const h=Math.floor(r()*L);
    for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++)b[(h+y*N+x+L)%L]=.94;
  }
  for(let step=0;step<420;step++){
    for(let i=0;i<L;i++){
      const left=i%N===0?i+N-1:i-1,right=i%N===N-1?i-N+1:i+1,
        up=(i+N)%L,down=(i+L-N)%L;
      const ab=a[i]*b[i]*b[i];
      c[i]=a[i]+.16*(a[left]+a[right]+a[up]+a[down]-4*a[i])-ab+.035*(1-a[i]);
      d[i]=b[i]+.08*(b[left]+b[right]+b[up]+b[down]-4*b[i])+ab-.095*b[i];
    }
    [a,c]=[c,a];[b,d]=[d,b];
  }
  const fn=(x,y)=>{
    x=N*(x-Math.floor(x));y=N*(y-Math.floor(y));
    const u=x|0,v=y|0,du=x-u,dv=y-v;
    const at=j=>b[(j%N)*N+u]*(1-du)+b[(j%N)*N+(u+1)%N]*du;
    return (at(v)*(1-dv)+at(v+1)*dv)*3-.48;
  };
  if(fields.size>=12)fields.delete(fields.keys().next().value);
  fields.set(seed,fn);return fn;
}
function one(p,kind){
  if(kind==='plain')return ()=>0;
  const i=ids.indexOf(kind);
  if(i<=6){
    if(kind===ids[1+Math.floor(p.id/3)]){
      const first=combine(p,p.left);
      if(p.mix===undefined)return first;
      const other=combine({...p,id:p.second,seed:p.secondSeed},p.right);
      return (a,t)=>(first(a,t)*(100-p.mix)+other(a,t)*p.mix)/100;
    }
    return combine({...p,id:(i-1)*3+1},null);
  }
  const q=random(p.seed)()*TAU,k=p.repeat?3:1,n=p.count*3/k,soft=p.soft/100,w=p.wild/100;
  const field=kind==='coral'?coral(p.seed):null;
  const crest=x=>sqrt(x*x+.001+.21*soft);
  return (a,t)=>{
    const u=a*k, v=t*TAU, x=n*u+q+p.flow*t*.19+w*.92*sin(2*u+v),y=v*(1+n*.53)+q+w*.68*sin(u-v);
    let z=0;
    switch(kind){
      case 'pleat':z=.85-1.45*crest(sin(x));break;
      case 'tiles':z=1-1.45*max(crest(sin(x*.5)),crest(cos(y*.5)));break;
      case 'stars':{const X=cos(x),Y=cos(y);z=cos(8*Math.atan2(X,Y))*exp(-1.5*(X*X+Y*Y))+.16*(X+Y);break}
      case 'braid':z=max(sin(x+y),sin(x-y))-.34;break;
      case 'moiré':z=(sin(x+y)+sin(x-y*.72+cos(3*u)))/2;break;
      case 'rock':for(let j=1;j<=8;j*=2)z+=cos(x*j+sin(y*j))*sin(y*j+cos(u*j))*.6/j;z=Math.tanh(2*z);break;
      case 'agate':z=sin(1.65*y+3*sin(u+v)+1.65*sin(2*u-v)+.5*cos(x));break;
      case 'ripple':z=cos(12*sqrt(.01+1-cos(u+q)+(t-.44)**2*6));break;
      case 'seed':z=.96*exp(-2*(2-cos(x+sin(y))-cos(y+2*sin(x))))-.27;break;
      case 'fern':{const b=sin(x*.5),f=sin(y-4*abs(b));z=max(exp(-48*b*b),.7*exp(-23*f*f)*(1-abs(b)))-.2;break}
      case 'coral':z=field(x/(TAU*n)*max(1,Math.round(n/5)),t*1.4);break;
      case 'pinch':z=.13-exp(-1.8*(2-cos(x)-sin(y+sin(u))));break;
      case 'grain':z=.75*sin(x*2+3*sin(u+v)+sin(3*v+u))+.2*sin(x*6+sin(v));break;
      case 'fold':z=sin(x+2*cos(u+v))*.54+.31*cos(y+sin(x));break;
      case 'crystal':z=1-1.22*max(crest(sin(x)),crest(cos(y+.8*sin(x))));break;
    }
    const env=clamp(t*8)*clamp((1-p.quiet*.01-t)*7);
    return p.depth*env*env*(3-2*env)*Math.tanh(z*(1.65-soft*.9));
  };
}
export function relief(p){
  const first=one(p,textureOf(p)),second=p.layer?one(p,p.layer):null;
  const mix=second?(p.blend??35)/100:0;
  const warp=(p.warp??0)*.003/(p.repeat?3:1);
  return (a,t)=>{
    const b=a+warp*sin(8*t+sin(a*(p.repeat?3:1)));
    return first(b,t)*(1-mix)+(second?second(b,t)*mix:0);
  };
}
