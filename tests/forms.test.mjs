import {test} from 'node:test';
import assert from 'node:assert/strict';
import {kinds,transfer,geometry,valid,patterns,variations} from '../web/tea/form.mjs';
import * as old from '../web/tea/legacy.mjs';
function closed(g){
 assert.ok(g.position.every(Number.isFinite));const edges=new Set();
 const idx=g.index;
 for(let i=0;i<idx.length;i+=3)for(let j=0;j<3;j++){
  const a=idx[i+j],b=idx[i+(j+1)%3];
  assert.notEqual(a,b);assert.ok(!edges.has(a+','+b));
  if(!edges.delete(b+','+a))edges.add(a+','+b);
 }
 assert.equal(edges.size,0);
}
test('unchanged legacy cups',()=>{
 for(let i=0;i<18;i++){
 const p=old.preset(i);assert.ok(valid(p));
 assert.deepEqual(geometry(p,72,30).position,old.geometry(p,72,30).position);
 }
});
test('move surfaces between classes',()=>{
 const start=old.preset(16);
 for(const k of Object.keys(kinds)){
  const p=transfer(start,k);assert.equal(p.seed,start.seed);assert.ok(valid(p),k);
  closed(geometry(p,72,30));
  for(const name of Object.keys(patterns)){
   const q={...p,texture:name};
   assert.ok(valid(q),name);
   const g=geometry(q,36,18);assert.ok(g.position.every(Number.isFinite));
  }
 }
});
test('nine alternatives retain locks',()=>{
 const p=transfer(old.preset(10),'bowl');
 for(const mode of ['form','surface','glaze','refine','explore','family','taste']){
  const kids=variations({p,finish:1},mode,new Set(['depth']),.4,[]);
  assert.equal(kids.length,9);
  for(const child of kids){assert.ok(valid(child.p));assert.equal(child.p.depth,p.depth);if(mode==='glaze')assert.deepEqual(child.p,p)}
 }
});
import {cross,invented,random} from '../web/tea/form.mjs';
import {relief} from '../web/tea/surfaces.mjs';
test('cross two parent recipes and layer a legacy surface',()=>{
 const a=transfer(old.preset(14),'box'),b={...transfer(old.preset(6),'plate'),texture:'agate'};
 const q=cross(a,b,new Set(['depth']));
 assert.ok(valid(q));assert.equal(q.depth,a.depth);assert.equal(q.layer,'agate');
 assert.notEqual(relief({...a,layer:'knife',blend:100})(.5,.4),relief(a)(.5,.4));
});
test('invent, blend and refine a silhouette without changing its surface',()=>{
 const r=random(123),p=invented({...old.preset(10),texture:'fern'},r);
 const set=variations({p,finish:2},'form',new Set(),.5,[],r);
 for(const {p:q} of set){
  assert.ok(valid(q));assert.notDeepEqual(q.curve,p.curve);
  const b=transfer(q,'box');assert.equal(b.texture,p.texture);assert.deepEqual(b.curve,q.curve);
 }
});
