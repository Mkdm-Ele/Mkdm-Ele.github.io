import {addGo2Light} from './robot-lights.js';
import * as THREE from 'three';
import URDFLoader from 'urdf-loader';
import {unpack} from './model-assets.js';

async function readParts(level){
 const bytes=new Uint8Array(await unpack('go2/'+level+'.bin.gz'));
 const end=bytes.indexOf(10);
 const {urdf,parts}=JSON.parse(new TextDecoder().decode(bytes.subarray(0,end)));
 const buffer=bytes.slice(end+1).buffer;
 let offset=0;
 for(const groups of Object.values(parts)){
  for(const group of groups){
   const {vertices,count}=group;
   const positions=new Int16Array(buffer,offset,vertices*3);
   const normals=new Int16Array(buffer,offset+vertices*6,vertices*3);
   offset+=vertices*12;
   const geo=new THREE.BufferGeometry();
   geo.setAttribute('position',new THREE.BufferAttribute(Float32Array.from(positions,x=>x/50000),3));
   geo.setAttribute('normal',new THREE.BufferAttribute(normals,3,true));
   geo.setIndex(new THREE.BufferAttribute(new Uint16Array(buffer,offset,count),1));
   offset+=count*2;
   group.geometry=geo;
  }
 }
 if(offset!==buffer.byteLength)throw Error('Invalid Go2 geometry');
 return {urdf,parts};
}

export async function loadGo2(){
 const {urdf,parts}=await readParts('preview');
 const loader=new URDFLoader();
 loader.packages={go2_description:'/models/go2'};
 const templates=new Map();
 loader.loadMeshCb=(path,manager,done)=>{
  const file=path.split('/').pop();
  if(!templates.has(file)){
   const group=new THREE.Group();
   parts[file].forEach(({geometry,color},index)=>{
    const material=new THREE.MeshLambertMaterial({color:new THREE.Color(...color),side:THREE.DoubleSide});
    const mesh=new THREE.Mesh(geometry,material);
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.userData={file,index};
    group.add(mesh);
   });
   templates.set(file,group);
  }
  done(templates.get(file).clone());
 };
 const robot=loader.parse(urdf);
 addGo2Light(robot.links.base);
 return robot;
}

// Links, joints and the current motion remain intact during the upgrade.
export async function upgradeGo2(robot){
 const {parts}=await readParts('detail');
 const old=new Set();
 robot.traverse(child=>{
  const {file,index}=child.userData;
  if(!file)return;
  old.add(child.geometry);
  child.geometry=parts[file][index].geometry;
 });
 old.forEach(geometry=>geometry.dispose());
}
