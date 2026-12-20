import * as THREE from '../vendor/three.module.js';
import {OrbitControls} from '../vendor/OrbitControls.js';
import {geometry} from './form.mjs';

export const finishes=[
  ['Porcelain','#f7eada','#cdb392',.09],
  ['Celadon','#b0d7bd','#206763',.72],
  ['Tenmoku','#a55b2f','#1e1412',.87],
  ['Chun','#bad5e0','#395a92',.63],
  ['Shino','#fff2d7','#ad4722',.34],['Ash','#cbd09a','#4c6041',.55],
  ['Iron red','#dd7937','#712b15',.58],['Cobalt','#537ebf','#091e52',.85],
  ['Pale jade','#d5f2ee','#66a69b',.65],['Oatmeal','#ead9b4','#a27c54',.16],
  ['Black clay','#594f4c','#1b191a',.08],['Terracotta','#d58051','#8f432b',.05]
];
const vertexShader=`
  varying vec3 brush, N, V;
  attribute vec3 tint;
  void main(){
    vec4 p = modelViewMatrix * vec4(position,1.);
    N = normalMatrix * normal;
    V = -p.xyz;
    brush = tint;
    gl_Position = projectionMatrix * p;
  }`;
const fragmentShader=`
  varying vec3 brush, N, V;
  uniform vec3 clay, pool;
  uniform float gloss, showRisk;
  float grain(vec2 p) {
    vec3 a=fract(p.xyx*.1031);
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  void main(){
    vec3 n=normalize(N), v=normalize(V);
    vec3 key=normalize(vec3(-1.15,.99,.45)), fill=normalize(vec3(.90,.62,-.42));
    vec3 r=reflect(-v,n);
    float f=1.-max(dot(n,v),0.);
    float deep=clamp(.26+brush.g*.39 + .5*(1.-brush.r),0.,1.);
    vec3 body=mix(clay,pool,deep);
    float lit=max(.0,(dot(key,n)+.12)/1.12);
    float sheen=max(0.,dot(r,key));
    float side=max(0.,dot(r,fill));
    vec3 light=vec3(.365,.337,.319)+vec3(.94,.915,.89)*lit+
      vec3(.39,.41,.45)*max(dot(n,fill),0.)+.11*n.y;
    vec3 col=body*light*brush.r;
    col+=vec3(.85,.89,.98)*pow(f,3.)*(.1+gloss*.32);
    col+=vec3(1.,.95,.84)*(pow(sheen,12.)*.10+pow(sheen,96.)*gloss*.87+
      pow(side,48.)*gloss*.49)*brush.r;
    // A tall diffused studio window reflected in the glaze.
    float window=(1.-smoothstep(.055,.09,abs(r.x+.71)))*(1.-smoothstep(.22,.41,abs(r.y-.29)))*smoothstep(.1,.44,r.z);
    col+=window*gloss*gloss*.48;
    col+=vec3(grain(gl_FragCoord.xy)-.5)*.026*(1.-gloss);
    col=mix(col,vec3(.88,.055,.016),showRisk*smoothstep(.1,.7,brush.z));
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
  }`;

function studio(canvas,interactive){
  const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:!interactive});
  renderer.setPixelRatio(interactive?Math.min(window.devicePixelRatio,innerWidth<=700?1.5:2):1);
  const scene=new THREE.Scene();
  const cam=new THREE.PerspectiveCamera(22,1,.5,9000);
  cam.up.set(0,0,1);
  const uniforms={clay:{value:new THREE.Color()},pool:{value:new THREE.Color()},gloss:{value:0},showRisk:{value:0}};
  const mat=new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader});
  const cup=new THREE.Mesh(new THREE.BufferGeometry(),mat);scene.add(cup);
  const lines=new THREE.Group(),lineMat=new THREE.LineBasicMaterial({color:0xb34221});
  scene.add(lines);
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(132,132),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 p; void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;void main(){
      vec2 q=p-vec2(6.,3.);
      float a=.56*exp(-dot(p,p)/240.)+.28*exp(-dot(q,q)/700.);
      gl_FragColor=vec4(.14,.086,.057,a);}`
  }));
  shadow.position.z=-.08;scene.add(shadow);
  const ctrl=interactive?new OrbitControls(cam,canvas):null;
  let h=48, width=63;
  function render(){
    shadow.visible=cam.position.z>0;
    renderer.render(scene,cam);
  }
  if(ctrl){
    ctrl.enablePan=false;ctrl.minDistance=28;ctrl.maxDistance=6000;
    ctrl.addEventListener('change',render);
  }
  function fit(mode='angle'){
    const target=new THREE.Vector3(0,0,h*.49);
    const dist=Math.max(width/cam.aspect*1.36,h*1.60,width*1.25)/(2*Math.tan(11*Math.PI/180));
    cam.position.set(...({angle:[.28,-1,h/width<.32?.98:h/width<.8?.49:.22],front:[0,-1,.025],top:[0,-.001,1]}[mode]));
    cam.position.normalize().multiplyScalar(dist).add(target);cam.lookAt(target);
    if(ctrl){ctrl.target.copy(target);ctrl.update()}
    render();
  }
  function resize(w,h){
    renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();fit();
  }
  function display(data,finish,marks=false,risk=false,reset=false){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(data.position,3));
    g.setAttribute('tint',new THREE.BufferAttribute(data.color,3));
    g.setIndex(new THREE.BufferAttribute(data.index,1));g.computeVertexNormals();
    cup.geometry.dispose();cup.geometry=g;
    for(const line of [...lines.children]){line.geometry.dispose();lines.remove(line)}
    if(marks)for(const coords of data.seams){
      const path=new THREE.BufferGeometry();
      const points=coords.map((v,i)=>i%3===2?v:v*1.004);
      path.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
      lines.add(new THREE.Line(path,lineMat));
    }
    const [,color,deep,gloss]=finishes[finish];
    uniforms.clay.value.set(color);uniforms.pool.value.set(deep);
    uniforms.gloss.value=gloss;uniforms.showRisk.value=risk?1:0;
    const delta=data.maxZ-h;h=data.maxZ;width=data.maxRadius*2;
    shadow.scale.setScalar(width/63);
    if(reset||Math.abs(delta)>h*.15)fit();
    else{
      cam.position.z+=delta*.49;
      if(ctrl){ctrl.target.z+=delta*.49;ctrl.update()}
      render();
    }
  }
  return {fit,resize,display};
}
let preview;
export function thumbnail(p,finish){
  if(!preview){
    const canvas=document.createElement('canvas');
    const small=studio(canvas,false);if(innerWidth<=700)small.resize(216,204);else small.resize(320,300);
    preview={canvas,small};
  }
  preview.small.display(geometry(p,120,46),finish,false,false,true);
  return preview.canvas.toDataURL('image/png');
}
export function live(canvas){
  const s=studio(canvas,true);
  new ResizeObserver(([entry])=>{
    const {width,height}=entry.contentRect;
    if(width&&height)s.resize(width,height);
  }).observe(canvas.parentElement);
  return s;
}
