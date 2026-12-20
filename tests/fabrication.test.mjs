import {test} from 'node:test';
import assert from 'node:assert/strict';
import {outline} from '../web/tea/photo.mjs';
import {layout,tooling,unroll,profileSVG} from '../web/tea/make.mjs';
import {transfer,preset,geometry} from '../web/tea/form.mjs';
test('extract a taper and reject a blank frame',()=>{
 const w=128,h=128,rgb=new Uint8ClampedArray(w*h*4).fill(255);
 assert.throws(()=>outline({width:w,height:h,data:rgb},60));
 for(let y=12;y<113;y++)for(let x=0;x<w;x++)if(Math.abs(x-64)<17+y*.25)rgb.fill(22,4*(y*w+x),4*(y*w+x)+3);
 const o=outline({width:w,height:h,data:rgb},60);
 assert.equal(o.curve.length,33);assert.ok(o.curve[0]>.95&&o.curve[32]<.52);
});
test('rectangular panel dimensions and paired seams',()=>{
 const p=transfer(preset(7),'box');
 Object.assign(p,{base:100,lip:100,corner:0,rim:0,bow:0,depth:0,aspect:100});
 const u=unroll(p,0);
 assert.equal(u.panels.length,4);assert.ok(u.error<.001);
 assert.ok(Math.abs(u.panels[0].left.at(-1)[1]-108)<.01);
 assert.ok(layout(p,12).includes('mm'));assert.ok(profileSVG(p,12).includes('mm'));
});
test('tools have paired edges',()=>{
 for(const k of ['cup','bowl','box'])for(const tool of ['hump','mold','insert']){
   const mesh=tooling(transfer(preset(8),k),tool,0);const set=new Set();
   const idx=mesh.index;
   for(let j=0;j<idx.length;j+=3)for(let i=0;i<3;i++){
     let a=idx[j+i],b=idx[j+(i+1)%3];assert.notEqual(a,b);
     if(!set.delete(b+','+a))set.add(a+','+b);
   }
   assert.equal(set.size,0,tool);
 }
});
test('edge trace ignores a diffuse ground shadow',()=>{
 const w=200,h=200,data=new Uint8ClampedArray(w*h*4).fill(255);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const value=y>=32&&y<150&&x>=50&&x<150?180:235-38*Math.exp(-((x-100)**2/3000+(y-155)**2/380));
  data.fill(value,4*(y*w+x),4*(y*w+x)+3);
 }
 const o=outline({width:w,height:h,data},24,'both',true);
 assert.ok(o.base<=152&&o.top>=29);assert.ok(Math.abs(o.max-100)<5);
});
