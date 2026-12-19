/* Run the real browser script against a minimal DOM fixture. No dependencies.
   This checks behavior and generated Bash, not visual rendering. */
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const source=fs.readFileSync(path.join(__dirname,'../../hpc/assets/app.js'),'utf8');
let assertions=0;
const generated=[];
function check(condition,message){assert.ok(condition,message);assertions++;}

class Element {
  set value(value){this._value=String(value);}
  get value(){return this._value;}
  constructor(value=''){this.value=value;this.textContent='';this.hidden=false;this.disabled=false;this.checked=false;this.dataset={};this.style={};this.listeners={};this.attrs={};this.children=[];this.tagName='DIV';}
  addEventListener(name,fn){(this.listeners[name]??=[]).push(fn);}
  fire(name){for(const fn of this.listeners[name]||[])fn({target:this,preventDefault(){}});}
  setAttribute(k,v){this.attrs[k]=v;}
  append(...items){this.children.push(...items);}
  replaceChildren(...items){this.children=items;}
  contains(item){return item===this;}
  focus(){}
  select(){}
  remove(){}
  showModal(){this.open=true;}
  close(){this.open=false;}
  getBoundingClientRect(){return {left:0,right:100,top:0,bottom:100};}
}

function fixture({builder=false,checklist=false,commands=false}={}){
  const ids={};
  const get=id=>ids[id]??=new Element();
  ['sidebar','site-search','search-results','copy-status'].forEach(get);
  const selectors={'.menu-button':new Element(),'.search-dialog':new Element(),'.search-trigger':new Element(),'.close-search':new Element()};
  const groups={};
  const storage=new Map();
  if(builder){
    const fields={'job-form':'',preset:'hello','job-name':'yourname_hello',partition:'compute',tasks:'1',cpus:'4',memory:'1',walltime:'00:05:00',gpus:'0','mail-type':'','mail-user':'',workdir:'.',setup:'',command:`bash -c 'echo "Hello from $(hostname)"; date'`,'script-output':'','builder-errors':'','builder-status':'','download-script':'','copy-script':'','partition-hint':''};
    for(const [id,value]of Object.entries(fields))get(id).value=value;
  }
  if(checklist){
    groups['[data-check]']=Array.from({length:5},(_,i)=>{const e=new Element();e.dataset.check=String(i);return e;});
    ['progress-label','progress-fill','reset-checklist'].forEach(get);
  }
  if(commands){
    ['command-search','command-count','command-empty'].forEach(get);
    groups['.command-card']=['Files','Jobs','Resources'].map((category,i)=>{const e=new Element();e.dataset.category=category;e.textContent=['Upload inputs scp Laptop','Cancel a job scancel HPC','Inspect partitions sinfo HPC'][i];return e;});
    groups['[data-filter]']=['All','Files','Jobs','Resources'].map(category=>{const e=new Element();e.dataset.filter=category;return e;});
  }
  const body=new Element();body.classList={remove(){},toggle(){return true;}};
  const document={body,activeElement:new Element(),getElementById:id=>ids[id]||null,querySelector:q=>selectors[q],querySelectorAll:q=>groups[q]||[],addEventListener(){},createElement:()=>new Element()};
  const context={document,navigator:{clipboard:{writeText:async()=>{}}},window:{matchMedia:()=>({matches:false,addEventListener(){}}),ESB_SEARCH:[{url:'access.html',title:'Get connected',desc:'SSH keys',text:'putty windows publickey'},{url:'jobs.html',title:'Build a script',desc:'Slurm',text:'sbatch gromacs training'}]},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},setTimeout:()=>{},Blob,URL,console};
  vm.createContext(context);vm.runInContext(source,context);
  return {ids,groups,selectors,storage,context,get};
}

