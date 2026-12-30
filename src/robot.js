import {createTurntable} from './turntable.js';
import {createMotionEcho} from './motion-echo.js';
import {greetGo2,greetG1,greetingDuration} from './greetings.js';
import {createFootsteps} from './footsteps.js';
import {createBlueprint} from './blueprint.js';
import { loadG1 } from './g1.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {loadGo2,upgradeGo2} from './go2.js';
import {initialModel,initialMotion,defaultRun} from './model-assets.js';
import { parseEpisode, sampleEpisode, createEpisodeSample } from './vop-episode.js';
import { createEpisodeScene } from './vop-scene.js';
import { createPerceptionMap } from './vop-perception.js';
import { GO2_JOINTS, parseJointMotion, sampleJointMotion, poseAngles, smoothStep } from './go2-motion.js';

export function initRobot() {
 const viewport = document.querySelector('#robot-viewport');
 const consoleEl = document.querySelector('.robot-console');
 const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
 renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
 renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
 renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
 viewport.append(renderer.domElement); renderer.domElement.setAttribute('aria-hidden', 'true');
 const scene = new THREE.Scene();
 const camera = new THREE.PerspectiveCamera(31, 1, .01, 30);
 const defaultPosition = new THREE.Vector3(1.03, .68, 1.18);
 const target = new THREE.Vector3(0, .19, 0);
 camera.position.copy(defaultPosition);
 const controls = new OrbitControls(camera, renderer.domElement);
 controls.target.copy(target); controls.enableDamping = true; controls.dampingFactor = .07;
 controls.minDistance = .65; controls.maxDistance = 3.5; controls.maxPolarAngle = Math.PI * .495; controls.autoRotateSpeed = 1.1;
 scene.add(new THREE.HemisphereLight(0xffffff, 0xc0cbd4, 1.4));
 const key = new THREE.DirectionalLight(0xffffff, 2);
 key.position.set(1, 2.5, 1.5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
 Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: .1, far: 6 });
 key.shadow.bias = -.00015; key.shadow.normalBias = .007; scene.add(key);
 const fill = new THREE.DirectionalLight(0xdde9ff, .6); fill.position.set(-2, 1, -1); scene.add(fill);
 const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: .09, depthWrite: false }));
 ground.rotation.x = -Math.PI / 2; ground.position.y = -.001; ground.receiveShadow = true; scene.add(ground);
 const grid = new THREE.GridHelper(1.8, 30, 0xc8d3da, 0xd7dfe4);
 grid.position.y = -.002; grid.material.transparent = true; grid.material.opacity = .22; scene.add(grid);

 const updateTurntable=createTurntable(grid,key,fill,ground);
 const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
 const robotRoot = new THREE.Group(); robotRoot.rotation.x = -Math.PI / 2; scene.add(robotRoot);

 let robot, ready = false, switching = false, visible = true, mode = 'stand';
 let runClip, runPromise, modeRequest = 0, playbackTime = 0, paused = false, speed = 1;
 let redraw=true;
 const invalidate=()=>{redraw=true;};
 controls.addEventListener('change',invalidate);
 let transition = null, lastFrameTime, viewFit = 1;
 let vopClip, vopScene, vopSample, perception;
 let humanoid=false, g1;
 const episodes=new Map();
 const activeMotion=()=>humanoid?g1.clips[mode]:runClip;
 const modelButtons=[...document.querySelectorAll('[data-model]')];
 const gaitButton=document.querySelector('[data-pose="crouch"]');
 const currentAngles = poseAngles('stand');
 const sampledAngles = new Float64Array(GO2_JOINTS.length);
 let staticAngles = poseAngles('stand');
 const footPosition = new THREE.Vector3();
 let feet = [];
 const footsteps=createFootsteps(scene);
 const echo=createMotionEcho(scene,robotRoot,applyAngles);
 const echoButton=document.querySelector('#motion-echo');
 let echoEnabled=new URLSearchParams(location.search).get('echo')==='1'||!reducedMotion.matches;
 echoButton.setAttribute('aria-pressed',String(echoEnabled));
 echoButton.addEventListener('click',()=>{
  invalidate();
  echoEnabled=!echoEnabled;
  echoButton.setAttribute('aria-pressed',String(echoEnabled));
  if(!echoEnabled)echo.clear();
 });
 const greetingAngles=new Float64Array(21);
 let idleTime=0,greetingAt=4;
 function idleGesture(elapsed){
  if(reducedMotion.matches && idleTime<greetingAt)return;
  idleTime+=Math.min(.1,elapsed);
  if(idleTime<greetingAt)return;
  const t=reducedMotion.matches?greetingDuration:Math.min(greetingDuration,idleTime-greetingAt);
  if(humanoid){
   g1.openHand(greetG1(t,g1.stand,greetingAngles));
   g1.articulate(greetingAngles);
  }else{
   greetGo2(t,robotRoot,currentAngles);
   applyAngles(currentAngles);
  }
  if(t===greetingDuration){idleTime=0;greetingAt=14+Math.random()*9;}
 }
 const loading = document.querySelector('#viewer-loading');
 const label = document.querySelector('#loading-label');
 const status = document.querySelector('#model-status');
 const poseButtons = [...document.querySelectorAll('[data-pose]')];
 const vopViewbar = document.querySelector('#vop-viewbar');
 const vopReadout = document.querySelector('#vop-readout');
 const distanceLabel=document.querySelector('#vop-distance').parentElement.firstChild;
 const vopPerception = document.querySelector('#vop-perception');
 const originalHeading = document.querySelector('.console-heading').innerHTML.replace('Meet G1','Meet Go2');
 const timelineLabel = document.querySelector('label[for="run-progress"]');
 const runControls = document.querySelector('#run-controls');
 const pauseButton = document.querySelector('#pause-run');
 const progress = document.querySelector('#run-progress');
 const timeLabel = document.querySelector('#run-time');
 const speedSelect = document.querySelector('#run-speed');
 poseButtons.forEach(button => button.disabled = true);

 function applyAngles(angles) {
  GO2_JOINTS.forEach((name, index) => robot.setJointValue(name, angles[index]));
  // The recording has no base pose. Keep the model in place and place the lowest
  // foot on the display floor using the URDF's 0.022 m foot radius.
  robotRoot.position.y = 0;
  robotRoot.updateMatrixWorld(true);
  let lowest = Infinity;
  for (const foot of feet) {
   footPosition.setFromMatrixPosition(foot.matrixWorld);
   lowest = Math.min(lowest, footPosition.y - .022);
  }
  robotRoot.position.y = -lowest + .003;
 }

 function updatePlaybackUI() {
  const clip = mode === 'vop' ? vopClip : activeMotion();
  if (!clip) return;
  const time = Math.min(playbackTime, clip.duration), digits = mode === 'vop' ? 2 : 1;
  progress.value = String(time);
  const formatted = time.toFixed(digits) + ' / ' + clip.duration.toFixed(digits) + ' s';
  if (timeLabel.textContent !== formatted) timeLabel.textContent = formatted;
  progress.setAttribute('aria-valuetext', time.toFixed(digits) + ' of ' + clip.duration.toFixed(digits) + ' seconds');
 }
 function updateRunStatus() {
  consoleEl.classList.toggle('playback-paused',paused);
  const nav = mode === 'vop', ended = nav && playbackTime >= vopClip.duration;
  distanceLabel.textContent=ended && vopClip.success?'Reached':'To goal ';
  pauseButton.textContent = ended ? 'Replay' : paused ? 'Resume' : 'Pause';
  pauseButton.setAttribute('aria-label', (ended ? 'Replay' : paused ? 'Resume' : 'Pause') + (nav ? ' VOP-Nav' : mode==='walk'?' walking':' running'));
  if(mode==='walk'){status.textContent=paused?'WALK PAUSED':'WALKING · RECORDED MOTION';return;}
  status.textContent = nav ? (ended ? (vopClip.success ? 'GOAL REACHED · RECORDED RESULT' : 'EPISODE COMPLETE') : paused ? 'VOP-NAV PAUSED' : 'VOP-NAV · RECORDED EPISODE') : paused ? 'RUN PAUSED' : 'RUNNING · RECORDED MOTION';
 }
 function updateEpisodeFrame() {
  sampleEpisode(vopClip, playbackTime, vopSample);
  if(humanoid)g1.articulate(vopSample.joints);
  else {
   currentAngles.set(vopSample.joints);
   GO2_JOINTS.forEach((name,i)=>robot.setJointValue(name,currentAngles[i]));
  }
  // Unlike Run, this recording includes the measured base pose: never floor-fit it.
  vopScene.update(vopSample);
  const distance = Math.hypot(vopSample.robot[0]-vopClip.goal[0],vopSample.robot[1]-vopClip.goal[1]);
  document.querySelector('#vop-distance').textContent = distance.toFixed(2) + ' m';
  document.querySelector('#vop-velocity').textContent = Math.hypot(...vopSample.velocity.slice(0,2)).toFixed(2) + ' m/s';
  document.querySelector('#vop-travelled').textContent = vopSample.distance.toFixed(2) + ' m';
  perception?.update(vopSample.frameIndex);
  updatePlaybackUI();
 }
 function setMode(next) {
  echo.clear();
  g1?.openHand(0);
  idleTime=0;
  greetingAt=4;
  if(mode==='stand'&&!humanoid){
   robotRoot.position.x=robotRoot.position.z=0;
  }
  const changeFraming=humanoid&&(mode==='run')!==(next==='run');
  const wasNav = mode === 'vop';
  mode = next;
  const nav = mode === 'vop', playing = nav || mode === 'run' || mode==='walk';
  transition = nav || humanoid ? null : { from: currentAngles.slice(), elapsed: 0 };
  runControls.hidden = !playing;
  consoleEl.classList.remove('playback-paused');
  vopViewbar.hidden = vopReadout.hidden = !nav;
  vopPerception.hidden = !nav || humanoid;
  consoleEl.classList.toggle('vop-mode', nav);
  vopScene?.setVisible(nav); grid.visible = !nav;
  // Preserve recorded angles exactly; the simulator has sub-milliradian limit overshoot.
  if(!humanoid)GO2_JOINTS.forEach(name => { robot.joints[name].ignoreLimits = nav; });
  document.querySelector('.console-heading').innerHTML = nav ? '<div><h2 id="playground-title">VOP-Nav<span class="accent-dot">.</span></h2></div><span class="model-badge">EPISODE REPLAY</span>' : humanoid?originalHeading.replace('Go2','G1'):originalHeading;
  poseButtons.forEach(button => {
   const active = button.dataset.pose === mode;
   if(button.dataset.pose==='stand')button.title=active&&!reducedMotion.matches?'Wave hello':'';
   button.classList.toggle('active', active); button.setAttribute('aria-pressed', String(active));
  });
  if (nav || wasNav) {
   controls.autoRotate = false; rotateButton.setAttribute('aria-pressed','false');rotateButton.querySelector('span').textContent='Auto-rotate';
   controls.minDistance = nav ? 1.5 : .65; controls.maxDistance = nav ? 60 : humanoid?7:3.5;
   camera.fov = nav ? 40 : 31; camera.far = nav ? 120 : 30; camera.updateProjectionMatrix();
   updateTurntable(0,nav,reducedMotion.matches);
   key.shadow.intensity=nav ? .36 : 1;
   const extent = nav ? 9 : 1.6;
   Object.assign(key.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent,far:nav?30:6});key.shadow.camera.updateProjectionMatrix();
  }
  if (playing) {
   const nodes=humanoid?['left','right'].map(side=>g1.root.getObjectByName(side+'_ankle_roll_link')):feet;
   footsteps.configure(nodes,humanoid,nav,humanoid&&!nav?activeMotion():null);
   playbackTime = 0; paused = false;
   progress.max = String(Number((nav ? vopClip : activeMotion()).duration.toFixed(6)));
   const playback=(nav?'VOP-Nav':mode==='walk'?'Walking':'Running')+' playback';
   runControls.setAttribute('aria-label',playback);
   progress.setAttribute('aria-label',playback+' position');
   speedSelect.setAttribute('aria-label',playback+' speed');
   timelineLabel.textContent=nav?'Recorded navigation · '+Math.round(1/vopClip.dt)+' Hz':humanoid?'G1 · MuJoCo · 50 Hz':'Recorded motion';
   updateRunStatus();updatePlaybackUI();
  } else { footsteps.clear(); if(!humanoid)staticAngles = poseAngles(mode); status.textContent = 'READY TO EXPLORE'; }
  if (nav) {
   updateEpisodeFrame();setVopView('overview');perception?.show();
  } else if(humanoid){
   g1.pose(robotRoot,mode,0);
   if(wasNav||changeFraming)reset();
  } else if (wasNav) {
   robotRoot.position.set(0,0,0);robotRoot.rotation.set(-Math.PI/2,0,0);applyAngles(currentAngles);reset();
  }
 }
 function setVopView(view) {
  if (!vopScene || mode !== 'vop') return;
  if(view==='side'||view==='rear'){controls.autoRotate=false;rotateButton.setAttribute('aria-pressed','false');rotateButton.querySelector('span').textContent='Auto-rotate';}
  vopScene.setView(view);
  document.querySelectorAll('[data-vop-view]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.vopView===view)));
 }
 document.querySelectorAll('[data-vop-view]').forEach(button=>button.addEventListener('click',()=>setVopView(button.dataset.vopView)));
 document.querySelector('#vop-trail').addEventListener('change',event=>vopScene?.setPathVisible(event.target.checked));

 async function loadRun() {
  if (runClip) return runClip;
  if (!runPromise) {
   runPromise = (async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
     const response = await fetch('/models/go2/motions/run.csv', { signal: controller.signal });
     if (!response.ok) throw new Error('Motion file could not load.');
     const clip = parseJointMotion(await response.text());
     GO2_JOINTS.forEach((name, index) => {
      const joint = robot.joints[name];
      if (!joint) throw new Error('Model is missing joint: ' + name);
      if (clip.frames.some(frame => frame[index] < joint.limit.lower || frame[index] > joint.limit.upper))
       throw new Error('Motion exceeds joint limits: ' + name);
     });
     runClip = clip;
     return clip;
    } finally { clearTimeout(timeout); }
   })();
  }
  try { return await runPromise; }
  finally { runPromise = null; }
 }

 async function loadVop(isG1) {
  if(episodes.has(isG1))return episodes.get(isG1);
  const promise=(async()=>{
   const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),20000);
   try {
    const url=isG1?'/models/g1/episode.json':'/models/go2/motions/vop-nav/episode.json';
    const response=await fetch(url,{signal:controller.signal});
    if(!response.ok)throw new Error('Episode unavailable');
    const clip=parseEpisode(await response.json(),isG1?g1.names:GO2_JOINTS);
    if(!isG1)GO2_JOINTS.forEach((name,i)=>{
     const joint=robot.joints[name];
     if(!joint||clip.frames.some(frame=>frame.joints[i]<joint.limit.lower-.001||frame.joints[i]>joint.limit.upper+.001))
      throw new Error('Episode joint outside model limits: '+name);
    });
    const arena=createEpisodeScene(clip,{scene,camera,controls,robotRoot,renderer});
    arena.setVisible(false);
    return {clip,arena,sample:createEpisodeSample(clip),map:isG1?null:createPerceptionMap(clip)};
   } finally {clearTimeout(timeout);}
  })();
  episodes.set(isG1,promise);
  try{return await promise;}catch(error){episodes.delete(isG1);throw error;}
 }
 function selectEpisode({clip,arena,sample,map}){
  vopScene=arena;vopSample=sample;vopClip=clip;perception=map;
  arena.setPathVisible(document.querySelector('#vop-trail').checked);
  document.querySelector('#vop-dynamic-count').textContent=clip.obstacles.filter(o=>o.kind==='dynamic').length;
  document.querySelector('#vop-static-count').textContent=clip.obstacles.filter(o=>!['dynamic','wall'].includes(o.kind)).length;
 }
 poseButtons.forEach(button=>button.addEventListener('click',async()=>{
  const next=button.dataset.pose,request=++modeRequest;
  if(next==='stand'&&mode==='stand'&&!reducedMotion.matches){
   if(idleTime<greetingAt)idleTime=greetingAt;
   return;
  }
  if(next!=='vop'&&(humanoid||next!=='run')){setMode(next);return;}
  if(mode===next)return;
  const name=next==='vop'?'VOP-Nav':'Run';
  button.disabled=true;button.textContent='Loading…';status.textContent='LOADING '+name.toUpperCase();
  try {
   const result=await (next==='vop'?loadVop(humanoid):loadRun());
   if(request!==modeRequest)return;
   if(next==='vop')selectEpisode(result);
   setMode(next);
  } catch(error){
   if(request===modeRequest)status.textContent=name.toUpperCase()+' UNAVAILABLE · CLICK '+name.toUpperCase()+' TO RETRY';
   console.warn('Robot motion:',error.message);
  } finally {button.disabled=switching||!(humanoid||ready);button.textContent=name;}
 }));
 const blueprint=createBlueprint(renderer,scene,camera,robotRoot);
 controls.addEventListener('start',blueprint.stop);
 reducedMotion.addEventListener('change',blueprint.stop);
 consoleEl.addEventListener('click',blueprint.stop,true);
 viewport.addEventListener('keydown',blueprint.stop);
 async function selectModel(button){
  const next=button.dataset.model==='g1';
  if(switching||(next===humanoid&&(next?g1:ready)))return;
  blueprint.stop();
  const changing=!!(humanoid?g1:ready);
  switching=true;
  ++modeRequest;
  poseButtons.forEach(b=>b.disabled=true);
  modelButtons.forEach(b=>b.disabled=true);
  try{
   if(next&&!g1){
    button.textContent='…';
    g1=await loadG1();
    g1.root.visible=false;
    robotRoot.add(g1.root);
   }
   if(!next&&!ready){
    button.textContent='…';
    robot=await loadGo2();
    robot.visible=false;
    robotRoot.add(robot);
    feet=['FL','FR','RL','RR'].map(leg=>robot.links[leg+'_foot']);
    ready=true;
   }
   let animate=changing&&!reducedMotion.matches&&visible&&!document.hidden;
   if(animate){
    if(mode==='vop'){
     setMode('stand');
     resizeViewer();
    }
    try{blueprint.captureOld();}
    catch(error){blueprint.stop();animate=false;console.warn('Blueprint unavailable',error);}
   }
   if(!next){
    robotRoot.position.set(0,0,0);
    robotRoot.rotation.set(-Math.PI/2,0,0);
    currentAngles.set(poseAngles('stand'));
    applyAngles(currentAngles);
   }
   humanoid=next;
   if(robot)robot.visible=!next;
   if(g1)g1.root.visible=next;
   gaitButton.dataset.pose=next?'walk':'crouch';
   gaitButton.textContent=next?'Walk':'Crouch';

   grid.scale.setScalar(next?1.55:1);
   controls.maxDistance=next?7:3.5;
   viewport.setAttribute('aria-label',viewport.getAttribute('aria-label').replace(/Go2|G1/,next?'G1':'Go2'));
   modelButtons.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
   loading.classList.toggle('loaded',next||ready);
   document.querySelector('#model-dot').classList.add('ready');
   label.hidden=true;
   if(defaultRun&&!changing&&humanoid){
    setMode('run');
    paused=reducedMotion.matches;
    lastFrameTime=undefined;
    updateRunStatus();
   }else{
    setMode('stand');
    reset();
   }
   if(animate){
    try{blueprint.start(button.dataset.model,next?g1.names.length:GO2_JOINTS.length);}
    catch(error){blueprint.stop();console.warn('Blueprint unavailable',error);}
   }
  }catch(error){
   status.textContent=(next?'G1':'GO2')+' UNAVAILABLE · CLICK TO RETRY';
   console.warn(error);
  }finally{
   button.textContent=next?'G1':'Go2';
   switching=false;
   poseButtons.forEach(b=>b.disabled=!(humanoid||ready));
   modelButtons.forEach(b=>b.disabled=false);
  }
 }
 modelButtons.forEach(button=>button.addEventListener('click',()=>selectModel(button)));
 pauseButton.addEventListener('click', () => {
  invalidate();
  if(mode==='vop' && playbackTime>=vopClip.duration){playbackTime=0;paused=false;updateEpisodeFrame();}
  else paused=!paused;
  updateRunStatus();
 });
 speedSelect.addEventListener('change', () => { speed = Number(speedSelect.value); });
 progress.addEventListener('input', () => {
  invalidate();
  footsteps.clear();
  if(mode==='vop' && vopClip){
   playbackTime=Math.min(Number(progress.value),vopClip.duration);
   if(playbackTime>=vopClip.duration)paused=true;
   updateEpisodeFrame();updateRunStatus();return;
  }
  if(humanoid){
   if(mode==='walk'||mode==='run'){
    playbackTime=Number(progress.value);g1.pose(robotRoot,mode,playbackTime);updatePlaybackUI();
   }
   return;
  }
  if (!runClip || mode !== 'run') return;
  playbackTime=Number(progress.value);transition=null;
  sampleJointMotion(runClip,playbackTime,currentAngles);applyAngles(currentAngles);updatePlaybackUI();
 });

 let detailRequested=false;
 function checkDetail(){
  if(!ready||humanoid||detailRequested)return;
  if(!document.fullscreenElement&&(mode==='vop'||controls.getDistance()>=1.45*viewFit))return;
  detailRequested=true;
  upgradeGo2(robot).then(invalidate).catch(error=>console.warn('Keeping Go2 preview',error));
 }
 controls.addEventListener('change',checkDetail);
 document.addEventListener('fullscreenchange',checkDetail);

 const reset=()=>{
  if(mode==='vop'){vopScene.fit();return;}
  const close=humanoid&&mode==='run';
  target.y=close ? .89 : humanoid ? .61 : .19;
  if(close)defaultPosition.set(1.50,1.24,1.12);
  else if(humanoid)defaultPosition.set(2.80,1.15,1.74);
  else defaultPosition.set(1.03,.68,1.18);
  camera.up.set(0,1,0);
  camera.position.copy(defaultPosition).sub(target).multiplyScalar(viewFit).add(target);
  controls.target.copy(target);
  controls.update();
 };
 const zoom = factor => {
  const offset = camera.position.clone().sub(controls.target);
  offset.setLength(THREE.MathUtils.clamp(offset.length() * factor, controls.minDistance, controls.maxDistance));
  camera.position.copy(controls.target).add(offset); controls.update();
 };
 document.querySelector('#reset-view').addEventListener('click', reset);
 document.querySelector('#zoom-in').addEventListener('click', () => zoom(.85));
 document.querySelector('#zoom-out').addEventListener('click', () => zoom(1.18));
 const rotateButton = document.querySelector('#auto-rotate');

 selectModel(modelButtons.find(b=>b.dataset.model===initialModel)).then(()=>{
   checkDetail();
   const motion=initialMotion;
   if(defaultRun)return;
   if(motion==='run'||motion==='vop'||(humanoid&&motion==='walk'))document.querySelector('[data-pose="'+motion+'"]').click();
  });
 rotateButton.addEventListener('click', () => {
  controls.autoRotate = !controls.autoRotate;
  rotateButton.setAttribute('aria-pressed', String(controls.autoRotate));
  rotateButton.querySelector('span').textContent = controls.autoRotate ? 'Stop rotation' : 'Auto-rotate';
 });
 const fullscreen = document.querySelector('#fullscreen');
 if (!document.fullscreenEnabled) fullscreen.hidden = true;
 fullscreen.addEventListener('click', async () => {
  try {
   if (document.fullscreenElement) await document.exitFullscreen();
   else await consoleEl.requestFullscreen();
  } catch { status.textContent = 'FULLSCREEN UNAVAILABLE'; }
 });
 document.addEventListener('fullscreenchange', () => {
  fullscreen.setAttribute('aria-label', document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen');
  fullscreen.title = document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen';
 });
 viewport.addEventListener('keydown', event => {
  if (event.key === '+' || event.key === '=') zoom(.9);
  else if (event.key === '-') zoom(1.1);
  else if (event.key.toLowerCase() === 'r') reset();
  else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
   event.preventDefault();
   const spherical = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
   if (event.key === 'ArrowLeft') spherical.theta -= .12;
   if (event.key === 'ArrowRight') spherical.theta += .12;
   if (event.key === 'ArrowUp') spherical.phi = Math.max(.1, spherical.phi - .1);
   if (event.key === 'ArrowDown') spherical.phi = Math.min(controls.maxPolarAngle, spherical.phi + .1);
   camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(spherical)); controls.update();
  }
 });
 function resizeViewer(){
  invalidate();
  const width = viewport.clientWidth, height = viewport.clientHeight;
  if (!width || !height) return;
  const aspect = width / height;
  const nextFit = Math.max(1, Math.min(1.65, 1.25 / aspect));
  if(mode!=='vop')camera.position.sub(controls.target).multiplyScalar(nextFit / viewFit).add(controls.target);
  viewFit = nextFit;
  if(camera.aspect!==aspect)blueprint.stop();
  renderer.setSize(width, height); camera.aspect = aspect; camera.updateProjectionMatrix();
  if(mode==='vop')vopScene.fit();
  controls.update();
 }
 new ResizeObserver(resizeViewer).observe(viewport);
 new IntersectionObserver(entries => {
  visible = entries[0].isIntersecting; lastFrameTime = undefined;
  if(!visible)blueprint.stop();
 }, { rootMargin: '100px' }).observe(consoleEl);
 document.addEventListener('visibilitychange', () => { lastFrameTime = undefined; });

 renderer.setAnimationLoop(now => {
  const elapsed = lastFrameTime === undefined ? 0 : Math.max(0, (now - lastFrameTime) / 1000);
  lastFrameTime = now;
  if (!visible || document.hidden) return;
  if(blueprint.render(now))return;
  // Keep the last composited frame while paused, unless input or damping
  // changes the view. Navigation still updates its wall occlusion.
  const frozen=paused&&(mode==='walk'||mode==='run');
  controls.update(Math.min(elapsed,.1));
  if(frozen&&!redraw)return;
  if((ready||humanoid) && mode==='vop' && !paused){
   playbackTime=Math.min(vopClip.duration,playbackTime+elapsed*speed);updateEpisodeFrame();
   if(playbackTime>=vopClip.duration){paused=true;updateRunStatus();}
  }
  if(humanoid && (mode==='walk'||mode==='run') && !paused){
   playbackTime=(playbackTime+elapsed*speed)%activeMotion().duration;
   g1.pose(robotRoot,mode,playbackTime);updatePlaybackUI();
  }
  if (!humanoid && ready && mode!=='vop' && (mode === 'run' ? !paused : transition)) {
   let destination = staticAngles;
   if (mode === 'run') {
    if (!paused) playbackTime = (playbackTime + elapsed * speed) % runClip.loopDuration;
    destination = sampleJointMotion(runClip, playbackTime, sampledAngles);
    updatePlaybackUI();
   }
   if (transition) {
    transition.elapsed += elapsed;
    const mix = smoothStep(transition.elapsed / .35);
    for (let i = 0; i < currentAngles.length; i++)
     currentAngles[i] = THREE.MathUtils.lerp(transition.from[i], destination[i], mix);
    if (mix === 1) transition = null;
   } else currentAngles.set(destination);
   applyAngles(currentAngles);
  }
  if(mode==='stand' && (humanoid||ready) && !switching && !transition)idleGesture(elapsed);
  if(mode==='walk'||mode==='run'||mode==='vop'){
   footsteps.update(playbackTime,reducedMotion.matches);
   if(echoEnabled)echo.update(playbackTime,mode,humanoid?g1:null,mode==='vop'?vopClip:activeMotion(),currentAngles,vopSample);
  }
  if(grid.visible && !frozen){
   updateTurntable(elapsed,false,reducedMotion.matches);
  }
  if(mode==='vop')vopScene.updateOcclusion(elapsed);
  renderer.render(scene, camera);
  redraw=false;
 });
 renderer.domElement.addEventListener('webglcontextlost', event => {
  blueprint.stop();
  event.preventDefault(); loading.classList.remove('loaded');
  label.hidden=false;label.textContent = '3D view interrupted. Reload the page to restore it.'; status.textContent = 'VIEWER INTERRUPTED';
 });
}
