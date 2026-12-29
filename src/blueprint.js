import fragmentShader from './blueprint.frag?raw';
import './blueprint.css';
import * as THREE from 'three';

// Capture the two real poses once. The transition then costs one full-screen
// quad per frame, independent of mesh detail or joint count.
export function createBlueprint(renderer,scene,camera,robotRoot){
 const canvas=renderer.domElement;
 const stage=canvas.closest('.robot-console');
 const hud=document.createElement('div');
 hud.className='blueprint-hud';
 hud.setAttribute('aria-hidden','true');
 hud.innerHTML='<span class="bp-model"></span><span class="bp-count"></span><span class="bp-meter"></span><span class="bp-percent"></span><i></i><i></i>';
 canvas.after(hud);
 const [name,count,meter,percent]=hud.children;
 // Store the travel time of the transformation in B, alongside the view
 // normal (RG) and coverage (A). No extra render target or readback needed.
 const normals=new THREE.ShaderMaterial({
  side:THREE.DoubleSide,
  uniforms:{base:{value:new THREE.Vector3()},height:{value:1}},
  vertexShader:`
   uniform vec3 base;
   uniform float height;
   varying vec3 surface, facing;
   void main(){
    surface=((modelMatrix*vec4(position,1.)).xyz-base)/height;
    facing=normalMatrix*normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }
  `,
  fragmentShader:`
   varying vec3 surface, facing;
   void main(){
    vec3 n=normalize(facing)*(gl_FrontFacing?1.:-1.);
    // Curved fronts split around the hips and wrap around each limb.
    float phase=surface.y+.115*abs(surface.z)-.12*surface.x
                +.042*sin(13.*surface.z+5.*surface.y)
                +.035*sin(12.*surface.x-6.*surface.y);
    gl_FragColor=vec4(n.xy*.5+.5,clamp(.08+.84*phase,.015,.99),1.);
   }
  `
 });
 const uniforms={
  oldColor:{value:null},newColor:{value:null},oldNormal:{value:null},newNormal:{value:null},
  pixel:{value:new THREE.Vector2()},time:{value:0},aspect:{value:1}
 };
 const material=new THREE.ShaderMaterial({
  uniforms,depthTest:false,depthWrite:false,
  vertexShader:`
   varying vec2 coord;
   void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}
  `,
  fragmentShader
 });
 const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);
 quad.frustumCulled=false;
 const screen=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
 const buffers=[];
 let started=null;

 function capture(prefix){
  const {width,height}=canvas;
  const color=new THREE.FramebufferTexture(width,height);
  color.minFilter=color.magFilter=THREE.LinearFilter;
  const normal=new THREE.WebGLRenderTarget(width,height,{samples:width*height<600000?4:0});
  buffers.push(color,normal);
  renderer.render(scene,camera);
  renderer.copyFramebufferToTexture(color);
  const bounds=new THREE.Box3(),part=new THREE.Box3();
  robotRoot.traverseVisible(node=>{
   if(!node.isMesh)return;
   const geometry=node.geometry;
   if(!geometry.boundingBox)geometry.computeBoundingBox();
   bounds.union(part.copy(geometry.boundingBox).applyMatrix4(node.matrixWorld));
  });
  bounds.getCenter(normals.uniforms.base.value).y=bounds.min.y;
  normals.uniforms.height.value=Math.max(.001,bounds.max.y-bounds.min.y);
  const hidden=scene.children.filter(child=>child!==robotRoot&&child.visible);
  try{
   hidden.forEach(child=>child.visible=false);
   scene.overrideMaterial=normals;
   renderer.setRenderTarget(normal);
   renderer.render(scene,camera);
  }finally{
   renderer.setRenderTarget(null);
   scene.overrideMaterial=null;
   hidden.forEach(child=>child.visible=true);
  }
  uniforms[prefix+'Color'].value=color;
  uniforms[prefix+'Normal'].value=normal.texture;
 }
 function stop(){
  started=null;
  delete canvas.dataset.blueprint;
  stage.classList.remove('is-switching');
  stage.style.removeProperty('--bp-alpha');
  buffers.splice(0).forEach(buffer=>buffer.dispose());
  for(const key of ['oldColor','oldNormal','newColor','newNormal'])uniforms[key].value=null;
 }
 function start(model,joints){
  name.textContent=model==='g1'?'GO2 > G1_':'G1 > GO2_';
  count.textContent=joints+' JOINTS';
  stage.style.setProperty('--bp-alpha','0');
  stage.classList.add('is-switching');
  capture('new');
  const {width,height}=canvas;
  uniforms.pixel.value.set(1/width,1/height);
  uniforms.aspect.value=width/height;
  canvas.dataset.blueprint='active';
  // Prime the GPU before starting the clock on the first switch.
  uniforms.time.value=0;
  renderer.render(quad,screen);
  started=performance.now();
 }
 function render(now){
  if(started===null)return false;
  const t=Math.max(0,(now-started)/1160);
  if(t>=1){stop();return false;}
  const progress=Math.min(1,t/.85);
  stage.style.setProperty('--bp-alpha',Math.min(1,t*6,(1-t)*5).toFixed(3));
  meter.style.setProperty('--remaining',(100-progress*100)+'%');
  percent.textContent=String(Math.floor(progress*100)).padStart(3,'0')+'%';
  uniforms.time.value=t;
  renderer.render(quad,screen);
  return true;
 }
 return {captureOld:()=>capture('old'),start,render,stop};
}
