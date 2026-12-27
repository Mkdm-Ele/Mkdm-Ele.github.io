import './home-motion.css';

export function mountHomeMotion() {
  const home = document.querySelector('.home');
  const nav = home.querySelector('nav');
  const links = [...nav.querySelectorAll('a[href^="#"]')];
  const stops = ['.intro h1','#playground .section-label','#research .section-label',
    '#lingbot .story-title','#blog .section-label','.site-footer > span']
    .map(selector => home.querySelector(selector));

  home.insertAdjacentHTML('beforeend', `
    <svg class="page-route" aria-hidden="true" fill="none">
      <path class="route-shadow"/><path class="route-track"/><path class="route-done"/>
      ${stops.map(()=>'<g class="waypoint"><circle r="5"/><circle class="ripple" r="6"/></g>').join('')}
      <g class="traveler"><circle r="10" opacity=".17"/><circle r="5"/></g>
    </svg>`);
  const svg = home.querySelector('.page-route');
  const nodes = [...svg.querySelectorAll('.waypoint')];
  const line = svg.querySelector('.route-done');
  const dot = svg.querySelector('.traveler');
  const indicator = document.createElement('span');
  indicator.className = 'nav-indicator';
  nav.append(indicator);

  let ys, length, maxScroll, active, frame;
  function highlight(index) {
    if (active === index) return;
    active = index;
    links.forEach((link,i)=>{
      if (index === i) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    });
    const link = links[index];
    indicator.style.opacity = link ? '1' : '0';
    if (link) {
      indicator.style.width = link.offsetWidth + 'px';
      indicator.style.transform = 'translateX(' + link.offsetLeft + 'px)';
    }
  }

  function draw() {
    frame = 0;
    const scroll = Math.max(0,window.scrollY);
    const remaining = Math.max(0,maxScroll-scroll);
    // Keep the dot in reading range, easing it to the first and last nodes at the edges.
    const focus = scroll + innerHeight * .39;
    const start = ys[0], end = ys.at(-1);
    const y = Math.min(end, Math.max(start, focus +
      Math.min(0,start-innerHeight*.39)*Math.max(0,1-scroll/300) +
      Math.max(0,end-maxScroll-innerHeight*.39)*Math.max(0,1-remaining/450)));
    // Anchor scrolling can stop a few pixels short after fonts and lazy content settle.
    const distance = remaining<=12 ? length : length * (y-start)/(end-start);
    const point = line.getPointAtLength(distance);
    line.style.strokeDashoffset = length-distance;
    dot.setAttribute('transform',`translate(${point.x} ${point.y})`);
    nodes.forEach((node,i)=>{
      const passed = point.y>=ys[i]-1;
      if (node.classList.contains('passed') !== passed) {
        node.classList.toggle('passed',passed);
        node.classList.toggle('returning',!passed);
      }
    });
    highlight(point.y>=ys[4]-1 ? 2 : point.y>=ys[2]-1 ? 1 : point.y>=ys[1]-1 ? 0 : -1);
  }

  function layout() {
    const gutter = Math.min(86,home.offsetLeft);
    const compact = gutter < 30;
    // Use layout coordinates so the entrance animations cannot move the track.
    ys = stops.map(el=>{
      let y = el.offsetHeight/2;
      for(let parent=el;parent && parent!==home;parent=parent.offsetParent) y+=parent.offsetTop;
      return y;
    });
    const x = compact ? gutter/2 : gutter*.65;
    const bend = compact ? 0 : Math.min(32,gutter*.39);
    let d = `M${x} ${ys[0]}`;
    ys.forEach((y,i)=>{
      nodes[i].setAttribute('transform',`translate(${x} ${y})`);
      if (!i) return;
      const turn = Math.min(100,(y-ys[i-1])*.4);
      const mid = x-bend;
      d += ` c0 ${turn*.55} ${-bend} ${turn*.45} ${-bend} ${turn}
        V${y-turn} C${mid} ${y-turn*.45} ${x} ${y-turn*.55} ${x} ${y}`;
    });
    svg.style.width = gutter+'px';
    svg.querySelectorAll('path').forEach(path=>path.setAttribute('d',d));
    length = line.getTotalLength();
    line.style.strokeDasharray = length;
    maxScroll = Math.max(0,home.offsetHeight-innerHeight);
    active = undefined;
    draw();
  }

  const resize = new ResizeObserver(layout);
  [home,nav,...home.querySelectorAll('main > section,.research-card')].forEach(el=>resize.observe(el));
  window.addEventListener('resize',layout);
  window.addEventListener('scroll',()=>{
    if (!frame) frame = requestAnimationFrame(draw);
  },{passive:true});
  layout();

  // Wait for a visible slice before animating, but only reset after a full exit.
  const threshold = .06;
  const reveal = new IntersectionObserver(entries=>{
    for (const entry of entries) {
      const el = entry.target;
      if (!entry.isIntersecting) {
        el.classList.remove('arrived','from-above');
      } else if (entry.intersectionRatio >= threshold && !el.classList.contains('arrived')) {
        el.classList.toggle('from-above',entry.boundingClientRect.top < entry.rootBounds.top);
        el.classList.add('arrived');
      }
    }
  },{rootMargin:'-72px 0px 0px',threshold:[0,threshold]});
  home.querySelectorAll('.intro,.robot-console,.research-card,.figure-main,.home-journal')
    .forEach(el=>reveal.observe(el));
}
