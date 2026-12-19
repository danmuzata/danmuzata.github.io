/* ESB Lab HPC Compute Guide. No network calls, packages, or tracking. */
'use strict';
const $ = id => document.getElementById(id);

async function copyText(text, button) {
  const original = button.textContent;
  let copied = false;
  try {
    await navigator.clipboard.writeText(text);
    copied = true;
  } catch (_) {
    const field = document.createElement('textarea');
    field.value = text;
    field.style.cssText = 'position:fixed;top:0;left:-9999px';
    document.body.append(field);
    field.select();
    try { copied = document.execCommand('copy'); } catch (_) { /* Show manual hint. */ }
    field.remove();
    button.focus({preventScroll:true});
  }
  button.textContent = copied ? 'Copied ✓' : 'Select text to copy';
  $('copy-status').textContent = copied ? 'Copied to clipboard.' : 'Copy unavailable. Select the text and copy it manually.';
  setTimeout(() => { button.textContent = original; }, 1800);
}
document.querySelectorAll('.codebox').forEach(box => {
  const button = document.createElement('button');
  button.type = 'button'; button.className = 'copy'; button.textContent = 'Copy';
  button.setAttribute('aria-label', 'Copy command or script');
  button.addEventListener('click', () => copyText(box.querySelector('pre').textContent, button));
  box.append(button);
});

// Mobile navigation: Escape, outside click, and viewport changes restore state.
const menu = document.querySelector('.menu-button');
const sidebar = $('sidebar');
const mobileViewport = window.matchMedia('(max-width: 850px)');
function closeMenu() {
  document.body.classList.remove('menu-open');
  menu.setAttribute('aria-expanded', 'false');
  menu.setAttribute('aria-label', 'Open navigation');
  sidebar.inert = mobileViewport.matches;
}
menu.addEventListener('click', () => {
  const open = document.body.classList.toggle('menu-open');
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  sidebar.inert = mobileViewport.matches && !open;
});
document.addEventListener('click', e => {
  if (!sidebar.contains(e.target) && !menu.contains(e.target)) closeMenu();
});
mobileViewport.addEventListener('change', closeMenu);
closeMenu();

// Dialog uses native focus trapping and Escape handling.
const searchDialog = document.querySelector('.search-dialog');
const searchInput = $('site-search');
function renderSearch() {
  const words = searchInput.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const results = (window.ESB_SEARCH || []).filter(p => words.every(w => (p.title+' '+p.desc+' '+p.text).toLowerCase().includes(w)));
  const target = $('search-results');
  target.replaceChildren();
  if (!results.length) {
    const msg = document.createElement('p'); msg.className = 'no-results';
    msg.textContent = 'No matching pages. Try a broader term such as “GPU” or “SSH”.'; target.append(msg);
  }
  results.forEach(p => {
    const a = document.createElement('a'); a.className='search-result'; a.href=p.url;
    const title=document.createElement('strong'); title.textContent=p.title;
    const desc=document.createElement('small'); desc.textContent=p.desc;
    a.append(title,desc); target.append(a);
  });
}
function openSearch() {
  closeMenu(); renderSearch();
  if (!searchDialog.open) searchDialog.showModal();
  searchInput.focus();
}
document.querySelector('.search-trigger').addEventListener('click', openSearch);
document.querySelector('.close-search').addEventListener('click', () => searchDialog.close());
searchDialog.addEventListener('click', e => {
  if (e.target === searchDialog) {
    const b=searchDialog.getBoundingClientRect();
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) searchDialog.close();
  }
});
searchInput.addEventListener('input', renderSearch);
document.addEventListener('keydown', e => {
  const editing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
  if (e.key === '/' && !editing && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); openSearch(); }
  if (e.key === 'Escape') closeMenu();
});

