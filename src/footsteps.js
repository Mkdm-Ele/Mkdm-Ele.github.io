import * as THREE from 'three';

// Each instance is a ground decal. Plane X points along the foot, Y across it.
const capacity=32;
function decalMesh(){
 const plane=new THREE.PlaneGeometry(1,1);
 const geometry=new THREE.InstancedBufferGeometry();
 geometry.setIndex(plane.index);
 geometry.setAttribute('position',plane.attributes.position);
 for(const name of ['placement','effect']){
  geometry.setAttribute(name,new THREE.InstancedBufferAttribute(new Float32Array(capacity*4),4)
   .setUsage(THREE.DynamicDrawUsage));
 }
 geometry.instanceCount=0;
 const material=new THREE.ShaderMaterial({
  transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,
  vertexShader:`
   attribute vec4 placement,effect;
   varying vec2 local;
   varying vec4 style;
   void main(){
    style=effect;
    local=position.xy*mix(.19,.54,effect.x);
    vec2 dir=placement.zw;
    vec2 ground=placement.xy+local.x*dir+local.y*vec2(-dir.y,dir.x);
    gl_Position=projectionMatrix*viewMatrix*vec4(ground.x,.001,ground.y,1.);
   }
  `,
  fragmentShader:`
   varying vec2 local;
   varying vec4 style;
   float stroke(float d,float w){
    float aa=max(fwidth(d)*.65,.0002);
    return 1.-smoothstep(w-aa,w+aa,abs(d));
   }
   void main(){
    // Rounded, slightly tapered G1 sole and circular Go2 pad.
    vec2 q=abs(local)-vec2(.073,.009+.008*smoothstep(-.08,.05,local.x));
    float sole=length(max(q,0.))+min(max(q.x,q.y),0.)-.031;
    float d=mix(length(local)-.023,sole,style.x);
    float width=mix(.00215,.0038,style.x);
    float edge=stroke(d,width);
    float fill=1.-smoothstep(-width,width,d);
    float wave=stroke(d-style.z*mix(.061,.143,style.x),width*.8);
    float alpha=style.y*(.145*fill+.46*edge)+style.w*.42*wave;
    gl_FragColor=vec4(1.,.39,.14,alpha);
   }
  `
 });
 const mesh=new THREE.Mesh(geometry,material);
 mesh.frustumCulled=false;
 mesh.renderOrder=2;
 mesh.visible=false;
 return mesh;
}

export function createFootsteps(scene){
 const mesh=decalMesh();
 scene.add(mesh);
 const {placement,effect}=mesh.geometry.attributes;
 const prints=[];
 let contacts=[],human=false,nav=false,clip=null,lastTime=null;
 function clear(){
  prints.length=0;
  contacts.forEach(foot=>{foot.print=null;});
  lastTime=null;
  mesh.visible=false;
  mesh.geometry.instanceCount=0;
 }
 function configure(nodes,isHuman,isNavigation,gait){
  clear();
  contacts=nodes.map(node=>({node,print:null}));
  human=isHuman;
  nav=isNavigation;
  clip=gait;
 }
 function update(time,reduced){
  if(time===lastTime)return;
  if(lastTime!==null && (time<lastTime||time-lastTime>.25))clear();
  const dt=lastTime===null?0:time-lastTime;
  // Undo the same linear travel removed by G1's looping gait viewer.
  // Navigation clips already use world coordinates.
  if(clip){
   const {frames,duration}=clip;
   const dx=(frames.at(-1)[0]-frames[0][0])*dt/duration;
   const dz=-(frames.at(-1)[1]-frames[0][1])*dt/duration;
   for(const print of prints){print.x-=dx;print.z-=dz;}
  }
  for(const foot of contacts){
   foot.node.updateWorldMatrix(true,false);
   const e=foot.node.matrixWorld.elements;
   // Lowest of the heel/toe corners, or the bottom of the Go2 sphere.
   const height=human?e[13]+.038*e[1]-.035*e[9]-.09*Math.abs(e[1])-.026*Math.abs(e[5]):e[13]-.022;
   // Separate landing and lift thresholds reject contact chatter.
   if(foot.print && height>(human ? .018:.016)){
    foot.print.lift=time;
    foot.print=null;
   }
   if(!foot.print && height<=(human ? .007:.008)){
    foot.print={birth:lastTime===null?-Infinity:time,lift:null};
    prints.push(foot.print);
   }
   if(!foot.print)continue;
   const print=foot.print;
   if(nav && print.x!==undefined)continue;
   const length=Math.hypot(e[0],e[2])||1;
   print.x=e[12]+(human ? .038*e[0]-.035*e[8]:0);
   print.z=e[14]+(human ? .038*e[2]-.035*e[10]:0);
   print.dx=human?e[0]/length:1;
   print.dz=human?e[2]/length:0;
  }
  lastTime=time;
  let count=0;
  for(let i=prints.length-1;i>=0;i--){
   const p=prints[i];
   const age=(time-p.birth)/(human ? .4:.28);
   const fade=p.lift===null?1:1-(time-p.lift)/(nav?1.25:human ? .53:.32);
   if(fade<=0 || (reduced && p.lift!==null)){prints.splice(i,1);continue;}
   if(count===capacity)continue;
   placement.setXYZW(count,p.x,p.z,p.dx,p.dz);
   const wave=Math.max(0,1-age);
   effect.setXYZW(count,human?1:0,fade*fade,1-wave*wave,reduced?0:wave);
   count++;
  }
  mesh.visible=count>0;
  mesh.geometry.instanceCount=count;
  placement.needsUpdate=effect.needsUpdate=true;
 }
 return {configure,clear,update};
}
