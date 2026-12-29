import fs from 'node:fs';
import {gzipSync} from 'node:zlib';
import {JSDOM} from 'jsdom';
import {ColladaLoader} from 'three/addons/loaders/ColladaLoader.js';
import {MeshoptSimplifier,MeshoptEncoder} from 'meshoptimizer';

globalThis.DOMParser=new JSDOM('').window.DOMParser;
await Promise.all([MeshoptSimplifier.ready,MeshoptEncoder.ready]);
const base='public/models/go2/';
const urdf=fs.readFileSync(base+'go2.urdf','utf8');
const levels=['preview','detail'].map(name=>({name,parts:{},chunks:[]}));

function pack(geometry,{start,count},color,file){
 const positions=[], normals=[], unique=new Map();
 const indices=new Uint32Array(count);
 const {position,normal}=geometry.attributes;
 for(let i=0;i<count;i++){
  const v=(start+i)*3;
  const p=position.array.slice(v,v+3), n=normal.array.slice(v,v+3);
  const key=[...p.map(x=>Math.round(x*50000)),...n.map(x=>Math.round(x*127))].join(',');
  if(!unique.has(key)){
   unique.set(key,positions.length/3);
   positions.push(...p);normals.push(...n);
  }
  indices[i]=unique.get(key);
 }
 const target=Math.min(count,Math.max(120,Math.floor(count*.16/3)*3));
 const [preview]=MeshoptSimplifier.simplifyWithAttributes(indices,Float32Array.from(positions),3,
  Float32Array.from(normals),3,[.002,.002,.002],null,target,.006,[]);
 for(const level of levels){
  const faces=level.name==='preview'?preview:indices;
  const [remap,vertices]=MeshoptEncoder.reorderMesh(faces,true,true);
  if(vertices>65535)throw Error('Index overflow '+file);
  const data=new Int16Array(vertices*6);
  for(let i=0;i<remap.length;i++){
   if(remap[i]===0xffffffff)continue;
   for(let j=0;j<3;j++){
    const value=Math.round(positions[i*3+j]*50000);
    if(Math.abs(value)>32767)throw Error('Position overflow '+file);
    data[remap[i]*3+j]=value;
    data[(vertices+remap[i])*3+j]=Math.round(normals[i*3+j]*32767);
   }
  }
  (level.parts[file]??=[]).push({vertices,count:faces.length,color});
  level.chunks.push(Buffer.from(data.buffer),Buffer.from(Uint16Array.from(faces).buffer));
 }
}

for(const file of fs.readdirSync(base+'dae').filter(f=>f.endsWith('.dae'))){
 const root=new ColladaLoader().parse(fs.readFileSync(base+'dae/'+file,'utf8'),'').scene;
 // URDFLoader replaces the Collada root transform with the link origin.
 root.quaternion.identity();root.position.set(0,0,0);root.updateMatrixWorld(true);
 root.traverse(node=>{
  if(!node.isMesh)return;
  const geo=node.geometry.clone().applyMatrix4(node.matrixWorld);
  if(geo.index)throw Error('Expected non-indexed Collada geometry');
  const groups=geo.groups.length?geo.groups:[{start:0,count:geo.attributes.position.count,materialIndex:0}];
  for(const group of groups)pack(geo,group,[node.material].flat()[group.materialIndex].color.toArray(),file);
 });
}
for(const {name,parts,chunks} of levels){
 const header=Buffer.from(JSON.stringify({urdf,parts})+'\n');
 const bytes=gzipSync(Buffer.concat([header,...chunks]),{level:9});
 fs.writeFileSync(base+name+'.bin.gz',bytes);
 console.log(name,bytes.length,'bytes',Object.values(parts).flat().reduce((n,g)=>n+g.count/3,0),'triangles');
}