// OS views are ordinary buttons so keyboard activation works without a custom tab model.
document.querySelectorAll('[data-os]').forEach(button => button.addEventListener('click', () => {
  document.querySelectorAll('[data-os]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
  document.querySelectorAll('[data-os-panel]').forEach(p => { p.hidden = p.dataset.osPanel !== button.dataset.os; });
}));

// The checklist is the only persisted user data.
const checks = [...document.querySelectorAll('[data-check]')];
const storageKey = 'esb-hpc:first-job:v1';
function updateProgress() {
  if (!checks.length) return;
  const count = checks.filter(c => c.checked).length;
  $('progress-label').textContent = `${count} of ${checks.length} complete`;
  $('progress-fill').style.width = `${count / checks.length * 100}%`;
}
if (checks.length) {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (Array.isArray(saved)) checks.forEach((c,i) => { c.checked = saved[i] === true; });
  } catch (_) { /* Storage may be blocked by browser policy. */ }
  checks.forEach(c => c.addEventListener('change', () => {
    updateProgress();
    try { localStorage.setItem(storageKey,JSON.stringify(checks.map(c => c.checked))); } catch (_) {}
  }));
  $('reset-checklist').addEventListener('click', () => {
    checks.forEach(c => { c.checked=false; }); updateProgress();
    try { localStorage.removeItem(storageKey); } catch (_) {}
  });
  updateProgress();
}

// Cheat sheet: combine text and category filters; never insert user input as HTML.
if ($('command-search')) {
  let category = 'All';
  function filterCommands() {
    const words = $('command-search').value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    let count=0;
    document.querySelectorAll('.command-card').forEach(card => {
      const show = (category === 'All' || card.dataset.category === category) && words.every(w => card.textContent.toLowerCase().includes(w));
      card.hidden = !show; if (show) count++;
    });
    $('command-count').textContent = `${count} command${count===1?'':'s'}`;
    $('command-empty').hidden = count > 0;
  }
  $('command-search').addEventListener('input', filterCommands);
  document.querySelectorAll('[data-filter]').forEach(button => button.addEventListener('click', () => {
    category=button.dataset.filter;
    document.querySelectorAll('[data-filter]').forEach(b => b.setAttribute('aria-pressed',String(b===button)));
    filterCommands();
  }));
  filterCommands();
}

