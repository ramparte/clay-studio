// This module receives pixels from a local canvas only. The saved recipe is 33 ratios.
export function outline({width:w,height:h,data},threshold=53,side='both',edges=false){
 const N=w*h,mask=new Uint8Array(N),queue=new Int32Array(N);
 const rgb=i=>[data[4*i],data[4*i+1],data[4*i+2]];
 const median=a=>a.sort((a,b)=>a-b)[a.length>>1];
 function patch(x,y){
   const samples=[];
   for(let i=x;i<x+5;i++)for(let j=y;j<y+5;j++)samples.push(rgb(j*w+i));
   return [0,1,2].map(k=>median(samples.map(c=>c[k])));
 }
 const [l,r,L,R]=[patch(0,0),patch(w-5,0),patch(0,h-5),patch(w-5,h-5)];
 for(let i=0;i<N;i++){
  if(edges){
   // Sharp transitions hold up better than a color mask on pale clay with a diffuse shadow.
   const x=i%w,y=Math.floor(i/w);
   if(x<2||x>=w-2||y<2||y>=h-2)continue;
   let contrast=0;
   for(let c=0;c<3;c++){
    const j=4*i+c;
    contrast+=(data[j-8]-data[j+8])**2+(data[j-w*8]-data[j+w*8])**2;
   }
   mask[i]=contrast>threshold**2*.42?1:0;
   continue;
  }
  const u=(i%w)/w,v=(i/w|0)/h;
  let d=0;
  for(let c=0;c<3;c++){
    const back=(l[c]*(1-u)+r[c]*u)*(1-v)+(L[c]*(1-u)+R[c]*u)*v;
    d+=(data[i*4+c]-back)**2;
  }
  mask[i]=d>threshold**2*2&&data[i*4+3]>80?1:0;
 }
 let best=[];
 for(let i=0;i<N;i++){
   if(mask[i]!==1)continue;
   queue[0]=i;mask[i]=2;let size=1;
   for(let j=0;j<size;j++){
    const k=queue[j];
    for(const b of [k-w,k+w,k%w?k-1:-1,k%w===w-1?-1:k+1]){
     if(mask[b]===1){mask[b]=2;queue[size++]=b}
    }
   }
   if(size>best.length)best=queue.slice(0,size);
 }
 const error=()=>{throw Error('Try a side view against a plain, contrasting background, or adjust sensitivity.')};
 if(best.length<N*(edges?.003:.012)||best.length>N*.94)error();
 const left=Array(h).fill(w),right=Array(h).fill(-1);
 let top=h,base=0;
 for(const i of best){
  const y=i/w|0,x=i%w;
  left[y]=Math.min(left[y],x);right[y]=Math.max(right[y],x);top=Math.min(top,y);base=Math.max(base,y);
 }
 if(base-top<15)error();
 // Skip the short arcs across a foreshortened mouth and a rounded foot.
 const span=right.map((x,j)=>x-left[j]);
 const size=Math.max(...span);
 const trim=Math.floor((base-top)*.06);
 for(let i=0;i<trim&&span[top]<size*.69;i++)top++;
 for(let i=0;i<trim&&span[base]<size*.49;i++)base--;
 const center=median(left.slice(top,base).map((x,i)=>(x+right[top+i])/2));
 const widths=Array.from({length:33},(_,i)=>{
  const y=Math.round(base-(base-top)*i/32),a=[];
  for(let j=Math.max(top,y-3);j<=Math.min(base,y+3);j++)
   a.push(side==='left'?2*(center-left[j]):side==='right'?2*(right[j]-center):right[j]-left[j]);
  return median(a);
 });
 const max=Math.max(...widths);if(max<10)error();
 const curve=widths.map((x,i)=>Math.max(.08,Math.min(1,((widths[i-1]??x)+x*3+(widths[i+1]??x))/(5*max))));
 return {curve,ratio:(base-top)/max,center,top,base,max};
}
export async function pixels(file){
 const img=new Image(),url=URL.createObjectURL(file);
 try{
   img.src=url;await img.decode();
   const canvas=document.createElement('canvas'),scale=Math.min(1,480/Math.max(img.width,img.height));
   canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);
   if(Math.min(canvas.width,canvas.height)<16)throw Error('Image too narrow');
   const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.drawImage(img,0,0,canvas.width,canvas.height);
   return ctx.getImageData(0,0,canvas.width,canvas.height);
 }finally{URL.revokeObjectURL(url)}
}
