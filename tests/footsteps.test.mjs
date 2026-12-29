import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createFootsteps} from '../src/footsteps.js';

function setup(count,human=false,nav=false,clip=null){
 const scene=new THREE.Scene();
 const steps=createFootsteps(scene);
 const feet=Array.from({length:count},()=>{
  const foot=new THREE.Group();
  foot.rotation.x=-Math.PI/2;
  foot.position.y=.2;
  return foot;
 });
 steps.configure(feet,human,nav,clip);
 const mesh=scene.children[0];
 return {steps,feet,mesh,...mesh.geometry.attributes};
}

test('Go2 keeps four independent contacts, freezes on pause and fades after lift',()=>{
 const {steps,feet,mesh,effect}=setup(4);
 steps.update(0,false);
 feet.forEach(foot=>foot.position.y=.025);
 steps.update(.1,false);
 assert.equal(mesh.geometry.instanceCount,4);
 assert.equal(effect.getW(0),1);
 steps.update(.18,false);
 assert.ok(effect.getZ(0)>0);
 const stamp=effect.version;
 steps.update(.18,false);
 assert.equal(effect.version,stamp);
 feet[0].position.y=.033;
 steps.update(.21,false);
 feet[0].position.y=.025;
 steps.update(.23,false);
 assert.equal(mesh.geometry.instanceCount,4);
 feet[0].position.y=.09;
 steps.update(.28,false);
 steps.update(.46,false);
 assert.ok(effect.getY(3)<1);
 steps.update(.65,false);
 assert.equal(mesh.geometry.instanceCount,3);
 steps.clear();
 assert.equal(mesh.visible,false);
});

test('G1 sole follows the gait frame, freezes in navigation and resets on loop',()=>{
 for(const nav of [false,true]){
  const {steps,feet,placement,effect,mesh}=setup(2,true,nav,nav?null:{frames:[[0,0],[2,0]],duration:2});
  feet[0].position.y=.035;
  steps.update(.1,false);
  assert.equal(mesh.geometry.instanceCount,1);
  assert.equal(effect.getX(0),1);
  assert.equal(effect.getW(0),0);
  feet[0].position.y=.2;
  steps.update(.2,false);
  assert.ok(Math.abs(placement.getX(0)-(.038-(nav?0:.1)))<1e-6);
  steps.update(0,false);
  assert.equal(mesh.visible,false);
 }
});

test('reduced motion shows only grounded pads without ripples',()=>{
 const {feet,steps,effect,mesh}=setup(4);
 steps.update(0,true);
 feet[1].position.y=.025;
 steps.update(.08,true);
 assert.equal(effect.getW(0),0);
 feet[1].position.y=.12;
 steps.update(.16,true);
 assert.equal(mesh.visible,false);
});