// Builder: literal paths are shell-quoted. Setup and application commands are intentional Bash input.
function shellQuote(value) { return "'" + value.replaceAll("'", "'\\''") + "'"; }
const PRESETS = {
  hello: {name:'yourname_hello', partition:'compute', tasks:1, cpus:4, memory:1, walltime:'00:05:00', gpus:0, command:`bash -c 'echo "Hello from $(hostname)"; date'`},
  python: {name:'yourname_analysis', partition:'compute', tasks:1, cpus:4, memory:8, walltime:'01:00:00', gpus:0, command:'python -u analysis.py'},
  gpu: {name:'yourname_training', partition:'', tasks:1, cpus:4, memory:16, walltime:'01:00:00', gpus:1, command:'python -u train.py'},
  gromacs: {name:'yourname_md', partition:'compute', tasks:1, cpus:8, memory:8, walltime:'01:00:00', gpus:0, command:'gmx mdrun -deffnm md -ntmpi 1 -ntomp "$SLURM_CPUS_PER_TASK"'},
  mpi: {name:'yourname_mpi', partition:'compute', tasks:4, cpus:1, memory:8, walltime:'01:00:00', gpus:0, command:'./your_mpi_executable'}
};
let generatedScript = '';
function buildScript() {
  const value=id => $(id).value.trim();
  const name=value('job-name'), partition=value('partition'), workdir=value('workdir'), command=value('command');
  const tasks=Number(value('tasks')), cpus=Number(value('cpus')), memory=Number(value('memory')), gpus=Number(value('gpus'));
  const time=value('walltime');
  const errors=[];
  for (const id of ['tasks','cpus','memory','gpus']) {
    if (value(id)==='') errors.push('Fill in all numeric resource fields, including GPU count (0 for CPU work).');
  }
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(name)) errors.push('Use 1–64 letters, digits, underscores, or hyphens for the job name.');
  if (!/^[A-Za-z0-9_-]+$/.test(partition)) errors.push('Enter a verified partition name using letters, digits, underscores, or hyphens.');
  for (const [n,label,max,min] of [[tasks,'Tasks',192,1],[cpus,'CPU cores per task',192,1],[memory,'Host RAM',4096,1],[gpus,'GPUs',8,0]]) {
    if (!Number.isInteger(n) || n<min || n>max) errors.push(`${label} must be a whole number from ${min} to ${max}. These are builder bounds, not partition limits.`);
  }
  if (tasks * cpus > 192) errors.push('This single-node builder supports at most 192 total requested CPU cores. Check your actual node size.');
  if (!/^\d{1,3}:[0-5]\d:[0-5]\d$/.test(time) || !/[1-9]/.test(time)) errors.push('Enter a nonzero walltime as HH:MM:SS, for example 01:00:00.');
  if (!(workdir==='.' || workdir.startsWith('/')) || /[\r\n\x00]/.test(workdir)) errors.push('Use . or a literal absolute working directory, without newlines.');
  if (!command || /[\r\n\x00]/.test(command) || /^(srun|sbatch)\b/.test(command)) errors.push('Enter one application command without a leading srun or sbatch.');
  // Notifications are optional, but a mail-type with no address silently sends nowhere.
  const mailType=value('mail-type'), mailUser=value('mail-user');
  if (mailType && !/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(mailUser)) errors.push('Enter your email address, or set notifications to Never.');
  if (!mailType && mailUser) errors.push('Choose when to be emailed, or clear the address.');
  if (value('preset') === 'gromacs' && (tasks!==1 || gpus!==0)) errors.push('The GROMACS preset is for one CPU task with thread-MPI. Use one task and zero GPUs, or adapt a verified application-specific script.');
  if (value('preset') === 'gpu' && gpus<1) errors.push('The GPU training preset requires at least one GPU.');
  if (value('preset') === 'hello' && tasks!==1) errors.push('Keep the hello test to one task.');
  $('builder-errors').textContent = errors.join('\n');
  $('download-script').disabled = errors.length>0;
  $('copy-script').disabled = errors.length>0;
  if (errors.length) {
    generatedScript='';
    $('script-output').textContent = '# Complete the fields to generate a script.\n# '+errors.join('\n# ');
    $('builder-status').textContent='Resolve the fields above before copying or downloading.';
    return;
  }
  const setup=$('setup').value.replace(/\r\n?/g,'\n').trim();
  const lines=[
    '#!/bin/bash', '# Generated by the ESB Lab HPC Compute Guide.', '# Verify partition access, resource limits, setup, and inputs before submission.',
    `#SBATCH --job-name=${name}`, `#SBATCH --partition=${partition}`, '#SBATCH --nodes=1',
    `#SBATCH --ntasks=${tasks}`, `#SBATCH --cpus-per-task=${cpus}`, `#SBATCH --mem=${memory}G`, `#SBATCH --time=${time}`,
    ...(gpus>0 ? [`#SBATCH --gres=gpu:${gpus}`] : []),
    '#SBATCH --output=%x_%j.out', '#SBATCH --error=%x_%j.err',
    ...(mailType ? [`#SBATCH --mail-user=${mailUser}`, `#SBATCH --mail-type=${mailType}`] : []),
    '',
    'set -euo pipefail', 'export OMP_NUM_THREADS="$SLURM_CPUS_PER_TASK"',
    `cd -- ${workdir==='.' ? '"${SLURM_SUBMIT_DIR:?Submit this script with sbatch}"' : shellQuote(workdir)}`, '',
    ...(setup ? ['# Environment setup supplied by you:',setup,''] : ['# Add your confirmed module or environment setup here if needed.','']),
    ...(gpus>0 ? ['nvidia-smi',''] : []),
    '# Launch inside the Slurm allocation.', `srun ${command}`, ''
  ];
  generatedScript=lines.join('\n');
  $('script-output').textContent=generatedScript;
  $('builder-status').textContent=`Structure checked · ${tasks*cpus} requested CPU cores · ${memory} GiB host RAM · ${gpus} GPU${gpus===1?'':'s'}. Partition limits and application setup still need verification.`;
}
if ($('job-form')) {
  $('job-form').addEventListener('submit', e => e.preventDefault());
  $('job-form').addEventListener('input', buildScript);
  $('preset').addEventListener('change', () => {
    const preset=PRESETS[$('preset').value];
    for (const [key,value] of Object.entries(preset)) $(key==='name'?'job-name':key).value=value;
    buildScript();
  });
  $('job-form').addEventListener('change', buildScript);
  $('copy-script').addEventListener('click', () => { if (generatedScript) copyText(generatedScript,$('copy-script')); });
  $('download-script').addEventListener('click', () => {
    if (!generatedScript) return;
    const url=URL.createObjectURL(new Blob([generatedScript],{type:'text/x-shellscript;charset=utf-8'}));
    const a=document.createElement('a'); a.href=url; a.download='job.sh'; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  buildScript();
}