const f=fixture({builder:true});
const set=(id,value)=>{f.get(id).value=String(value);f.ids['job-form'].fire('input');};
function script(){return f.ids['script-output'].textContent;}
function bashCheck(text){generated.push(text);check(text.startsWith('#!/bin/bash'),'Bash fixture starts with the interpreter');}
check(script().startsWith('#!/bin/bash'),'Default script exists');
check(!script().includes('--gres'),'CPU jobs omit GPUs');bashCheck(script());
for(const preset of ['hello','python','gpu','gromacs','gromacs_md','mpi']){
  f.ids.preset.value=preset;f.ids.preset.fire('change');
  if(preset==='gpu'){
    check(f.ids['download-script'].disabled,'GPU requires a verified partition');
    set('partition','verified_gpu_partition');
    check(script().includes('--gres=gpu:1'),'GPU request generated');
    check(script().includes('nvidia-smi'),'GPU diagnostic generated');
  }
  check(!f.ids['download-script'].disabled,`${preset} generates a script`);bashCheck(script());
  check(script().includes('srun '),`${preset} launches through srun`);
  if(preset==='mpi') check(script().includes('--ntasks=4'),'MPI allocates four tasks');
  if(preset==='gromacs_md'){
    check(script().includes('--partition=gpu_v100_2'),'MD preset defaults to the protocol partition');
    check(script().includes('--gres=gpu:1'),'MD preset reserves one GPU card');
    check(script().includes('--cpus-per-task=8'),'MD preset defaults to eight cores');
    check(script().includes('--mem=4G'),'MD preset defaults to 4 GiB host RAM');
    check(script().includes('--time=72:00:00'),'MD preset defaults to a three-day walltime');
    check(script().includes('module load cuda-12.1.0-gcc-11.2.0-s5o57xp'),'MD preset preloads the CUDA module');
    check(script().includes('GMXRC'),'MD preset sources GMXRC');
    check(script().includes('-nb gpu -pme gpu'),'MD preset offloads nonbonded and PME to the GPU');
    check(!/schowdhury/.test(script()),'MD preset carries no account name');
    check(f.ids['partition-hint'].textContent.includes('V100'),'Partition hint describes the chosen partition');
  }
}

// Partition limits and the maxh/walltime relationship, which the lab protocols get
// wrong in both directions. All values below come from sinfo on 19 December 2026.
f.ids.preset.value='gromacs_md';f.ids.preset.fire('change');
set('walltime','96:00:00');
check(f.ids['download-script'].disabled,'Walltime beyond the gpu_v100_2 three-day limit is rejected');
check(/3 days/.test(f.ids['builder-errors'].textContent),'Rejection names the partition limit');
set('partition','gpu_a100_8');
check(!f.ids['download-script'].disabled,'The same request fits a five-day partition');bashCheck(script());
set('partition','compute');
check(f.ids['download-script'].disabled,'GPU cards on a CPU partition are rejected');
set('partition','gpu_v100_2');set('walltime','72:00:00');
check(!f.ids['download-script'].disabled,'Restoring a valid partition and walltime recovers');
set('command','gmx mdrun -deffnm md -maxh 72 -v');
check(f.ids['download-script'].disabled,'maxh equal to the walltime is rejected');
set('command','gmx mdrun -deffnm md -maxh 80 -v');
check(f.ids['download-script'].disabled,'maxh beyond the walltime is rejected');
set('command','gmx mdrun -deffnm md -maxh 70 -v');
check(!f.ids['download-script'].disabled,'maxh below the walltime is accepted');bashCheck(script());
set('tasks',2);check(f.ids['download-script'].disabled,'MD preset rejects multiple ranks');set('tasks',1);
f.ids.preset.value='hello';f.ids.preset.fire('change');
f.ids.preset.value='hello';f.ids.preset.fire('change');
set('workdir',"/research/O'Brien run/$(touch SHOULD_NOT_RUN)");
check(script().includes("'\\''"),'Apostrophes in paths are shell quoted');bashCheck(script());
const cdLine=script().split('\n').find(l=>l.startsWith('cd -- '));
check(cdLine===`cd -- '/research/O'\\''Brien run/$(touch SHOULD_NOT_RUN)'`,'Directory substitution remains inside shell quotes');
set('workdir','/tmp/line\nbreak');check(f.ids['download-script'].disabled,'Reject path newlines');set('workdir','.');
set('job-name','name\n#SBATCH --nodes=99');check(f.ids['download-script'].disabled,'Reject directive injection');set('job-name','valid_name');
set('partition','compute; id');check(f.ids['download-script'].disabled,'Reject invalid partition');set('partition','compute');
for(const [id,value,restored]of [['tasks',0,1],['cpus',1.5,4],['memory',-1,1],['gpus','',0],['gpus',9,0],['walltime','01:75:00','00:05:00'],['walltime','00:00:00','00:05:00'],['command','srun python x.py','echo hello'],['command','echo one\necho two','echo hello']]){
  set(id,value);check(f.ids['download-script'].disabled,`Reject ${id}=${JSON.stringify(value)}`);set(id,restored);
}
check(!f.ids['download-script'].disabled,'Correction restores downloadable script');
// Notifications are opt-in, and must not emit a half-configured mail directive.
check(!script().includes('--mail-'),'No mail directives by default');
set('mail-type','END,FAIL');check(f.ids['download-script'].disabled,'Mail type without an address is rejected');
set('mail-user','p20230078@hyderabad.bits-pilani.ac.in');
check(!f.ids['download-script'].disabled,'Mail type with an address is accepted');
check(script().includes('#SBATCH --mail-user=p20230078@hyderabad.bits-pilani.ac.in'),'Mail address emitted');
check(script().includes('#SBATCH --mail-type=END,FAIL'),'Mail type emitted');bashCheck(script());
set('mail-user','not an address');check(f.ids['download-script'].disabled,'Reject malformed address');
set('mail-user','a@b.com; rm -rf /');check(f.ids['download-script'].disabled,'Reject address with shell metacharacters');
set('mail-type','');set('mail-user','x@y.com');check(f.ids['download-script'].disabled,'Address without a mail type is rejected');
set('mail-user','');check(!script().includes('--mail-'),'Clearing notifications removes the directives');
set('setup','module load verified-module\nsource /path/to/conda.sh');check(script().includes('module load verified-module'),'Explicit setup preserved');bashCheck(script());
f.ids.preset.value='gromacs';f.ids.preset.fire('change');set('tasks',2);check(f.ids['download-script'].disabled,'Thread-MPI preset rejects multiple ranks');

