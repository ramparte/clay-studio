import {kinds,kindOf,isPanel,patterns,textureOf,transfer,invented,fields,formKeys,surfaceKeys,preset,geometry,random,valid,variations,cross,stl} from './form.mjs';
import {live,thumbnail,finishes} from './studio.mjs';
import {outline,pixels} from './photo.mjs';
import {layout,unroll,profileSVG,tooling} from './make.mjs';
const name=p=>kinds[kindOf(p)][0];
const levels=['Subtle','Expressive','Dramatic'];
const $=id=>document.getElementById(id);
const make=(tag,parent,txt='')=>{const e=document.createElement(tag);e.textContent=txt;parent.append(e);return e};
const pad=i=>String(i+1).padStart(2,'0');
const pressed=(e,t)=>e.setAttribute('aria-pressed',t?'true':'false');
const key=p=>JSON.stringify(p);
const store='clay.studio.1';
let state={};
try{state=JSON.parse(localStorage.getItem(store)||'{}')}catch{}
let current=valid(state.p)?state.p:transfer(preset(14),"bowl");
let finish=finishes[state.finish]?state.finish:1;
let saved=(state.saved||[]).filter(o=>valid(o.p)&&finishes[o.finish]);
let batch=(state.batch||[]).filter(o=>valid(o.p)&&finishes[o.finish]),source='studies',locks=new Set(state.locks||[]);
let data,sliderFrame,toastTimer,version=0,history=[],parents=[];
const remember=()=>{
  try{localStorage.setItem(store,JSON.stringify({p:current,finish,saved,trash,batch,locks:[...locks],shrink:$('shrink').value,trail,branch}))}
  catch{notify('Storage unavailable. Export a recipe to keep this design.')}
};
function notify(msg){
  $('note').textContent=msg;clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>$('note').textContent='',3000);
}
const onStudio=document.documentElement.dataset.studio==='yes';
const pendingKey=store+'.outbox.', archiveKey=store+'.beforeStudio';
let trash=(state.trash||[]).filter(o=>valid(o.p)&&finishes[o.finish]);
let syncing=false,connection=onStudio?'Connecting to Studio…':'Saved on this browser';
let group='', deleted=false, memoryQueue=[], awaitingImport=false;
const labelOf=o=>o.name||name(o.p)+' · '+(o.seq?'#'+o.seq:pad(o.p.id));
function statusLabel(text){
  connection=text;$('cloud').textContent=text;
  if($('syncLabel'))$('syncLabel').textContent=text;
}
function enqueue(action,items){
  if(!onStudio)return;
  const op={action,items:JSON.parse(JSON.stringify(items)),token:crypto.randomUUID()};
  const k=pendingKey+String(Date.now())+'-'+op.token;
  try{localStorage.setItem(k,JSON.stringify(op))}
  catch{memoryQueue.push([k,op]);notify('Storage full. Keep this page open until sync finishes.')}
}
function outbox(){
  const queued=[...memoryQueue];
  try{
    for(const k of Object.keys(localStorage).filter(k=>k.startsWith(pendingKey))){
      const value=localStorage.getItem(k);if(value)queued.push([k,JSON.parse(value)]);
    }
  }catch{}
  return queued.sort(([a],[b])=>a.localeCompare(b));
}
function migrate(){
  if(!onStudio||!saved.length)return;
  try{
    if(!localStorage.getItem(archiveKey))localStorage.setItem(archiveKey,JSON.stringify(state.saved));
  }catch{}
  const original=saved.filter(o=>!o.seq).map(o=>({...o,shrink:o.shrink??(Number(state.shrink)||12)})).reverse();
  if(!original.length)return;
  for(let i=0;i<original.length;i+=50)enqueue('import',original.slice(i,i+50));
  awaitingImport=true;
}
function pushChange(action,cup){
  enqueue(action,[cup]);remember();syncLibrary();
}
async function syncLibrary(){
  if(!onStudio||syncing)return;
  syncing=true;
  try{
    let latest;
    do{
      const queue=outbox().slice(0,10);
      if(queue.length)statusLabel('Syncing to Studio…');
      const options={cache:'no-store',signal:AbortSignal.timeout(20000)};
      if(queue.length)Object.assign(options,{method:'POST',headers:{'Content-Type':'application/json','X-Tea-Sync':'1'},body:JSON.stringify(queue.map(([,op])=>op))});
      const response=await fetch('/api/favorites',options);
      if(!response.ok)throw Error('Sync request failed');
      latest=(await response.json()).cups;
      if(!Array.isArray(latest)||!latest.every(o=>valid(o.p)&&finishes[o.finish]))throw Error('Invalid response');
      for(const [k] of queue){
        try{localStorage.removeItem(k)}catch{}
        memoryQueue=memoryQueue.filter(([id])=>k!==id);
      }
    }while(outbox().length);
    const active=latest.filter(o=>!o.removed),removed=latest.filter(o=>o.removed);
    const changed=key(active)!==key(saved)||key(removed)!==key(trash);
    if(changed){
      saved=active;trash=removed;remember();
      if(source==='saved'&&!$('organize').open){
        const offset=$('shelf').scrollTop;
        const chosen=parents.map(key);
        shelf('saved');$('shelf').scrollTop=offset;
        for(const el of $('shelf').querySelectorAll('.thumb')){
          if(chosen.includes(el.dataset.key))el.parentNode.querySelector('.pick input')?.click();
        }
      }else selection();
    }
    statusLabel(saved.length+' saved on Studio · Synced');
    if(awaitingImport){notify(connection);awaitingImport=false}
  }catch{
    const message=outbox().length?'Pending sync · Tap to retry':'Studio unavailable · Tap to retry';
    if(connection!==message)notify(message);
    statusLabel(message);
  }finally{syncing=false}
}
function editFavorite(o){
  const dlg=$('organize');
  $('cupName').value=o.name||'';$('cupName').placeholder=labelOf(o);
  $('cupGroup').value=o.collection||'';
  $('knownGroups').replaceChildren();
  for(const g of new Set(saved.map(x=>x.collection).filter(Boolean)))make('option',$('knownGroups'),g).value=g;
  $('applyName').onclick=()=>{
    o.name=$('cupName').value.trim();o.collection=$('cupGroup').value.trim();
    dlg.close();group=o.collection||'';pushChange('edit',o);shelf('saved');
  };
  $('removeCup').onclick=()=>{
    dlg.close();saved=saved.filter(v=>v!==o);trash.unshift(o);
    group='';pushChange('remove',o);shelf('saved');notify('Moved to Recently Deleted');
  };
  dlg.showModal();
}
function savedShelf(s){
  const row=make('div',s);row.className='row';
  make('h3',row,deleted?'Recently Deleted':'Saved pieces');
  if(deleted||trash.length){
    const toggle=make('button',row,deleted?'Back':'Deleted ('+trash.length+')');
    toggle.onclick=()=>{deleted=!deleted;group='';shelf('saved')};
  }
  const indicator=make('button',s,connection);indicator.id='syncLabel';
  indicator.title='Check for updates';indicator.onclick=syncLibrary;
  if(!deleted){
    const groups=[...new Set(saved.map(o=>o.collection).filter(Boolean))].sort();
    if(!groups.includes(group))group='';
    if(groups.length){
      const menu=make('select',s);menu.id='groupFilter';menu.setAttribute('aria-label','Collection');
      make('option',menu,'All collections').value='';
      for(const g of groups)make('option',menu,g).value=g;
      menu.value=group;menu.onchange=()=>{group=menu.value;shelf('saved')};
    }
    make('p',s,saved.length?'Tap a name to organize, or borrow just the surface.':'Save a design to compare it here.');
  }
  const grid=make('div',s);grid.className='grid pair';
  (deleted?trash:saved).forEach((o,i)=>{
    if(group&&o.collection!==group)return;
    const wrap=make('div',grid);wrap.style.minWidth='0';
    thumb(wrap,o.p,o.finish,o.seq?'#'+o.seq:pad(i),o.shrink);
    const title=make('button',wrap,labelOf(o)+(deleted?'':' ✎'));title.className='cupLabel';
    if(!deleted){
      title.onclick=()=>editFavorite(o);
      const pick=parentPicker(wrap,o.p);
      const borrow=make('button',pick,'Use cut');
      borrow.title='Borrow surface on this form';
      borrow.onclick=()=>{
        const q={...current};
        for(const k of [...surfaceKeys,'id','layer','texture','seed','mix','second','secondSeed','left','right','repeat']){
          if(o.p[k]!==undefined)q[k]=o.p[k];else delete q[k];
        }
        change(q,finish,false,'Borrow surface');phoneLibrary(false);
      };
    }else{
      title.disabled=true;
      const restore=make('button',wrap,'Restore');
      restore.onclick=()=>{trash=trash.filter(x=>x!==o);saved.unshift(o);deleted=false;pushChange('restore',o);shelf('saved')};
    }
  });
}

