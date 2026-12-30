import './portfolio.css';

export function mountPortfolio(){
  const doc=document;
  doc.querySelector('#app').classList.add('portfolio');
  const cards = [...doc.querySelectorAll('.research-card')];
  const photos = ['vop-pipeline.png','robbyant-challenge.png'];
  const projects = [
    {
      title:'VOP-Nav',
      website:'https://sawyer-wu.github.io/Vop-Nav/',
      subtitle:'Learning Agile Navigation in Crowded Environments for Quadruped Robots',
      body:'VOP-Nav maps depth images and LiDAR scans directly to joint commands. Using velocity obstacle theory, we trained VOP-Net to estimate safe velocities from five consecutive scans without tracking individual pedestrians. These estimates shape the training reward and guide the policy at inference. We deployed the policy on a Unitree Go2 without further training.',
      tags:['Crowded Navigation','Velocity obstacles','Deep Reinforcement Learning','End-to-end navigation','Quadruped robots']
    },
    {
      title:'LingBot-VLA',
      subtitle:'Post-training one policy for three manipulation tasks',
      body:'During the 48-hour final, we fine-tuned a 6B policy to sort produce, organize cosmetics and sweep. We adjusted sampling weights as new demonstrations arrived. At inference time, the policy planned the next action chunk while the robot executed the current one.',
      tags:['VLA Post-training','Multi-task Learning']
    }
  ];
  const sideNav=doc.createElement('nav');
  sideNav.className='side-nav';
  sideNav.setAttribute('aria-label','Sections');
  doc.querySelectorAll('.site-header nav a[href^="#"]').forEach(link=>sideNav.append(link.cloneNode(true)));
  doc.querySelector('.intro-copy').after(sideNav);
  sideNav.insertAdjacentHTML('beforebegin', `
    <section class="education" aria-label="Academic background">
      <ol>
        <li>
          <span>From <time datetime="2027">2027</time></span>
          <div><strong>Shanghai Jiao Tong University</strong>
            <p>Graduate · Intelligent Sensing Engineering</p>
            <p class="lab">Member of SJTU-VISYS Lab</p></div>
        </li>
        <li>
          <span><time datetime="2023">2023</time>–<time datetime="2027">2027</time></span>
          <div><strong>Shanghai Jiao Tong University</strong>
            <p>Undergraduate · Intelligent Sensing Engineering</p></div>
        </li>
      </ol>
    </section>`);
  const localInfo=doc.createElement('div');
  localInfo.className='local-info';
  localInfo.innerHTML='<span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></svg>Shanghai <time></time></span>';
  localInfo.append(doc.querySelector('.site-footer a').cloneNode(true));
  doc.querySelector('.identity-card').after(localInfo);
  const localTime=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit'});
  function refreshTime(){
    localInfo.querySelector('time').textContent=localTime.format(new Date());
    setTimeout(refreshTime,60000-Date.now()%60000);
  }
  refreshTime();
  const sections=[...sideNav.children].map(link=>doc.querySelector(link.hash));
  function updateSection(){
    if(!sideNav.offsetWidth)return;
    const bottom=scrollY>0 && scrollY+innerHeight>=doc.documentElement.scrollHeight-2;
    const active=bottom ? sections.length-1 : Math.max(0,sections.findLastIndex(section=>section.getBoundingClientRect().top<=Math.min(300,innerHeight*.4)));
    [...sideNav.children].forEach((link,index)=>{
      if(index===active) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    });
  }
  window.addEventListener('scroll',updateSection,{passive:true});
  new ResizeObserver(updateSection).observe(sideNav);
  cards.forEach((card,i)=>{
    const cover=doc.createElement('button');
    cover.className='project-cover';
    cover.innerHTML='<img alt="" loading="lazy" decoding="async" fetchpriority="low" src="/assets/'+photos[i]+'">';
    const button=doc.createElement('button');
    button.className='expand-project';
    const label=i?'Explore training':'Explore figures';
    button.textContent=label;
    const group=doc.createElement('div');
    group.className='project-links';
    const project=projects[i];
    const summary=doc.createElement('div');
    summary.className='project-story';
    const source=card.querySelector('.paper-link').cloneNode(true);
    source.className='story-title';
    source.firstChild.nodeValue=project.title+' ';
    summary.append(source);
    summary.insertAdjacentHTML('beforeend',`<h3>${project.subtitle}</h3>
      <p>${project.body}</p><ul>${project.tags.map(tag=>'<li>'+tag+'</li>').join('')}</ul>`);
    card.querySelector('.research-heading').append(summary);
    group.append(button,card.querySelector('.paper-link'));
    if(project.website){
      const website=group.querySelector('.paper-link').cloneNode(true);
      website.href=project.website;
      website.firstChild.nodeValue='Project page ';
      group.append(website);
    }
    card.querySelector('.research-heading').append(group);
    const detail=doc.createElement('div');
    detail.className='project-details';
    detail.id='details-'+i;
    if(card.id==='lingbot'){
      // Original banner from https://hackertrip.space/hackathon/d6d5f7fc-5bfb-4582-8736-72828960e626
      const banner=doc.createElement('a');
      banner.className='challenge-banner';
      banner.href='https://tianchi.aliyun.com/competition/entrance/532514/introduction';
      banner.target='_blank';
      banner.rel='noopener noreferrer';
      banner.innerHTML='<img src="/assets/'+photos[i]+'" loading="lazy" width="2880" height="660" alt="Robbyant Embodied AI Challenge · 蚂蚁灵波具身大模型挑战赛">';
      const figure=doc.createElement('a');
      figure.className='pipeline-figure';
      figure.href='/assets/lingbot-vla-pipeline.svg';
      figure.target='_blank';
      figure.rel='noopener';
      figure.innerHTML='<img src="'+figure.href+'" width="1200" height="720" alt="LingBot-VLA task mixture, post-training, deployment and real-time chunking"><span>Open full-size figure ↗</span>';
      detail.append(banner,figure);
    }
    card.querySelectorAll('.research-summary,.figure-gallery,.method,.challenge-result').forEach(el=>detail.append(el));
    card.append(cover,detail);
    function expand(open){
      cover.setAttribute('aria-label',open?'Collapse '+label:label);
      button.textContent=open?'Close details':label;
      for(const el of [cover,button]){
        el.setAttribute('aria-controls',detail.id);
        el.setAttribute('aria-expanded',String(open));
      }
      detail.hidden=!open;
      card.classList.toggle('expanded',open);
    }
    cover.onclick=button.onclick=()=>{
      const opening=detail.hidden;
      expand(opening);
      if(opening) detail.scrollIntoView({block:'start'});
      else card.scrollIntoView({block:'start'});
    };
    expand(false);
  });
}
