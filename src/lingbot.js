import './lingbot.css';

const repo = 'https://github.com/YixiaJack/lingbot-competiton-fbfyfbf';
const link = (label, path = '') => `<a class="${path ? 'method-link' : 'paper-link'}" href="${repo}${path}" target="_blank" rel="noopener noreferrer">${label} <i data-lucide="arrow-up-right"></i></a>`;

// The ring shows target sampling weights, not counts of demonstrations.
const tasks = [['Produce',28],['Cosmetics',24],['Sweeping',48]];
function sampling() {
  let offset = 0;
  return tasks.map(([name, weight], i) => {
    const start = offset;
    offset += weight;
    return `<g class="task task-${i}">
      <circle class="segment" cx="137" cy="144" r="96" pathLength="100" transform="rotate(-90 137 144)"
        stroke-dasharray="${weight - .65} 100" stroke-dashoffset="${-start}" />
      <rect x="282" y="${82+i*52}" width="12" height="12" rx="4" fill="currentColor"/>
      <text x="306" y="${94+i*52}">${name}</text>
      <text class="value" x="462" text-anchor="end" y="${94+i*52}">${weight}%</text>
    </g>`;
  }).join('') + `<text x="137" y="142" text-anchor="middle" class="hub">3 tasks</text>
    <text x="137" y="166" text-anchor="middle">Frame mix</text>`;
}

function rates() {
  return [['Action','1.0×'],['Language','0.2×'],['Vision','0.1×']].map(([name, rate],i)=>`
    <g transform="translate(146 ${208-i*68})">
      <g class="plate task-${2-i}" style="--lift:${i*32}px">
        <path fill="currentColor" d="M-112 0 0 44 112 0v12L0 56 -112 12Z"/>
        <path fill="currentColor" d="M-112 0 0 -44 112 0 0 44Z"/>
        <path fill="url(#chip-grid)" stroke="#ffffffbb" d="M-112 0 0 -44 112 0 0 44Z"/>
        <path fill="#23324340" d="M0 44 112 0v12L0 56Z"/>
        <path d="M112 6h36" stroke="currentColor" stroke-dasharray="3 3"/>
        <text x="157" y="11">${name}</text><text class="value" x="318" y="11" text-anchor="end">${rate}</text>
      </g>
    </g>`).join('');
}

function chunks() {
  const cells = (count, x, y, prefix) => Array.from({length:count},(_,i)=>`
    <rect class="action ${i<prefix?'known':''}" x="${x+i*26}" y="${y}" rx="5" width="21" height="44"
      style="--delay:${(i+(y>100?12:0))*.12}s"/>`).join('');
  return `<text x="32" y="58">Current actions</text>${cells(10,32,72,10)}
    <path d="M188 124v40m99-40v40" stroke="#728699" stroke-dasharray="4 4"/>
    <text x="32" y="200">Next chunk</text>${cells(11,188,172,4)}
    <text x="235" y="246" text-anchor="middle">Prefix</text>
    <text x="380" y="246" text-anchor="middle">Prediction</text>`;
}

const steps = [
  {
    tab:'Data mix', title:'Balancing three tasks', graphic:sampling(),
    alt:'Target frame mix: 28% produce, 24% cosmetics, 48% sweeping.',
    text:'We started with 647 demonstrations and added new batches from the robot throughout the final. We gave sweeping nearly half the training frames because it required both arms to grasp, sweep, empty the dustpan and return the tools.',
    doc:'training', label:'Training recipe'
  },
  {
    tab:'Fine-tuning', title:'Different rates for each module', graphic:rates(),
    alt:'Learning rate multipliers: vision 0.1, language 0.2, action expert 1.',
    text:'We kept the action expert at the base learning rate of 5 × 10⁻⁵. We used smaller updates for vision and language to preserve what the 6B model had learned before the competition.',
    doc:'training', label:'Training configuration'
  },
  {
    tab:'Action chunks', title:'Predicting the next movement', graphic:chunks(),
    alt:'Illustration of an action prefix shared between the running sequence and a newly predicted chunk.',
    text:'From step 3,000, for 70% of samples, we supplied the first 1–24 actions and trained the model to predict only what followed. On the robot, this let us plan the next chunk while the arms were still moving.',
    doc:'inference', label:'Real-time chunking'
  }
];

export const lingbotCard = `
<article id="lingbot" class="research-card" aria-labelledby="lingbot-title">
  <div class="research-heading">
    <div>
      <div class="research-kicker"><span class="research-category">DUAL-ARM MANIPULATION</span><span class="research-year">Team fbfyfbf</span></div>
      <h2 id="lingbot-title">LingBot-VLA<span class="accent-dot">.</span></h2>
      <p class="paper-title">Post-training a single policy for three manipulation tasks</p>
    </div>
    ${link('View on GitHub')}
  </div>
  <p class="research-summary">During the 48-hour Ant LingBot Challenge final, we fine-tuned LingBot-VLA 2.0 using demonstrations collected on site. We deployed the same model on a Cobot Magic robot for produce sorting, cosmetics storage and two-handed sweeping.</p>
  <section class="method" aria-label="Post-training walkthrough">
    <div class="method-controls">
      ${steps.map(({tab},i)=>`<button type="button" aria-pressed="${i===0}">${tab}</button>`).join('')}
    </div>
    ${steps.map((step,i)=>`<div class="method-step" ${i?'hidden':''}>
      <svg viewBox="0 0 500 288" role="img" aria-label="${step.alt}">
        ${i===1?`<defs><pattern id="chip-grid" width="32" height="12.57" patternUnits="userSpaceOnUse">
        <rect width="32" height="12.57" fill="white" opacity=".17"/>
        <path d="M0 0L32 12.57M0 12.57L32 0" stroke="white" stroke-opacity=".48"/></pattern></defs>`:''}
        ${step.graphic}
      </svg>
      <div><h3>${step.title}</h3><p>${step.text}</p>${link(step.label,'/blob/main/docs/final/'+step.doc+'.md')}</div>
    </div>`).join('')}
  </section>
  <div class="challenge-result"><span>Simulation re-test <strong>6th / 15</strong></span><span>Real-robot final <strong>9th / 15</strong></span><span>Best score <strong>53.05</strong></span>${link('Competition results','/blob/main/docs/final/results.md')}</div>
</article>`;

export function mountLingbot() {
  const root = document.querySelector('#lingbot .method');
  const panels = [...root.querySelectorAll('.method-step')];
  const buttons = [...root.querySelectorAll('[aria-pressed]')];
  buttons.forEach((button,index)=>button.addEventListener('click',()=>{
    const selected = panels[index];
    // Flush the hidden state so even a completed CSS animation restarts on reselect.
    if (!selected.hidden) {
      selected.hidden = true;
      void selected.offsetWidth;
    }
    panels.forEach((panel,i)=>{
      panel.hidden = i !== index;
      buttons[i].setAttribute('aria-pressed',String(i === index));
    });
    root.classList.add('in-view');
  }));

  const observer = new IntersectionObserver(([entry])=>{
    if (!entry.isIntersecting) return;
    root.classList.add('in-view');
    observer.disconnect();
  });
  observer.observe(root);
}