const cache=new Map();
let stage;
try{stage=live($('cup'))}catch(e){$('note').textContent='3D requires WebGL. Try a browser with hardware acceleration enabled.';throw e}
let trail=state.trail||[],branch=state.branch??null,anchor=structuredClone(current);
function historyPush(){
  history.push({p:{...current},finish,branch});if(history.length>60)history.shift();
  $('undo').disabled=false;
}
function record(reason){
  const item=trail.find(n=>n.id===branch);
  if(item&&key(item.p)===key(current)&&item.finish===finish)return;
  const id=crypto.randomUUID();
  trail.push({p:structuredClone(current),finish,reason,id,parent:branch});
  branch=id;
  if(trail.length>100)trail.shift();
}
function change(p,f=finish,reset=false,reason='Edit'){
  if(!valid(p))return notify('This recipe cannot be opened.');
  record('Before edit');historyPush();current={...p};finish=f;
  if(reset)anchor=structuredClone(current);
  record(reason);redraw(reset);
}
function draw(reset=false,preview=false){
  data=preview?(innerWidth<=700?geometry(current,120,44):geometry(current,180,60)):geometry(current);
  stage.display(data,finish,$('marks').checked,$('risk').checked,reset);
  let x=Infinity,y=Infinity,X=-Infinity,Y=-Infinity;
  for(let j=0;j<data.position.length;j+=3){
    x=Math.min(x,data.position[j]);X=Math.max(X,data.position[j]);y=Math.min(y,data.position[j+1]);Y=Math.max(Y,data.position[j+1]);
  }
  const dim=(scale=1)=>[X-x,Y-y,data.maxZ].map(v=>(v*scale).toFixed(1)).join(' × ')+' mm';
  $('dimensions').textContent=dim()+'   ·   ≈ '+Math.round(data.capacity)+' ml';
  $('seamNote').textContent=isPanel(current)?'Seams show panel joins. Red checks use three fixed horizontal mold pulls, independent of panel count.':'Three radial pulls on the sampled outer wall. Review lip, base and clearance separately.';
  $('report').textContent=data.flagged?data.flagged+' of '+data.checked+' triangles face against the pull.':'No reversed triangles on the sampled wall.';
  $('report').className=data.flagged?'warn':'';
  $('wet').textContent=shrinkOK()?'Wet envelope ≈ '+dim(scale()):'Enter a shrinkage from 0 to 25%.';
}
function shrinkOK(){return $('shrink').value!==''&&$('shrink').checkValidity()}
function scale(){return 1/(1-Number($('shrink').value)/100)}
function selection(){
  for(const el of $('shelf').querySelectorAll('.thumb')){
    el.classList.toggle('active',source==='studies'?el.dataset.kind===kindOf(current):el.dataset.key===key(current)&&Number(el.dataset.finish)===finish);
  }
  $('total').textContent=saved.length||'';
  $('save').textContent=saved.some(o=>key(o.p)===key(current)&&o.finish===finish)?'♥ Saved':'♡ Save';
}

