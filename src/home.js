import {initialModel,initialMotion} from './model-assets.js';
import './home.css';
import { mountPortfolio } from './portfolio.js';
import { mountHomeMotion } from './home-motion.js';
import { mountHomeBlog } from './blog/public.js';
import { createIcons, ArrowUpRight, Github, RotateCcw, Maximize2, Minimize2, Rotate3d, ZoomIn, ZoomOut, X, Layers, Play } from 'lucide';

import { lingbotCard, mountLingbot } from './lingbot.js';

const runPreview=initialModel==='g1'&&initialMotion==='run';
const figures = [
  { file:'vop-real-world.png', title:'Real-world deployment', alt:'Unitree Go2 navigating people and static obstacles with a visualized velocity-obstacle field', desc:'VOP-Nav is deployed on a Unitree Go2 in dynamic, crowded environments.' },
  { file:'vop-pipeline.png', title:'System architecture', alt:'VOP-Nav three-stage training pipeline and real-world deployment architecture', desc:'A three-stage pipeline connects a basic policy, VOP-Net training, and navigation-policy learning to real-world deployment.' },
  { file:'vop-velocity.png', title:'Safe velocity region', alt:'Safe velocity regions and velocity obstacles for a robot surrounded by moving obstacles', desc:'Velocity Obstacle geometry describes which velocities remain feasible as nearby obstacles move.' },
  { file:'vop-environments.png', title:'Simulation environments', alt:'Forest, office, square, and slow training environments in simulation', desc:'Forest, office, square, and slow environments provide diverse conditions for training and evaluation.' },
];
const icon = (name, cls='') => `<i data-lucide="${name}" class="${cls}"></i>`;
document.querySelector('#app').innerHTML = `
  <a class="skip-link" href="#playground">Skip to the robot</a>
  <div class="site-shell home">
    <header class="site-header"><a href="#" class="wordmark" aria-label="Mkdm-Ele home">m<span class="wordmark-k">k</span><span class="wordmark-dot">.</span><span class="wordmark-name">Mkdm-Ele</span></a><nav aria-label="Main navigation"><a href="#playground">Playground</a><a href="#research">Research</a><a href="#blog">Blog</a><a href="https://github.com/Mkdm-Ele" target="_blank" rel="noopener noreferrer" class="nav-github">GitHub ${icon('arrow-up-right')}</a></nav></header>
    <main>
      <section class="intro" aria-labelledby="intro-title">
        <div class="intro-copy">
          <h1 id="intro-title"><span>Hi, I&rsquo;m</span> Mkdm-Ele<span class="accent-dot">.</span></h1>
          <ul class="topic-line" aria-label="Research interests">
            <li>Reinforcement Learning</li>
            <li>Navigation</li>
            <li>Manipulation</li>
          </ul>
          <p class="bio">I&rsquo;m a senior in Intelligent Sensing Engineering at <strong>Shanghai Jiao Tong University</strong>.<br> I&rsquo;ve been admitted by recommendation to SJTU&rsquo;s graduate program.</p>
          <p class="bio">My research focuses on reinforcement learning for motion control and navigation, as well as loco-manipulation.</p>
        </div>
        <a class="identity-card" href="https://github.com/Mkdm-Ele" target="_blank" rel="noopener noreferrer" aria-label="Visit Mkdm-Ele on GitHub">
          <div class="avatar-well"><img src="/assets/avatar.jpg" alt="" width="74" height="74"></div>
          <div><span class="identity-name">Mkdm-Ele ${icon('arrow-up-right')}</span>
            <span class="identity-sub">SJTU &middot; Incoming graduate student</span>
          </div>
        </a>
      </section>
      <section id="playground" class="playground" aria-labelledby="playground-title">
        <div class="section-label"><span><span class="section-number">01</span> PLAYGROUND</span>
          <div class="robot-picker" role="group" aria-label="Robot model">
            <button disabled data-model="go2" aria-pressed="${initialModel==='go2'}">Go2</button>
            <button disabled data-model="g1" aria-pressed="${initialModel==='g1'}">G1</button>
          </div>
        </div>
        <div class="robot-console">
          <div class="console-heading"><div><p class="eyebrow">UNITREE ROBOTICS</p><h2 id="playground-title">Meet ${initialModel==="g1"?"G1":"Go2"}<span class="tiny-period">.</span></h2></div></div>
          <div class="vop-viewbar" id="vop-viewbar" hidden>
            <div class="vop-views" role="group" aria-label="Navigation camera"><button data-vop-view="overview" aria-pressed="true">Overview</button><button data-vop-view="side" aria-pressed="false">Side follow</button><button data-vop-view="rear" aria-pressed="false">Rear follow</button><button data-vop-view="top" aria-pressed="false">Top view</button></div>
            <label class="vop-trail-toggle"><input id="vop-trail" type="checkbox"> Trajectory</label>
          </div>
          <div id="robot-viewport" role="region" tabindex="0" aria-label="Interactive ${initialModel==="g1"?"G1":"Go2"} robot. Drag to orbit, scroll to zoom, right-drag to pan. Use arrow keys to orbit, plus or minus to zoom, and R to reset."><div class="viewer-loading" id="viewer-loading"><img src="/models/${initialModel}/${runPreview?'run':'stand'}.webp" fetchpriority="high" alt=""><span id="loading-label" hidden></span></div></div>
          <div class="vop-readout" id="vop-readout" hidden>
            <div class="vop-legend"><span><i class="vop-dot moving"></i><b id="vop-dynamic-count">8</b> moving</span><span><i class="vop-dot fixed"></i><b id="vop-static-count">6</b> static</span><span class="vop-legend-path">— Travelled path</span></div>
            <div class="vop-metrics"><span>To goal <strong id="vop-distance">—</strong></span><span>Speed <strong id="vop-velocity">—</strong></span><span>Travelled <strong id="vop-travelled">—</strong></span></div>
          </div>
          <div class="stage-caption"><span class="live-status"><span id="model-dot"></span><span id="model-status" role="status">LOADING MODEL</span></span></div>
          <div class="viewer-tools"><button class="round-button" id="zoom-in" aria-label="Zoom in" title="Zoom in">${icon('zoom-in')}</button><button class="round-button" id="zoom-out" aria-label="Zoom out" title="Zoom out">${icon('zoom-out')}</button><span class="tool-divider"></span><button class="round-button" id="reset-view" aria-label="Reset view" title="Reset view">${icon('rotate-ccw')}</button><button class="round-button" id="fullscreen" aria-label="Enter fullscreen" title="Fullscreen">${icon('maximize-2')}</button></div>
          <div class="console-bottom"><div class="pose-control" role="group" aria-label="Robot pose"><button disabled class="pose-button${runPreview?'':' active'}" data-pose="stand" aria-pressed="${!runPreview}">Stand</button><button disabled class="pose-button" data-pose="crouch" aria-pressed="false">${initialModel==='g1'?'Walk':'Crouch'}</button><button disabled class="pose-button${runPreview?' active':''}" data-pose="run" aria-pressed="${runPreview}">Run</button><button disabled class="pose-button" data-pose="vop" aria-pressed="false">VOP-Nav</button></div><div class="drag-hint">${icon('rotate-3d')} Drag to orbit <span>·</span> Scroll to zoom</div><button id="auto-rotate" class="auto-button" aria-pressed="false">${icon('play')} <span>Auto-rotate</span></button></div>
          <div class="run-controls${runPreview?' preview-controls':''}" id="run-controls" role="group" aria-label="Running playback" hidden>
            <button class="run-pause" id="pause-run" aria-label="Pause running">Pause</button>
            <div class="run-timeline"><label for="run-progress">Recorded motion</label><input id="run-progress" type="range" min="0" max="10" step="0.02" value="0" aria-label="Running playback position"></div>
            <span class="run-time" id="run-time">0.0 / 10.0 s</span>
            <div class="run-options"><button id="motion-echo" aria-pressed="false" aria-label="Motion echo" title="Motion echo">${icon('layers')}<span>Echo</span></button><label class="run-speed"><span>Speed</span><select id="run-speed" aria-label="Running playback speed"><option value="0.5">0.5×</option><option value="1" selected>1×</option><option value="1.5">1.5×</option><option value="2">2×</option></select></label></div>
          </div>
          <details class="vop-perception" id="vop-perception" hidden>
            <summary>Velocity perception <span>Predicted / geometric reference</span></summary>
            <div class="vop-perception-body"><canvas id="vop-map" aria-label="Safe velocity regions in the robot body frame"></canvas><div><p>The orange region is VOP-Net’s prediction. The dashed outline is the recorded geometric reference.</p><p class="vop-map-caption">Body frame · forward ↑ · left ← · m/s<br>The dark dot marks Go2’s recorded velocity.</p><p id="vop-map-status" role="status">Open to load the velocity map.</p><button id="vop-map-retry" class="soft-button" hidden>Retry velocity map</button></div></div>
          </details>
        </div>
      </section>
      <section id="research" class="research" aria-label="Research"><div class="section-label"><span><span class="section-number">02</span> RESEARCH</span></div><article class="research-card" aria-labelledby="research-title"><div class="research-heading"><div><div class="research-kicker"><span class="research-category">LEGGED NAVIGATION</span><span class="research-year">2026</span></div><h2 id="research-title">VOP-Nav<span class="accent-dot">.</span></h2><p class="paper-title">Learning Agile Navigation in Crowded<br class="desktop-break"> Environments for Quadruped Robots</p></div><a class="paper-link" href="https://arxiv.org/abs/2607.15036" target="_blank" rel="noopener noreferrer">Read the paper ${icon('arrow-up-right')}</a></div><p class="research-summary">VOP-Nav combines velocity obstacle perception with reinforcement learning to help quadruped robots navigate moving crowds.</p><div class="figure-gallery"><button class="figure-main" id="figure-open" aria-label="Enlarge research image"><img id="figure-image" src="/assets/${figures[0].file}" alt="${figures[0].alt}" loading="lazy"><span class="enlarge-hint">${icon('maximize-2')} Explore figure</span></button><div class="figure-caption"><div><h3 id="figure-title">${figures[0].title}</h3></div><span id="figure-count">01 <span>/ 04</span></span></div><p id="figure-description">${figures[0].desc}</p><div class="figure-tabs" role="group" aria-label="Research figures">${figures.map((f,i)=>`<button class="figure-tab ${i===0?'active':''}" data-figure="${i}" aria-pressed="${i===0}"><span class="thumbnail"><img src="/assets/${f.file}" alt="" loading="lazy"></span><span><small>0${i+1}</small>${['In the real world','The pipeline','Safe velocities','Training worlds'][i]}</span></button>`).join('')}</div></div></article>
        ${lingbotCard}
      </section>
      <section id="blog" class="home-journal" aria-labelledby="journal-title"><div class="section-label"><span><span class="section-number">03</span> BLOG</span></div><div class="journal-heading"><h2 id="journal-title">Latest notes<span class="accent-dot">.</span></h2><a class="text-link" href="/blog/">All notes ↗</a></div><div data-post-list></div></section>
    </main><footer class="site-footer"><span>Mkdm-Ele</span><a href="https://github.com/Mkdm-Ele" target="_blank" rel="noopener noreferrer">${icon('github')} GitHub ${icon('arrow-up-right')}</a><a href="/admin/">Writer’s desk ↗</a><span class="footer-location">Shanghai, China</span></footer>
  </div><dialog id="figure-dialog" aria-label="Research figure viewer"><div class="dialog-top"><span id="dialog-caption"></span><button id="close-dialog" class="round-button" aria-label="Close image">${icon('x')}</button></div><img id="dialog-image" alt=""><div class="dialog-nav"><button id="previous-figure">← Previous</button><span id="dialog-count"></span><button id="next-figure">Next →</button></div></dialog>`;