const c=fixture({checklist:true});
c.groups['[data-check]'][0].checked=true;c.groups['[data-check]'][0].fire('change');
check(c.ids['progress-label'].textContent==='1 of 5 complete','Checklist progress updates');
check(c.storage.size===1,'Checklist is persisted');c.ids['reset-checklist'].fire('click');
check(c.storage.size===0 && !c.groups['[data-check]'][0].checked,'Checklist reset clears saved state');
const q=fixture({commands:true});
q.ids['command-search'].value='scp';q.ids['command-search'].fire('input');
check(q.ids['command-count'].textContent==='1 command','Cheat sheet text filter');
q.groups['[data-filter]'][2].fire('click');check(!q.ids['command-empty'].hidden,'Cheat sheet combines text and category');
q.ids['command-search'].value='';q.ids['command-search'].fire('input');check(q.ids['command-count'].textContent==='1 command','Cheat sheet category filter');
const s=fixture();s.ids['site-search'].value='putty';s.ids['site-search'].fire('input');
check(s.ids['search-results'].children.length===1,'Search finds page body content');
check(s.ids['search-results'].children[0].href==='access.html','Search links to matching page');
s.ids['site-search'].value='<script>bad</script>';s.ids['site-search'].fire('input');
check(s.ids['search-results'].children[0].textContent.includes('No matching'),'Search handles unmatched HTML as text');
const artifactDir=path.join(__dirname,'../../artifacts');
fs.mkdirSync(artifactDir,{recursive:true});
fs.writeFileSync(path.join(artifactDir,'generated-scripts.json'),JSON.stringify({scripts:generated,quotedLine:cdLine,expectedPath:"/research/O'Brien run/$(touch SHOULD_NOT_RUN)"}));
console.log(`PASS: ${assertions} behavior checks; ${generated.length} script fixtures saved for Python Bash validation (DOM fixture; not a rendering test).`);