function redraw(reset=false){
  cancelAnimationFrame(sliderFrame);
  $('undo').disabled=!history.length;
  $('kind').value=kindOf(current);$('method').value=textureOf(current);
  $('layer').value=current.layer||'';
  $('repeat').checked=current.repeat;
  $('family').textContent=name(current);
  $('serial').textContent=patterns[textureOf(current)]+(current.layer?' × '+patterns[current.layer]:'');
  $('dropCurve').hidden=!current.curve;
  $('curveHint').hidden=!current.curve;
  $('curveHint').textContent=kindOf(current)==='cup'?'The classic teacup keeps its original profile. Switch to Tea bowl to blend this outline.':'Lower Outline influence to blend in the vessel profile. At 100% your outline sets the entire side curve.';
  const show=[...formKeys(current),...surfaceKeys];
  for(const k of Object.keys(fields)){
    const el=$(k);if(!el)continue;
    const display=show.includes(k)&&(k!=='blend'||current.layer);
    el.closest('.field').hidden=!display;
    if(display)updateField(k);
  }
  [...$('swatches').children].forEach((b,i)=>pressed(b,i===finish));
  $('finishName').textContent=finishes[finish][0];
  draw(reset);selection();remember();
}
function updateField(k){
  const input=$(k),[,a,b,,unit]=fields[k];
  const value=current[k]??(k==='blend'?35:0);input.value=value;input.style.setProperty('--pct',(value-a)/(b-a)*100+'%');
  $(k+'Value').value=value;
  const lock=$(k+'Lock'),on=locks.has(k);
  pressed(lock,on);
  lock.querySelector('path').setAttribute('d',on?'M5 8V5a4 4 0 018 0v3':'M5 8V5a4 4 0 018 0');
}
function populate(){

  $('shrink').value=state.shrink??12;
  for(const [i,[label]] of Object.entries(kinds))make('option',$('kind'),label).value=i;
  for(const [i,label] of Object.entries(patterns)){
    make('option',$('method'),label).value=i;
    make('option',$('layer'),label).value=i;
  }
  for(const [k,[title,min,max,step]] of Object.entries(fields)){
    const box=make('div',$(surfaceKeys.includes(k)?'cutFields':'shapeFields'));box.className='field';
    const row=make('div',box);row.className='row';
    make('label',row,title).htmlFor=k;
    const entry=make('label',row);entry.className='value';
    const exact=make('input',entry);
    Object.assign(exact,{type:'number',id:k+'Value',min,max,step,inputMode:'decimal'});
    exact.setAttribute('aria-label',title+' value');
    exact.onfocus=()=>exact.select();
    exact.onkeydown=e=>{if(e.key==='Enter')exact.blur()};
    exact.onchange=()=>{
      if(exact.value===''){updateField(k);return}
      slider.value=exact.value;
      slider.oninput();slider.onchange();
    };
    entry.append(fields[k][4]);
    const track=make('div',box);track.className='track';
    const slider=make('input',track);
    Object.assign(slider,{type:'range',id:k,min,max,step});
    const lock=make('button',track);lock.id=k+'Lock';lock.title='Lock '+title.toLowerCase()+' during variations';
    lock.setAttribute('aria-label',lock.title);
    lock.innerHTML='<svg width="15" height="15" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="8" width="12" height="9" rx="2"/><path/></svg>';
    lock.onclick=()=>{if(locks.has(k))locks.delete(k);else locks.add(k);updateField(k);remember()};
    let start;
    slider.oninput=()=>{
      if(!start){historyPush();start=true}
      current[k]=Number(slider.value);updateField(k);
      cancelAnimationFrame(sliderFrame);sliderFrame=requestAnimationFrame(()=>draw(['width','rise','height','mouth'].includes(k),true));
    };
    slider.onchange=()=>{cancelAnimationFrame(sliderFrame);start=false;if(source==='studies'&&(surfaceKeys.includes(k)||k==='curveMix'))shelf(source);record(title);redraw(['width','rise','height','mouth'].includes(k))};
  }
  finishes.forEach(([label,tone,base],i)=>{
    const button=make('button',$('swatches'));
    const dot=make('i',button);dot.style.background='radial-gradient(at 25% 20%, '+tone+', '+base+' 85%)';
    button.setAttribute("aria-label",label);button.title=label+' · illustrative finish';
    button.onclick=()=>{change(current,i,false,'Glaze');if(source!=='saved')shelf(source)};
  });
}
function thumb(parent,p,f,label,shrink){
  const b=make('button',parent);b.className='thumb';b.dataset.id=p.id;b.dataset.kind=kindOf(p);b.dataset.finish=f;b.dataset.key=key(p);
  const title=label+' · '+name(p)+' · '+levels[p.id%3];
  b.title=title;b.setAttribute('aria-label',title);
  const img=make('img',b);img.alt='';make('span',b,label);
  b.onclick=()=>{
    if(source==='studies'){
      change(transfer(current,kindOf(p)),finish,true,'Form');
      shelf('studies');phoneLibrary(false);return;
    }
    if(shrink!=null)$('shrink').value=shrink;change(p,f,true,source==='batch'?'Variation':source==='saved'?'Saved':'Change form');phoneLibrary(false)};
  const id=key(p)+f, rev=version;
  if(cache.has(id)){img.src=cache.get(id);return}
  jobs.push(()=>{if(rev!==version)return;
    const url=thumbnail(p,f);cache.set(id,url);
    if(cache.size>100)cache.delete(cache.keys().next().value);
    img.src=url;
  });
}
let jobs=[],worker;
function populateThumbs(){
  if(!jobs.length)return;
  jobs.shift()();worker=requestAnimationFrame(populateThumbs);
}
function parentPicker(wrap,p){
  const pick=make('div',wrap);pick.className='pick';
  const label=make('label',pick),check=make('input',label);
  check.type='checkbox';label.append('Parent');
  check.onchange=()=>{
    if(check.checked&&parents.length===2){check.checked=false;notify('Choose up to two parents');return}
    parents=check.checked?[...parents,p]:parents.filter(other=>other!==p);
    $('evolve').textContent=parents.length===2?'Combine into 9 variations':parents.length?'Vary this parent':'Explore 9 variations';
  };
  return pick;
}
function shelf(view){
  source=view;version++;cancelAnimationFrame(worker);jobs=[];
  for(const b of $('source').children)pressed(b,b.dataset.source===source);
  const s=$('shelf');s.replaceChildren();parents=[];
  $('evolve').textContent='Explore 9 variations';
  s.scrollTop=0;
  if(view==='studies'){
    for(const [label,group] of [['Vessels',['cup','bowl','serving','plate','moon','bottle','vase','planter','free']],['Handbuilding',['box','petals','prism','folded','drape','shell']]]){
      make('h3',s,label);const grid=make('div',s);grid.className='grid';
      for(const k of group){
        const wrap=make('div',grid);wrap.className='sample';
        const q=transfer(current,k);
        thumb(wrap,q,finish,'');
        make('small',wrap,name(q));
      }
    }
  }else if(view==='batch'){
    make('h3',s,'Variations');
    make('p',s,batch.length?'Tap to open or select two parents to combine.':'Choose a mode and explore nine related pieces.');
    const grid=make('div',s);grid.className='grid';
    batch.forEach(({p,finish:f},i)=>{
      const wrap=make('div',grid);thumb(wrap,p,f,pad(i));parentPicker(wrap,p);
    });
  }else savedShelf(s);
  selection();worker=requestAnimationFrame(populateThumbs);
}
function evolve(one=false){
  const mode=$('mode').value;
  const strength=Number($('distance').value)/100;
  const p=parents[0]||current;
  const from={p:parents.length===2?cross(p,parents[1],locks):p,finish};
  if(!one&&mode==='taste'&&!saved.length)return notify('Save a few favorites first.');
  const kids=variations(from,one?'explore':mode,locks,strength,saved);
  if(one){
    const child=kids[0],which=Object.keys(kinds);
    const next=transfer(child.p,which[Math.floor(Math.random()*which.length)]);
    for(const k of locks)if(p[k]!==undefined)next[k]=p[k];
    change(next,Math.floor(Math.random()*finishes.length),true,'Surprise');
    shelf('studies');phoneLibrary(false);return;
  }
  if(parents.length===2)kids.forEach(({p},i)=>{if(!locks.has('blend'))p.blend=10+i*10});
  batch=kids;shelf('batch');remember();phoneLibrary(true);
}
function showHistory(){
 const tree=$('tree');tree.replaceChildren();
 const all=new Map(trail.map((item,i)=>[item.id,i+1]));
 for(const entry of [...trail].reverse()){
   const btn=make('button',tree);
   btn.className='step';
   const img=make('img',btn);
   img.alt='';const what=make('div',btn);
   make('small',what,'#'+all.get(entry.id)+' · '+entry.reason+(all.has(entry.parent)?'  ←  #'+all.get(entry.parent):''));
   make('div',what,name(entry.p)+' · '+patterns[textureOf(entry.p)]);
   make('small',what,finishes[entry.finish][0]);
   btn.onclick=()=>{
     historyPush();branch=entry.id;current={...entry.p};finish=entry.finish;anchor={...current};
     redraw(true);$('history').close();shelf('studies');phoneLibrary(false);
   };
   const watch=new IntersectionObserver(entries=>{
     if(!btn.isConnected)return watch.disconnect();
     if(entries.some(e=>e.isIntersecting)){watch.disconnect();img.src=thumbnail(entry.p,entry.finish)}
   });watch.observe(btn);
 }
 $('history').showModal();
}
function photoTools(){
 let image,picked;
 const buttons=['photoApply','photoFree'];
 const read=()=>{
   if(!image)return;
   const canvas=$('silhouette');canvas.hidden=false;
   canvas.width=image.width;canvas.height=image.height;
   const ctx=canvas.getContext('2d');ctx.putImageData(image,0,0);picked=null;
   try{
     const o=outline(image,Number($('threshold').value),$('edge').value,$('contour').checked);
     picked=o;
     for(const side of [-1,1]){
       ctx.beginPath();o.curve.forEach((r,i)=>ctx.lineTo(o.center+side*r*o.max/2,o.base-(o.base-o.top)*i/32));
       ctx.strokeStyle='#202b22';ctx.lineWidth=4;ctx.stroke();ctx.strokeStyle='#ffdc85';ctx.lineWidth=2;ctx.stroke();
     }
     $('photoNote').textContent='Trace preview · height / width '+o.ratio.toFixed(2)+'. Adjust the size in Form.';
   }catch(e){$('photoNote').textContent=e.message}
   buttons.forEach(k=>$(k).disabled=!picked);
 };
 $('imageFile').onchange=async e=>{
   const file=e.target.files[0];if(!file)return;
   try{image=await pixels(file);read()}catch{image=picked=null;buttons.forEach(k=>$(k).disabled=true);$('photoNote').textContent='Choose a readable JPEG, PNG or WebP photo.'}
 };
 $('contour').onchange=read;$('threshold').oninput=read;$('edge').onchange=read;
 $('photo').onclick=()=>$('photoDialog').showModal();
 for(const b of buttons)$(b).onclick=()=>{
   const free=b==='photoFree';
   const p=transfer(current,free?'free':kindOf(current)==='cup'?'bowl':kindOf(current));
   if(!free&&kindOf(current)!=='cup')Object.assign(p,current);
   p.curve=picked.curve;p.curveMix=free?100:45;
   if(free){p.width=150;p.rise=Math.max(18,Math.min(420,Math.round(p.width*picked.ratio)));p.rim=0}
   change(p,finish,true,'Photo');shelf('studies');$('photoDialog').close();phoneLibrary(false);
 };
}
function showPattern(){
 if(!shrinkOK())return notify('Check the shrinkage setting.');
 const shrink=Number($('shrink').value),develop=unroll(current,shrink);
 const svg=layout(current,shrink,Number($('sw').value),Number($('sl').value));
 $('strain').textContent=develop.panels.length+' panels + base · peak distortion '+(develop.error*100).toFixed(1)+'%'+(develop.error>.12?' · expect substantial shaping or split the panels further.':'.');
 $('drawing').innerHTML=svg;
 $('cut').onclick=()=>download(svg,'-slabs.svg','image/svg+xml');
 $('pattern').showModal();
}
function download(content,ext,type){
  const a=document.createElement('a');
  const url=URL.createObjectURL(new Blob([content],{type}));a.href=url;
  a.download='clay-'+kindOf(current)+'-'+current.seed+ext;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function exportMesh(master){
  if(master&&!shrinkOK()){$('fileStatus').textContent='Correct the shrinkage in Build before exporting.';return}
  const mesh=geometry(current,540,180,master);
  download(stl(mesh,master?scale():1),master?'-wet-master.stl':'-fired.stl','model/stl');
  $('fileStatus').textContent='STL prepared. '+(mesh.flagged?mesh.flagged+' exterior triangles need pull review.':'Check release in CAD before making tooling.');
}
function phoneLibrary(open){
  if(innerWidth>700)return;
  document.body.classList.toggle('browse',open);
  $('mobile').textContent=open?'Adjust':'Browse';
  window.scrollTo(0,0);
}
function init(){
  $('mobile').onclick=()=>phoneLibrary(!document.body.classList.contains('browse'));
  if(innerWidth<=700)document.querySelector('.hint span').textContent='Pinch';
  migrate();record("Start");statusLabel(connection);
  populate();redraw(true);shelf('studies');
  if(onStudio){
    syncLibrary();
    window.addEventListener('online',syncLibrary);
    window.addEventListener('focus',syncLibrary);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncLibrary()});
    setInterval(()=>{if(!document.hidden&&($('organize').open===false))syncLibrary()},20000);
  }
  for(const b of $('source').children)b.onclick=()=>shelf(b.dataset.source);
  for(const b of $('tabs').children)b.onclick=()=>{
    for(const a of $('tabs').children){pressed(a,a===b);$(a.dataset.tab).hidden=a!==b}
    document.querySelector('.controls').scrollTop=0;
  };
  for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>stage.fit(b.dataset.view);
  for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close();
  $('save').onclick=()=>{
    const match=o=>key(o.p)===key(current)&&o.finish===finish;
    const o=saved.find(match)||trash.find(match)||{p:{...current},finish};
    o.shrink=shrinkOK()?Number($('shrink').value):12;
    if(!saved.includes(o))saved.unshift(o);
    trash=trash.filter(x=>!match(x));group='';deleted=false;
    shelf('saved');phoneLibrary(true);pushChange('save',o);
    if(!onStudio)notify('Saved to this browser');
  };
  $('kind').onchange=()=>{change(transfer(current,$('kind').value),finish,true,'Form');shelf('studies')};
  $('dropCurve').onclick=()=>{const q={...current};delete q.curve;q.curveMix=0;change(q,finish,true,'Clear curve');shelf('studies')};
  $('exploreOutline').onclick=()=>{
    change(invented(current),finish,true,'New outline');shelf('studies');
  };
  $('method').onchange=()=>{change({...current,texture:$('method').value},finish,false,'Surface');if(source==='studies')shelf(source)};
  $('layer').onchange=()=>{const q={...current};if($('layer').value){q.layer=$('layer').value;q.blend=q.blend??35}else delete q.layer;change(q,finish,false,'Layer');if(source==='studies')shelf(source)};
  $('repeat').onchange=()=>{change({...current,repeat:$('repeat').checked});if(source==='studies')shelf(source)};
  $('risk').onchange=$('marks').onchange=()=>draw();
  $('shrink').onchange=()=>{draw();if(shrinkOK())remember()};
  $('trail').onclick=showHistory;
  $('distance').oninput=()=>$('amount').textContent=$('distance').value+'%';
  $('mode').onchange=()=>{$('distance').disabled=['family','glaze'].includes($('mode').value)};
  $('surprise').onclick=()=>evolve(true);
  $('rightExplore').onclick=$('evolve').onclick=()=>evolve();
  $('undo').onclick=()=>{
    const old=history.pop();if(!old)return;
    current=old.p;finish=old.finish;branch=old.branch;redraw(true);shelf(source);
  };
  $('reset').onclick=()=>{change({...anchor},finish,true,'Reset');shelf('studies')};
  $('export').onclick=()=>{
    $('fileInfo').textContent=name(current)+' · '+$('dimensions').textContent+' · '+$('shrink').value+'% shrinkage';
    $('casting').textContent=$('report').textContent;
    $('fileStatus').textContent='';$('files').showModal();
  };
  $('unfold').onclick=showPattern;
  $('flat').onclick=()=>{$('files').close();showPattern()};
  $('hollow').onclick=()=>exportMesh(false);
  $('positive').onclick=()=>exportMesh(true);
  $('rib').onclick=()=>{if(shrinkOK())download(profileSVG(current,Number($('shrink').value)),'-profile.svg','image/svg+xml')};
  for(const [id,mode] of [['press','hump'],['negative','mold'],['insert','insert']]){
    $(id).onclick=()=>{
      if(!shrinkOK()){$('fileStatus').textContent='Check shrinkage in Build.';return}
      const sector=Number($('sector').value);
      const g=tooling(current,mode,sector);
      download(stl(g,scale()),'-'+mode+(mode==='hump'?'':'-'+'ABC'[sector])+'.stl','model/stl');
    };
  }
  $('recipe').onclick=()=>download(JSON.stringify({version:2,p:current,finish,shrink:Number($('shrink').value)},null,2),'.json','application/json');
  $('import').onclick=()=>$('upload').click();
  $('upload').onchange=async e=>{
   try{
    const file=e.target.files[0];if(!file)return;if(file.size>24000)throw Error();
    const o=JSON.parse(await file.text());
    if(![1,2].includes(o.version)||!valid(o.p)||!Number.isInteger(o.finish)||!finishes[o.finish]||!Number.isFinite(o.shrink)||o.shrink<0||o.shrink>25)throw Error();
    $('shrink').value=o.shrink;change(o.p,o.finish,true,'Recipe');shelf('studies');$('files').close();
   }catch{$('fileStatus').textContent='Choose a valid recipe JSON file.'}finally{e.target.value=''}
  };
  photoTools();
}
init();
