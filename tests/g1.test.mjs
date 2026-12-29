import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parseEpisode,sampleEpisode} from '../src/vop-episode.js';

const read=name=>readFile(new URL('../public/models/g1/'+name+'.json',import.meta.url),'utf8').then(JSON.parse);
const model=await read('model');
const episode=parseEpisode(await read('episode'),model.names);

test('G1 gait clips and navigation use the same 21 articulated joints',()=>{
 assert.equal(model.names.length,21);
 for(const b of model.bodies.filter(b=>b.axis))assert.equal(model.names[b.idx],b.joint);
 for(const name of ['walk','run']){
  const frames=model.clips[name];
  assert.ok(frames.every(f=>f.length===28&&f.every(Number.isFinite)&&f[2]>.53));
  const speed=(frames.at(-1)[0]-frames[0][0])/((frames.length-1)*model.dt);
  assert.ok(name==='walk'?speed>.5&&speed<1.1:speed>1.8);
 }
 assert.equal(sampleEpisode(episode,3.57).joints.length,21);
});

test('recorded G1 episode pauses, detours, clears obstacles and enters the goal',()=>{
 assert.equal(episode.source.actor,'logs/g1_direct/actor.pt');
 assert.equal(episode.obstacles.filter(o=>o.kind==='dynamic').length,8);
 let min=Infinity;
 const lateral=[];
 for(const {robot:[x,y,z],obstacles,t} of episode.frames){
  assert.ok(z>.53);
  lateral.push(y);
  if(t>=3.4&&t<=4.4)assert.ok(Math.hypot(x+1.3,y-.55)<.05);
  obstacles.forEach(([ox,oy,,, ,qz,qw],i)=>{
   // Match the simulator's 0.34 m footprint and oriented box distances.
   const {shape,dimensions_m:[a,b]}=episode.obstacles[i];
   const dx=x-ox,dy=y-oy,cos=1-2*qz*qz,sin=2*qz*qw;
   const gap=shape==='cylinder'?Math.hypot(dx,dy)-a:
    Math.hypot(Math.max(0,Math.abs(dx*cos+dy*sin)-a/2),Math.max(0,Math.abs(dy*cos-dx*sin)-b/2));
   min=Math.min(min,gap-.34);
  });
 }
 assert.ok(min>0&&Math.abs(min-episode.source.min_margin_m)<1e-5);
 assert.ok(Math.max(...lateral)-Math.min(...lateral)>2.5);
 const [x,y]=episode.frames.at(-1).robot;
 assert.ok(episode.success&&Math.hypot(x-episode.goal[0],y-episode.goal[1])<episode.goal_radius);
});