const icons={ArrowUpRight,Github,RotateCcw,Maximize2,Minimize2,Rotate3d,ZoomIn,ZoomOut,X,Layers,Play};
export const refreshIcons=()=>createIcons({icons,attrs:{'stroke-width':1.65}});
refreshIcons();
let selected=0;
const dialog=document.querySelector('#figure-dialog');
function selectFigure(index){
  const changed = selected !== index;
  selected=(index+figures.length)%figures.length;const f=figures[selected];document.querySelector('#figure-image').src='/assets/'+f.file;document.querySelector('#figure-image').alt=f.alt;document.querySelector('#figure-title').textContent=f.title;document.querySelector('#figure-description').textContent=f.desc;document.querySelector('#figure-count').innerHTML=`0${selected+1} <span>/ 04</span>`;document.querySelectorAll('.figure-tab').forEach((b,i)=>{b.classList.toggle('active',i===selected);b.setAttribute('aria-pressed',String(i===selected));});document.querySelector('#dialog-image').src='/assets/'+f.file;document.querySelector('#dialog-image').alt=f.alt;document.querySelector('#dialog-caption').textContent=f.title;if (changed && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const target = dialog.open ? '#dialog-image' : '#figure-image';
    document.querySelector(target).animate([{opacity:.45, transform:'translateY(5px)'}, {opacity:1, transform:'none'}], {duration:320,easing:'ease-out'});
  }
  document.querySelector('#dialog-count').textContent=`${selected+1} / ${figures.length}`;}
document.querySelectorAll('[data-figure]').forEach(b=>b.addEventListener('click',()=>selectFigure(Number(b.dataset.figure))));
document.querySelector('#figure-open').addEventListener('click',()=>{selectFigure(selected);dialog.showModal();});
document.querySelector('#close-dialog').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
document.querySelector('#previous-figure').addEventListener('click',()=>selectFigure(selected-1));
document.querySelector('#next-figure').addEventListener('click',()=>selectFigure(selected+1));
dialog.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')selectFigure(selected-1);if(e.key==='ArrowRight')selectFigure(selected+1);});
export function startViewer(viewer){viewer.then(m=>m.initRobot()).catch(error=>{console.error(error);document.querySelector('#loading-label').textContent='The 3D viewer could not start. Please reload in a WebGL-enabled browser.';document.querySelector('#model-status').textContent='VIEWER UNAVAILABLE';document.querySelector('#loading-label').hidden=false;});}

mountPortfolio();
mountHomeMotion();
mountLingbot();
mountHomeBlog();
