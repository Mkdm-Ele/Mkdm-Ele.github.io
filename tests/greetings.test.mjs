import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {greetGo2,greetG1,greetingDuration} from '../src/greetings.js';

test('Go2 keeps its three supporting paws planted and raises the right front paw',()=>{
 const root={position:{}},angles=new Float64Array(12);
 let lift=0;
 for(let frame=0;frame<=290;frame++){
  greetGo2(frame/100,root,angles);
  for(let i=0;i<4;i++){
   const [hip,thigh,calf]=angles.slice(3*i,3*i+3);
   assert.ok(Math.abs(hip)<1.0472&&thigh>=-1.5708&&thigh<=3.4907&&calf>=-2.7227&&calf<=-.83776);
   const side=i%2?-.0955:.0955;
   const length=.213*(Math.cos(thigh)+Math.cos(thigh+calf));
   const depth=length*Math.cos(hip)-side*Math.sin(hip);
   if(i===1){lift=Math.max(lift,.426*Math.cos(.7)-depth);continue;}
   assert.ok(Math.abs(root.position.x-.213*(Math.sin(thigh)+Math.sin(thigh+calf)))<1e-6);
   assert.ok(Math.abs(-root.position.z+side*Math.cos(hip)+length*Math.sin(hip)-side)<1e-6);
   assert.ok(Math.abs(depth-(.426*Math.cos(.7)+root.position.x*.018/.049))<1e-6);
  }
 }
 assert.ok(lift>.18);
});

test('G1 waves without changing the leg joints and returns to the recorded stand',()=>{
 const rest=JSON.parse(readFileSync('public/models/g1/model.json','utf8')).stand.slice(7);
 const out=new Float64Array(21);
 assert.equal(greetG1(1.3,rest,out),1);
 assert.deepEqual([...out.slice(0,12)],rest.slice(0,12));
 assert.ok(out[17]<-.8);
 assert.equal(greetG1(greetingDuration,rest,out),0);
 assert.deepEqual([...out],rest);
});

test('only the Go2 right calf oscillates during the raised wave',()=>{
 const pose=t=>{
  const angles=new Float64Array(12);
  greetGo2(t,{position:{}},angles);
  return angles;
 };
 const a=pose(1.05),b=pose(1.35);
 assert.ok(Math.abs(a[5]-b[5])>.9);
 a[5]=b[5];
 assert.deepEqual(a,b);
});
