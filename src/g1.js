import {addG1Lights} from './robot-lights.js';
import * as THREE from 'three';

import {modelBytes,unpack} from './model-assets.js';
const zUp=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),-Math.PI/2);

// The MuJoCo export stores body-local vertices in tenths of a millimetre,
// followed by triangle indices. Only visual geoms are included.
export async function loadG1(){
 const [model,buffer]=await Promise.all([modelBytes('g1/model.json'),unpack('g1/mesh.bin.gz')]);
 const data=JSON.parse(new TextDecoder().decode(model));
 const root=new THREE.Group(), nodes=[root], joints=[];
 const paints=[0xc7ced6,0x292f38].map(color=>new THREE.MeshStandardMaterial({color,metalness:.22,roughness:.39}));
 let offset=0;
 for(const body of data.bodies){
  const node=new THREE.Group();
  node.name=body.name;
  nodes[body.parent].add(node);nodes.push(node);
  if(body.parent){
   node.position.fromArray(body.p);node.quaternion.fromArray(body.q);
   if(body.axis)joints[body.idx]={node,origin:node.quaternion.clone(),axis:new THREE.Vector3(...body.axis)};
  }
  // The simulation mesh leaves an opening for the sensor assembly.
  // This inset is visual only and does not participate in motion sampling.
  if(body.name==='head_link'){
   const visor=new THREE.Mesh(new THREE.SphereGeometry(1,32,24),
    new THREE.MeshStandardMaterial({color:0x19222c,metalness:.35,roughness:.21}));
   visor.position.set(.007,0,.436);
   visor.scale.set(.053,.048,.061);
   node.add(visor);
   addG1Lights(node);
  }
  for(const [vertices,faces,paint] of body.meshes||[]){
   const positions=Float32Array.from(new Int16Array(buffer,offset,vertices*3),v=>v/10000);
   offset+=vertices*6;
   const geometry=new THREE.BufferGeometry();
   geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
   geometry.setIndex(new THREE.BufferAttribute(new Uint16Array(buffer,offset,faces*3),1));
   offset+=faces*6;
   geometry.computeVertexNormals();
   const part=new THREE.Mesh(geometry,paints[paint]);
   part.castShadow=true;part.receiveShadow=true;node.add(part);
  }
 }
 if(offset!==buffer.byteLength||joints.length!==21)throw new Error('Invalid G1 geometry');
 const rotation=new THREE.Quaternion(),a=new THREE.Quaternion(),b=new THREE.Quaternion();
 function articulate(values,other=values,mix=0,start=0){
  joints.forEach(({node,axis,origin},i)=>{
   const angle=THREE.MathUtils.lerp(values[i+start],other[i+start],mix);
   node.quaternion.copy(origin).multiply(rotation.setFromAxisAngle(axis,angle));
  });
 }
 const clips={};
 for(const [name,frames] of Object.entries(data.clips)){
  clips[name]={frames,duration:(frames.length-1)*data.dt};
 }
 function pose(parent,name,time){
  const clip=clips[name],frames=clip?.frames||[data.stand];
  const phase=clip?Math.min(time/clip.duration,1):0;
  const frame=phase*(frames.length-1),i=Math.floor(frame),mix=frame-i;
  const q=frames[i],next=frames[i+1]||q;
  // Remove straight-line travel only in the looping gait viewer.
  const coordinate=k=>THREE.MathUtils.lerp(q[k],next[k],mix);
  const drift=k=>THREE.MathUtils.lerp(frames[0][k],frames.at(-1)[k],phase);
  parent.position.set(coordinate(0)-drift(0),coordinate(2),drift(1)-coordinate(1));
  a.set(q[4],q[5],q[6],q[3]);b.set(next[4],next[5],next[6],next[3]);
  parent.quaternion.copy(zUp).multiply(a.slerp(b,mix));
  articulate(q,next,mix,7);
 }
 // Wrist and finger links are fixed in the recorded 21-DOF model. Open
 // them only for the idle gesture and restore their exact bind rotations.
 const hand=nodes.filter(node=>/right_(wrist_roll|hand_(index|middle)_[01])_link/.test(node.name))
  .map(node=>({node,rest:node.quaternion.clone(),open:node.name.includes('wrist')
   ?new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),-1.18)
   :new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),.08)}));
 function openHand(amount){
  for(const {node,rest,open} of hand)node.quaternion.copy(rest).slerp(open,amount);
 }
 return {root,clips,pose,articulate,openHand,names:data.names,stand:data.stand.slice(7)};
}
