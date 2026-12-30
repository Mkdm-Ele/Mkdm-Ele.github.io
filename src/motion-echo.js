import * as THREE from 'three';
import {sampleJointMotion} from './go2-motion.js';
import {sampleEpisode,createEpisodeSample,episodePosition} from './vop-episode.js';

// Only the world matrices are copied. Geometry is shared with the live model.
export function createMotionEcho(scene,root,applyAngles){
 const layers=[.42,.265,.14].map((opacity,index)=>{
  const group=new THREE.Group();
  group.renderOrder=3+index;
  group.visible=false;
  scene.add(group);
  const material=new THREE.MeshBasicMaterial({color:0x7394aa,transparent:true,opacity,
   depthWrite:true,toneMapped:false});
  return {group,material};
 });
 const zUp=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),-Math.PI/2);
 const originalPosition=new THREE.Vector3(),originalRotation=new THREE.Quaternion();
 const angles=new Float64Array(12);
 let lastTime=null,sample=null,parts=[];
 function clear(){
  lastTime=null;
  sample=null;
  parts=[];
  for(const {group} of layers){group.visible=false;group.clear();}
 }
 function update(time,mode,g1,clip,currentAngles,liveSample){
  if(time===lastTime)return;
  const nav=mode==='vop';
  if(!parts.length){
   root.traverseVisible(node=>{if(node.isMesh&&!node.userData.indicator)parts.push(node);});
   for(const {group,material} of layers){
    for(const part of parts){
     const ghost=new THREE.Mesh(part.geometry,material);
     ghost.matrixAutoUpdate=false;
     group.add(ghost);
    }
   }
   if(nav)sample=createEpisodeSample(clip);
  }
  originalPosition.copy(root.position);
  originalRotation.copy(root.quaternion);
  const spacing=nav ? .11 : mode==='walk' ? .12 : .08;
  try{
   layers.forEach(({group},index)=>{
    const delay=spacing*(index+1);
    const t=time-delay;
    group.visible=t>=0;
    if(!group.visible)return;
    if(nav){
     sampleEpisode(clip,t,sample);
     if(g1)g1.articulate(sample.joints);
     else applyAngles(sample.joints);
     episodePosition(sample.robot,clip.env_origin,root.position);
     root.quaternion.fromArray(sample.robot,3).premultiply(zUp);
    }else if(g1){
     g1.pose(root,mode,t);
     // Restore the travel subtracted by the stationary gait viewer.
     const {frames,duration}=clip;
     root.position.x-=(frames.at(-1)[0]-frames[0][0])*delay/duration;
     root.position.z+=(frames.at(-1)[1]-frames[0][1])*delay/duration;
    }else{
     applyAngles(sampleJointMotion(clip,t,angles));
     // Go2's joint-only clip has no translation. Space silhouettes for display.
     root.position.x=originalPosition.x-.105*(index+1);
    }
    root.updateMatrixWorld(true);
    parts.forEach((part,i)=>{
     const ghost=group.children[i];
     ghost.geometry=part.geometry;
     ghost.matrix.copy(part.matrixWorld);
     ghost.matrixWorldNeedsUpdate=true;
    });
   });
   lastTime=time;
  }finally{
   if(!g1)applyAngles(currentAngles);
   else if(nav)g1.articulate(liveSample.joints);
   else g1.pose(root,mode,time);
   root.position.copy(originalPosition);
   root.quaternion.copy(originalRotation);
   root.updateMatrixWorld(true);
  }
 }
 return {update,clear};
}
