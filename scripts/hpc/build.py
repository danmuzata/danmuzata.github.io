#!/usr/bin/env python3
"""Build the ESB guide. Python standard library only; no source PDFs or keys copied."""
from pathlib import Path
from html import escape
import json

# Lives in <site repo>/scripts/hpc/, and generates the guide into <site repo>/hpc/,
# which GitHub Pages serves at https://danmuzata.github.io/hpc/
ROOT = Path(__file__).resolve().parents[2]
SITE = ROOT / 'hpc'
OFFICIAL = 'https://sharanga.hpc.bits-hyderabad.ac.in/docs/faq/'
HOME = 'https://danmuzata.github.io/resources.html'
PAGES = []

def code(text, label='On HPC · terminal'):
    return f'<div class="codebox"><div class="code-label">{escape(label)}</div><pre>{escape(text.strip())}</pre></div>'

def note(text, warning=False):
    return f'<div class="note{" warning" if warning else ""}">{text}</div>'

def section(title, text, id=''):
    return f'<section{f" id={id}" if id else ""}><h2>{title}</h2>{text}</section>'

def step(n, title, text):
    return f'<div class="step"><span class="step-index">{n:02}</span><div><h3>{title}</h3>{text}</div></div>'

def table(headers, rows):
    return '<div class="table-wrap"><table><thead><tr>' + ''.join(f'<th scope="col">{h}</th>' for h in headers) + '</tr></thead><tbody>' + ''.join('<tr>' + ''.join(f'<td>{c}</td>' for c in row) + '</tr>' for row in rows) + '</tbody></table></div>'

def add(slug, title, desc, body, group='Learn', keywords=''):
    PAGES.append(dict(slug=slug, title=title, desc=desc, body=body, group=group, keywords=keywords))

add('index', 'Your lab. Your launchpad.', 'A practical compute guide to Sharanga, for the Evolutionary Systems Biophysics Lab.', '''
<section class="hero">
  <div><p class="eyebrow">ESB Lab / Compute guide</p><h1>High-Performance Computing.<br>Meet <em>big compute.</em></h1>
  <p class="lead">From your first login to your next simulation.<br>A practical guide to Sharanga for the<br>Evolutionary Systems Biophysics Lab.</p>
  <div class="hero-actions"><a class="button" href="start.html">Run your first job <span aria-hidden="true">↗</span></a><a class="button secondary" href="jobs.html">Build a job script <span aria-hidden="true">→</span></a></div>
  <p class="hero-meta">BITS PILANI, HYDERABAD CAMPUS · CHOWDHURY LAB</p></div>
  <figure class="hero-art"><img src="assets/esb-logo.png" alt="ESB Chowdhury Lab — Evolutionary Systems Biophysics: a neural network, energy landscape, and protein structures" width="1280" height="585"><figcaption class="art-label">Explore. Simulate. Understand.</figcaption></figure>
</section>
<div class="principles"><div class="principle"><span class="symbol" aria-hidden="true">⌘</span><div><b>Learn by doing</b>Small steps, real commands</div></div><div class="principle"><span class="symbol" aria-hidden="true">↗</span><div><b>Built for our lab</b>Simulations, analysis &amp; ML</div></div><div class="principle"><span class="symbol" aria-hidden="true">◇</span><div><b>Keep it reproducible</b>Scripts, logs &amp; checkpoints</div></div></div>
<section><div class="section-heading"><h2>A little guidance. A lot of possibility.</h2><small>YOUR PATH THROUGH SHARANGA</small></div><div class="journey-grid">
''' + ''.join(f'<a class="journey-card {"featured" if i == 1 else ""}" href="{slug}.html"><span class="card-number">0{i} / {tag}<span class="arrow" aria-hidden="true">↗</span></span><h3>{title}</h3><p>{desc}</p></a>' for i, slug, tag, title, desc in [
    (1,'access','CONNECT','Get connected','Accounts, SSH keys, and your first login. Windows, macOS, or Linux.'),
    (2,'files','ORGANIZE','Move your research','Transfer inputs, organize projects, and bring your results home.'),
    (3,'resources','CHOOSE','Find your compute','Understand CPU and GPU partitions. Check what’s available.'),
    (4,'software','PREPARE','Set up your tools','Modules, Python environments, and reproducible software.'),
    (5,'jobs','LAUNCH','Put your work in motion','Build a Slurm script for analysis, simulations, or model training.'),
    (6,'monitor','FOLLOW THROUGH','Watch. Learn. Improve.','Read the queue, inspect logs, and make your next run better.'),
]) + '''</div></section>
<div class="home-bottom"><section class="terminal" aria-label="Example commands, not a live terminal"><div class="terminal-bar"><i class="dot"></i><i class="dot"></i><i class="dot"></i><span class="title">your next discovery starts here · example</span></div><pre><span class="comment"># A script. A queue. A new possibility.</span>
<span class="prompt">$</span> sbatch job.sh
Submitted batch job 12345
<span class="prompt">$</span> squeue --me
<span class="comment"># Your job is on its way.</span></pre></section><section class="home-note"><p class="eyebrow">A good habit, from day one</p><h3>Compute is shared. Discovery is collective.</h3><p>Run workloads through Slurm, request resources thoughtfully, and keep a copy of your results outside scratch.</p><a class="inline-link" href="reference.html">Keep the command cheat sheet handy →</a></section></div>
''', keywords='home overview welcome lab guide')

hello = '''#!/bin/bash
#SBATCH --job-name=yourname_hello
#SBATCH --partition=compute
#SBATCH --nodes=1
#SBATCH --ntasks=1
#SBATCH --cpus-per-task=4
#SBATCH --mem=1G
#SBATCH --time=00:05:00
#SBATCH --output=%x_%j.out
#SBATCH --error=%x_%j.err

set -euo pipefail
srun bash -c 'echo "Hello from $(hostname)"; date'
'''
start = '<p>You need an approved account and a working SSH key. This short walkthrough runs a tiny job through the scheduler before you try a full simulation.</p>'
start += note('Examples use <code>YOUR_USERNAME</code>, <code>YOUR_WORKDIR</code>, and <code>JOB_ID</code>. Replace these before running a command. Confirm your assigned lab folder with your supervisor.')
start += step(1, 'Connect to Sharanga', '<p>Use the private key approved for your account. PuTTY users can follow the <a href="access.html">Windows walkthrough</a>.</p>' + code('ssh -i ~/.ssh/sharanga YOUR_USERNAME@hpc.bits-hyderabad.ac.in', 'On your laptop · macOS / Linux / OpenSSH'))
start += step(2, 'Find your workspace and check the partition', code('pwd\ncd YOUR_WORKDIR\nmkdir -p hello-hpc\ncd hello-hpc\nsinfo -p compute\nscontrol show partition compute') + '<p>The example requests four CPU cores for five minutes. Check the current partition limits and your account access before submitting.</p>')
start += step(3, 'Save your first batch script', '<p>Run <code>nano job.sh</code>, paste this script, and save. Replace <code>yourname</code> in the job name with your name so labmates can identify it.</p>' + code(hello, 'job.sh · save on HPC'))
start += step(4, 'Check, submit, and follow', code('sbatch --test-only job.sh\nsbatch job.sh\nsqueue --me') + '<p><code>--test-only</code> checks the scheduler request without submitting it; it does not test your program. After submission, note the job ID. A queued job may wait before it runs.</p>' + code('cat yourname_hello_JOB_ID.out\ncat yourname_hello_JOB_ID.err\nsacct -j JOB_ID --format=JobID,State,ExitCode,Elapsed'))
start += section('Your first-run checklist', '<div class="progress-label"><span id="progress-label">0 of 5 complete</span><button type="button" class="text-button" id="reset-checklist">Reset</button></div><div class="progress-track"><span id="progress-fill" style="width:0%"></span></div><ul class="checklist">' + ''.join(f'<li><label><input type="checkbox" data-check="{i}"><span>{t}</span></label></li>' for i,t in enumerate(['I can log in with my approved key.','I know my assigned working directory.','I checked the current partition settings.','My hello job finished and I read its logs.','I can find the job’s final state with sacct.'])) + '</ul><p><small>Your checklist is saved only in this browser. Shared accounts show everyone’s jobs; identify yours by job ID and name.</small></p>')
add('start','Your first job, step by step.','Start small. Get connected, submit a hello job, and learn what success looks like.',start,keywords='beginner first run onboarding hello checklist sbatch')

access = section('Before you connect', '<p>Ask your supervisor for the approved HPC username, your workspace, and the key-enrollment process. Accounts are faculty managed; student access goes through the faculty advisor. Give the administrator your <strong>public key</strong> when enrolling a new device.</p>' + note('A <code>.ppk</code> file is a PuTTY private key. A <code>.pub</code> file is a public key and cannot log you in by itself. Obtain any approved lab access material through the lab’s private channel; this website does not distribute keys.'))
access += '''<div class="tabs" role="group" aria-label="Operating system"><button type="button" data-os="windows" aria-pressed="true">Windows / PuTTY</button><button type="button" data-os="unix" aria-pressed="false">macOS / Linux</button><button type="button" data-os="openssh" aria-pressed="false">Windows / OpenSSH</button></div>'''
access += '<section data-os-panel="windows">' + step(1,'Open PuTTY','<p>Install PuTTY from <a href="https://www.chiark.greenend.org.uk/~sgtatham/putty/latest.html" target="_blank" rel="noopener">the official download page</a>. In <strong>Session</strong>, use your approved username followed by <code>@hpc.bits-hyderabad.ac.in</code>. Choose SSH, port 22.</p>') + step(2,'Select the private key','<p>Go to <strong>Connection → SSH → Auth → Credentials</strong>. Browse to the approved <code>.ppk</code> file under “Private key file for authentication”. On older PuTTY versions, the key selector may appear directly under Auth.</p>') + step(3,'Save the session and log in','<p>Return to <strong>Session</strong>, save a session named Sharanga, and select <strong>Open</strong>. On first connection, verify the server fingerprint with the HPC team before accepting it. Enter the key passphrase if prompted. Typing a passphrase does not show characters.</p>') + '<p>Once connected, run <code>pwd</code> and <code>cd YOUR_WORKDIR</code>. The login node is for preparing and submitting work; use Slurm for simulations and analysis.</p></section>'
access += '<section data-os-panel="unix" hidden><h2>Connect from Terminal</h2><p>Use an OpenSSH-format private key. If the lab provided a PuTTY key, convert it locally using PuTTYgen’s <strong>Conversions → Export OpenSSH key</strong>, or the command below if PuTTY tools are installed. Do not rename a <code>.ppk</code> and assume the format changed.</p>' + code('puttygen /path/to/approved-key.ppk -O private-openssh -o ~/.ssh/sharanga\nchmod 600 ~/.ssh/sharanga\nssh -i ~/.ssh/sharanga YOUR_USERNAME@hpc.bits-hyderabad.ac.in','On your laptop · macOS / Linux') + '<p>Never overwrite an existing private key. For a new personal key, use <code>ssh-keygen</code> locally, choose a unique filename and passphrase, then have your public key enrolled before logging in.</p></section>'
access += '<section data-os-panel="openssh" hidden><h2>Connect from PowerShell</h2><p>Windows OpenSSH uses an OpenSSH-format private key. For a PuTTY <code>.ppk</code>, first export it using PuTTYgen’s <strong>Conversions → Export OpenSSH key</strong>. Keep it in your own user profile with access restricted to your user.</p>' + code('ssh -i "$env:USERPROFILE\\.ssh\\sharanga" YOUR_USERNAME@hpc.bits-hyderabad.ac.in','On your laptop · PowerShell') + '<p>If you want to use the <code>.ppk</code> directly, choose the PuTTY workflow instead. The public key must already be authorized on the account.</p></section>'
access += section('Make reconnections easier', '<p>With OpenSSH, add this to <code>~/.ssh/config</code> (Windows: your user profile’s <code>.ssh/config</code>). Replace the username. The key path below is for an OpenSSH-format key.</p>' + code('Host sharanga\n    HostName hpc.bits-hyderabad.ac.in\n    User YOUR_USERNAME\n    IdentityFile ~/.ssh/sharanga\n    IdentitiesOnly yes\n    ServerAliveInterval 60\n    ServerAliveCountMax 3','On your laptop · SSH config') + '<p>You can then use <code>ssh sharanga</code> and <code>scp file.txt sharanga:YOUR_WORKDIR/</code>. On macOS/Linux, restrict the config with <code>chmod 600 ~/.ssh/config</code>.</p>')
access += section('Connection not working?', '<p><strong>Permission denied (publickey):</strong> check the username, key format, selected private key, and enrollment. <strong>Connection timeout:</strong> check the network requirements with the HPC team. <strong>Host key changed:</strong> verify with the HPC team before changing your saved host entry.</p><p>See the <a href="https://sharanga.hpc.bits-hyderabad.ac.in/docs/faq/login/">official login guide</a> for the facility’s instructions.</p>')
add('access','Get connected.','A clear path from your laptop to the Sharanga login node.',access,keywords='ssh putty ppk pub windows macos linux access publickey login permissions')

files = section('Give every project a home', '<p>Use the working directory assigned to you by the lab. Keep scripts, inputs, results, and logs in separate folders. Include your name in job names when sharing an account.</p>' + code('cd YOUR_WORKDIR\nmkdir -p my-project/{inputs,scripts,results,logs}\npwd\nls -lh') + '<p>The brace syntax above is for Bash. For reproducibility, save your batch script, software versions, random seeds, and input parameters alongside each run.</p>')
files += section('Upload: laptop → HPC', '<p>Run file-transfer commands on your <strong>laptop</strong>. Replace the example source path, username, key path, and remote directory.</p>' + code('scp -i ~/.ssh/sharanga -r ./inputs YOUR_USERNAME@hpc.bits-hyderabad.ac.in:YOUR_WORKDIR/my-project/','On your laptop · macOS / Linux / OpenSSH') + code('pscp -i "C:\\Keys\\approved-key.ppk" "C:\\Research\\md_prod.sh" YOUR_USERNAME@hpc.bits-hyderabad.ac.in:YOUR_WORKDIR/my-project/scripts/','On your laptop · Windows cmd / PuTTY PSCP'))
files += section('Download: HPC → laptop', '<p>The remote source comes first; the local destination comes second. The trailing <code>.</code> means your current local folder.</p>' + code('scp -i ~/.ssh/sharanga YOUR_USERNAME@hpc.bits-hyderabad.ac.in:YOUR_WORKDIR/my-project/results/md.log .','On your laptop · macOS / Linux / OpenSSH') + code('pscp -i "C:\\Keys\\approved-key.ppk" YOUR_USERNAME@hpc.bits-hyderabad.ac.in:YOUR_WORKDIR/my-project/results/md.log "D:\\Research\\md.log"','On your laptop · Windows cmd / PuTTY PSCP') + note('The second PSCP example in the supplied lab PDF is a <strong>download</strong>, despite its upload label. Always read source → destination before starting a transfer.'))
files += section('Large transfers and graphical tools', '<p>For a resumable transfer on macOS/Linux (where rsync is installed on both ends), use the SSH alias configured in <a href="access.html">Get connected</a>. The trailing slash on <code>results/</code> copies its contents.</p>' + code('rsync -avP sharanga:YOUR_WORKDIR/my-project/results/ ./results/','On your laptop · macOS / Linux') + '<p>For a graphical workflow, use an SFTP client such as WinSCP. Set the host to <code>hpc.bits-hyderabad.ac.in</code>, port 22, your approved username, and the matching private key. Confirm source and destination before dragging files.</p>')
files += section('Home is limited. Scratch is temporary.', table(['Location','Use it for','Keep in mind'],[['<code>$HOME</code>','Scripts, configuration, and small essential files','The supplied FAQ and official storage page describe a 40 GiB quota. Check your actual allocation.'],['<code>$SCRATCH</code>','Temporary simulation output and large working data','Published policy describes deletion after 15 days since last modification, without scratch backups. Archive results elsewhere.']]) + code('usertools quota info\nprintf \'%s\\n\' "$SCRATCH"\ndu -h --max-depth=1 "$HOME" 2>/dev/null | sort -hr') + note('Do not treat scratch as an archive. Check your actual quota and retention policy with the HPC team. Back up important trajectories, checkpoints, and results to lab-approved storage.',True) + '<p><a href="https://sharanga.hpc.bits-hyderabad.ac.in/docs/faq/storage/">Official storage policy</a> · To inspect a scratch file, use <code>stat FILE</code> and, where available, <code>usertools file access FILE</code>.</p>')
add('files','Move your research.','A tidy workspace, transfers in both directions, and results that survive your run.',files,keywords='scp pscp rsync sftp files storage scratch quota windows upload download backup')

resources = section('One cluster, different kinds of work', '<div class="split"><div class="panel"><p class="eyebrow">CPU</p><h3>Analysis &amp; parallel simulation</h3><p>Use CPU resources for preprocessing, numerical work, and applications that scale across CPU cores. More allocated cores help only when your program uses them.</p></div><div class="panel"><p class="eyebrow">GPU</p><h3>Acceleration, when your code supports it</h3><p>Use GPU resources for GPU-enabled molecular dynamics and machine learning. Host RAM (<code>--mem</code>) is separate from GPU memory.</p></div></div>')
resources += section('Ask the cluster what is available', code('sinfo\nsinfo -o "%P %a %l %D %G"\nsinfo -N -o "%N %P %t %C %m %G"\nscontrol show partition') + '<p><code>%P</code> is the partition, <code>%l</code> its time limit, <code>%G</code> configured generic resources, and <code>%C</code> allocated/idle/other/total CPU counts. A configured GPU count is not a count of free GPUs.</p><p>To inspect a candidate partition, run <code>scontrol show partition PARTITION_NAME</code>. Free hardware does not guarantee immediate scheduling: priority, reservations, account access, and QOS limits still apply.</p>')
resources += section('Names you may encounter', note('The example kit records these partition names from <strong>30 September 2026</strong>. This is a reference snapshot, not a live inventory or a claim that the ESB account has access. The older PDF’s generic <code>gpu</code> partition name may no longer apply.') + table(['Example partition','Purpose','Before using it'],[['<code>compute</code>','General CPU work','Confirm CPU minimum, memory, and walltime.'],['<code>big_compute</code><br><code>big_compute_amd_9655</code>','Large parallel CPU workloads','The reference snapshot describes a 128-core minimum. Verify current QOS.'],['<code>gpu_v100_2</code>','V100 GPU nodes','Check access, GPU memory needs, and current limits.'],['<code>gpu_a100_8</code>','A100 GPU nodes','Confirm actual GRES syntax and per-account limits.'],['<code>gpu_h100_4</code><br><code>gpu_h200_8</code>','H100 / H200 GPU nodes','Check walltime and your account’s GPU allowance.'],['<code>gpu_rtx_pro_6000_6_csis_hyd</code>','CSIS-specific GPU resources','Requires explicit eligibility. Do not assume lab access.']]))
resources += section('Choose deliberately', '<ol><li>Match the partition to the application’s actual CPU/GPU support.</li><li>Start with a small benchmark inside a Slurm allocation.</li><li>Check the current partition and account limits with the HPC team.</li><li>Request explicit CPU, memory, and time values in your script.</li><li>Review completed-job usage before scaling up.</li></ol><p>Run <code>nvidia-smi</code> inside your GPU allocation to inspect assigned GPUs. Seeing an idle node does not authorize running directly on it.</p><a class="button" href="jobs.html">Build a script →</a>')
add('resources','Find your compute.','Understand what your workload needs, then check the cluster’s current settings.',resources,keywords='cpu gpu h100 h200 a100 v100 partitions sinfo cores resources qos memory')

software = section('Discover before you install', '<p>Sharanga provides environment modules and Spack for centrally installed software. Use the installed names and versions shown on the cluster; historical versions in the PDF are examples.</p>' + code('module avail\nmodule list\nmodule spider gromacs\nmodule spider cuda') + '<p><code>module spider</code> is available with Lmod; if your module implementation lacks it, use <code>module avail</code> and <code>module help MODULE_NAME</code>.</p>')
software += section('Load a consistent software stack', code('module show MODULE_NAME\nmodule load MODULE_NAME\nmodule list') + '<p>Replace <code>MODULE_NAME</code> with the exact entry from <code>module avail</code>. Load the same compiler/MPI stack used to build an application. Add these setup lines to the batch script so it works independently of your interactive shell.</p>' + code('spack find\nspack find --loaded') + '<p>Where Spack is configured, inspect available packages and use <code>spack load PACKAGE_SPEC</code> with the package/version/compiler you actually need. Avoid mixing unrelated module and Spack stacks.</p>')
software += section('Python and Conda', '<p>First check the facility’s <a href="https://sharanga.hpc.bits-hyderabad.ac.in/docs/faq/software/anaconda/">software documentation</a> or ask the HPC team for its current Anaconda module. In a batch script, explicitly initialize Conda rather than relying on an interactive-only <code>.bashrc</code>.</p>' + code('# Replace this path with your confirmed Conda installation.\nsource /path/to/conda/etc/profile.d/conda.sh\nconda activate esb-research\npython --version\nconda list','Example setup · edit before use') + '<p>Environment creation, installations, and heavy dependency solving should follow facility policy. Run scientific workloads through Slurm. Save a reproducible environment description with the project.</p>' + code('conda env export --from-history > environment.yml\npython -m pip freeze > requirements.txt','Inside the intended environment'))
software += section('For molecular dynamics', '<p>Identify whether the installed GROMACS build uses thread-MPI (<code>gmx</code>) or external MPI (<code>gmx_mpi</code>), and whether it supports GPUs. The builder includes a <strong>single-task, CPU GROMACS example</strong>; it does not assume a particular GPU-enabled build.</p>' + code('gmx --version\n# Or, for an external-MPI installation:\ngmx_mpi --version','On HPC · after loading your confirmed module') + '<p>Match ranks and threads to the application build. A GPU allocation alone does not enable acceleration in a CPU-only executable. Check the application log to confirm GPU use.</p>')
software += section('Record what made the result', '<p>Keep the code revision, input checksums, software versions, environment file, Slurm script, random seeds, and job ID with each run. Preserve checkpoints using the application’s supported mechanism.</p>')
add('software','Set up your tools.','Make the environment explicit, repeatable, and appropriate for your application.',software,keywords='modules spack conda python gromacs cuda mpi environment software reproducibility')

jobs = note('This builder checks script structure and input values. <strong>It does not verify live partition limits, account permissions, installed software, or whether your command will run.</strong> Confirm these on Sharanga before submitting.')
jobs += '''<noscript><p class="noscript">The interactive builder needs JavaScript. Use the complete batch example in <a href="start.html">Your first job</a> without JavaScript.</p></noscript>
<div class="builder-layout"><section class="panel"><h2>Plan your run</h2><form id="job-form" class="builder-form">
<label class="wide">Workload<select id="preset"><option value="hello">Hello / scheduler smoke test</option><option value="python">Python analysis · CPU</option><option value="gpu">Python training · GPU</option><option value="gromacs">GROMACS · CPU / thread-MPI</option><option value="mpi">MPI executable · CPU</option></select></label>
<label class="wide">Job name<input id="job-name" value="yourname_hello" required maxlength="64" pattern="[A-Za-z0-9_-]+"><small>Include your name for a shared lab account.</small></label>
<label class="wide">Partition<input id="partition" value="compute" list="partitions" required pattern="[A-Za-z0-9_-]+"><datalist id="partitions"><option value="compute"><option value="big_compute"><option value="gpu_v100_2"><option value="gpu_a100_8"><option value="gpu_h100_4"><option value="gpu_h200_8"></datalist><small>Names are examples. Confirm access and current limits with sinfo.</small></label>
<label>Tasks / MPI ranks<input id="tasks" type="number" min="1" max="192" step="1" value="1" required></label>
<label>CPU cores per task<input id="cpus" type="number" min="1" max="192" step="1" value="4" required></label>
<label>Total host RAM (GiB)<input id="memory" type="number" min="1" max="4096" step="1" value="1" required></label>
<label>Walltime (HH:MM:SS)<input id="walltime" value="00:05:00" required pattern="[0-9]{1,3}:[0-5][0-9]:[0-5][0-9]"><small>For example, 24:00:00. Confirm the partition’s maximum.</small></label>
<label class="wide">GPUs (0 for CPU jobs)<input id="gpus" type="number" min="0" max="8" step="1" value="0" required><small>Uses --gres=gpu:N; confirm the facility’s accepted request syntax.</small></label>
<label class="wide">Working directory<input id="workdir" value="." required><small>A literal absolute path, or . for the submission directory. Shell variables are not expanded.</small></label>
<label class="wide">Environment setup<textarea id="setup" rows="3" spellcheck="false" placeholder="module load YOUR_CONFIRMED_MODULE"></textarea><small>Optional Bash lines. Add verified module loads or explicit Conda initialization here.</small></label>
<label class="wide">Application command<textarea id="command" rows="3" required spellcheck="false">bash -c 'echo "Hello from $(hostname)"; date'</textarea><small>The builder prefixes this with srun. Enter your application command without srun.</small></label>
</form></section><section class="builder-output" aria-labelledby="script-heading"><div class="section-heading"><h2 id="script-heading">Your batch script</h2><small>job.sh</small></div>
<div class="terminal"><div class="terminal-bar"><span>bash / Slurm</span><button type="button" class="copy" id="copy-script">Copy script</button></div><pre id="script-output" tabindex="0" aria-label="Generated job script"></pre></div>
<div id="builder-errors" class="form-errors" role="status"></div><div class="hero-actions"><button class="button" type="button" id="download-script">Download job.sh ↓</button></div><p class="validation" id="builder-status"></p></section></div>
'''
jobs += section('Submit deliberately', '<p>Save the script on HPC in the project directory. Inspect it, verify that the software and inputs exist, then check the request and submit.</p>' + code('sbatch --test-only job.sh\nsbatch job.sh\nsqueue --me') + '<p>Successful submission gives you a job ID. It does not mean the job has started. Logs appear when it runs. <a href="monitor.html">Learn to follow the job →</a></p>')
jobs += section('Know what you requested', table(['Directive','What it means'],[['<code>--ntasks</code>','Independent tasks / MPI ranks. A plain Python script usually uses one.'],['<code>--cpus-per-task</code>','CPU cores reserved for each task; not an instruction to automatically parallelize your program.'],['<code>--mem</code>','Host memory per node; this builder uses one node. This is not GPU VRAM.'],['<code>--gres=gpu:N</code>','GPU count for the allocation. Only emitted when GPU count is greater than zero.'],['<code>--time</code>','Walltime limit. Save checkpoints before the job reaches it.'],['<code>%x</code> / <code>%j</code>','Slurm expands these into the job name and job ID in log filenames.']]))
add('jobs','Put your work in motion.','Build a readable Slurm script for your next experiment.',jobs,'Tools',keywords='script builder generator slurm sbatch gromacs mpi python training download')

monitor = section('Find your job in the queue', code('squeue --me\nsqueue --me --format="%.18i %.24j %.10T %.10M %.30R"') + '<p>On a shared account, this includes labmates’ jobs. Identify your run by job ID and the name you put in the script.</p>' + table(['State','Meaning','Next step'],[['<code>PD / PENDING</code>','Waiting for scheduling','Read the reason; pending does not necessarily mean broken.'],['<code>R / RUNNING</code>','Resources allocated; job running','Inspect application output and checkpoints.'],['<code>CG / COMPLETING</code>','Work is finishing / cleaning up','Wait for completion; then inspect accounting.']]))
monitor += section('Read the reason, then the logs', code('scontrol show job JOB_ID\nsqueue --start -j JOB_ID\ntail -f yourname_job_JOB_ID.out\ntail -n 80 yourname_job_JOB_ID.err') + '<p>Replace the log filenames with those generated by your job. <strong>Ctrl+C stops watching tail; it does not stop the batch job.</strong> Start-time estimates can change. See <a href="troubleshooting.html">Troubleshooting</a> for pending reasons and common errors.</p>')
monitor += section('When a job disappears', '<p>A finished job leaves <code>squeue</code>. Use accounting to see its state, exit code, run time, and memory usage.</p>' + code('sacct -j JOB_ID --format=JobID,JobName,State,ExitCode,Elapsed,MaxRSS\nseff JOB_ID') + '<p>If <code>seff</code> is unavailable, use <code>sacct</code>. Memory usage may appear on the <code>.batch</code> or other step row. A scheduler state of COMPLETED means the script exited successfully; inspect scientific outputs to verify that the experiment succeeded.</p>')
monitor += section('Stop only the intended job', code('scancel JOB_ID') + note('Check the job ID before cancellation. On a shared account, cancelling all jobs for your username also stops other lab members’ work.',True))
monitor += section('Make the next run better', '<p>Compare requested resources to actual usage. Adjust CPU count, memory headroom, and walltime using a representative benchmark. Save checkpoints and test the application’s resume procedure before long runs. Download important results and record the final job ID with your experiment.</p>')
add('monitor','Watch. Learn. Improve.','Understand the queue, follow your logs, and close the loop on every run.',monitor,keywords='squeue scancel sacct seff tail logs job status pending running completed checkpoint')

faq = [
('Permission denied (publickey)','The server did not accept a usable key for that username. Check the approved username, selected private key, OpenSSH/PuTTY format, and public-key enrollment. A .pub file cannot authenticate as a private key. See <a href="access.html">Get connected</a>.'),
('Connection timed out or host key changed','For timeouts, confirm connectivity and current access-network requirements with the HPC team. For a changed host key, verify the new fingerprint with the HPC team before removing or replacing saved host entries.'),
('Pending: Priority or Resources','The scheduler may be waiting for higher-priority work or enough matching resources. Inspect the job with <code>scontrol show job JOB_ID</code>. Request realistic time, memory, and cores; a shorter request can sometimes fit an earlier scheduling window.'),
('Pending: QOS / account resource limits','Per-job and shared-account limits can block a request. Coordinate with labmates, inspect the requested resources, and confirm limits with the HPC team. If the request itself exceeds an allowed cap, waiting alone will not fix it.'),
('Pending: QOSMinCpuNotSatisfied or PartitionTimeLimit','Check that the chosen partition accepts the requested CPU count and walltime. Confirm current settings with <code>scontrol show partition PARTITION_NAME</code>. Correct the request and resubmit your own job if needed.'),
('Pending: Dependency, DependencyNeverSatisfied, or JobHeldUser','Inspect the dependency job’s final state. A failed prerequisite may prevent an afterok dependency from running. A user-held job can be released with <code>scontrol release JOB_ID</code> after confirming that it is yours and should run.'),
('Invalid partition or Invalid qos specification','The name may be outdated, or your account may lack access. Read <code>sinfo</code> and ask the HPC team to confirm your account’s permitted partitions/QOS. The CSIS partition in the reference kit is group restricted.'),
('OUT_OF_MEMORY versus CUDA out of memory','OUT_OF_MEMORY usually concerns host RAM allocated with --mem; inspect accounting and reduce memory use or request adequate RAM. CUDA out of memory concerns GPU VRAM: lower batch size, use an appropriate precision strategy, or choose an accessible GPU with enough memory.'),
('TIMEOUT: the run stopped at its walltime','Save checkpoints with the application’s supported mechanism. Resume from a verified checkpoint in a new allocation. Increasing walltime must stay within the partition and account limits.'),
('module, conda, or Python package not found','Batch shells may not inherit interactive setup. Add verified module commands or explicit Conda initialization to the script. Check the executable and environment, and run a small scheduled test before the full workload.'),
('The script has CRLF line endings','Files edited on Windows can contain carriage returns. Save job.sh with Unix LF endings, or run <code>dos2unix job.sh</code> on HPC if installed. Then repeat the scheduler check.'),
('Disk quota exceeded or missing scratch files','Inspect <code>usertools quota info</code> and directory sizes. Archive needed results before removing files. Scratch is temporary and has no promised recovery. Ask the HPC team about lost home files; restoration is subject to policy and availability.'),
('My GPU is not visible to Python','Check that the job requested a GPU and is actually running inside its allocation, then inspect nvidia-smi there. Check the Python environment’s CUDA build and driver compatibility. A GPU request is necessary but is not sufficient to fix every CUDA configuration issue.'),
('COMPLETED, but the scientific result is missing','Check the application’s outputs, logs, exit codes, working directory, and expected checkpoint/result files. A shell can finish successfully even if an earlier command failed; the generated scripts use set -euo pipefail to surface many shell errors.'),
]
trouble = '<p>Start with the exact job ID, scheduler state, and error log. These explain more than a screenshot of an empty queue.</p><div class="faq">' + ''.join(f'<details><summary>{q}</summary><div><p>{a}</p></div></details>' for q,a in faq) + '</div>'
trouble += section('Bring useful details when asking for help', '<p>Share the job ID, partition, node name if known, batch script, software versions, and relevant error lines. Remove credentials and private research data from any public issue. Coordinate shared-account questions with your supervisor; contact <a href="mailto:hpc@hyderabad.bits-pilani.ac.in">the HPC team</a> for facility issues.</p>')
add('troubleshooting','Get unstuck.','Common symptoms, what they mean, and the next useful check.',trouble,'Tools',keywords='errors help faq pending memory failed timeout qos permission conda crlf')

COMMANDS = [
('Connect with OpenSSH','Access','ssh -i ~/.ssh/sharanga YOUR_USERNAME@hpc.bits-hyderabad.ac.in','Laptop · requires an authorized OpenSSH private key.'),
('Upload inputs','Files','scp -i ~/.ssh/sharanga -r ./inputs YOUR_USERNAME@hpc.bits-hyderabad.ac.in:YOUR_WORKDIR/','Laptop · source first, destination second.'),
('Download results','Files','scp -i ~/.ssh/sharanga -r YOUR_USERNAME@hpc.bits-hyderabad.ac.in:YOUR_WORKDIR/results ./','Laptop · remote source first.'),
('Check your home quota','Files','usertools quota info','HPC · actual quota and usage for the account.'),
('See available partitions','Resources','sinfo','HPC · partition availability and time limits.'),
('Inspect partition settings','Resources','scontrol show partition PARTITION_NAME','HPC · replace PARTITION_NAME.'),
('Discover software modules','Software','module avail','HPC · use exact installed names and versions.'),
('See loaded modules','Software','module list','HPC · inspect your current software stack.'),
('Check a scheduler request','Jobs','sbatch --test-only job.sh','HPC · does not execute the application.'),
('Submit a batch script','Jobs','sbatch job.sh','HPC · note the returned job ID.'),
('Inspect the account’s queue','Jobs','squeue --me','HPC · includes labmates on a shared account.'),
('Get detailed job information','Jobs','scontrol show job JOB_ID','HPC · resources, state, and pending reason.'),
('Follow a job log','Jobs','tail -f yourname_job_JOB_ID.out','HPC · Ctrl+C stops watching, not the job.'),
('Inspect final state and memory','Jobs','sacct -j JOB_ID --format=JobID,State,ExitCode,Elapsed,MaxRSS','HPC · inspect step rows for memory usage.'),
('Review resource efficiency','Jobs','seff JOB_ID','HPC · where this tool is installed.'),
('Cancel a single job','Jobs','scancel JOB_ID','HPC · verify that this is your own job first.'),
]
reference = '<p>Replace uppercase placeholders before running commands. Copy buttons copy the command only. Read the location note: laptop and HPC terminals serve different roles.</p><label for="command-search" class="code-label">FILTER COMMANDS</label><input class="command-search" type="search" id="command-search" placeholder="Try: upload, quota, pending, memory…"><div class="command-filters" role="group" aria-label="Command category">' + ''.join(f'<button class="filter" type="button" data-filter="{c}" aria-pressed="{str(c=="All").lower()}">{c}</button>' for c in ['All','Access','Files','Resources','Software','Jobs']) + '</div><p id="command-count" class="code-label" role="status"></p><div id="commands">' + ''.join(f'<article class="command-card" data-category="{cat}"><div><h3>{title}</h3><p>{desc}</p><span class="tag">{cat}</span></div>{code(cmd,"")}</article>' for title,cat,cmd,desc in COMMANDS) + '</div><p id="command-empty" hidden>No commands match. Try a broader search or another category.</p>'
add('reference','The useful bits, within reach.','A searchable command cheat sheet for everyday research computing.',reference,'Tools',keywords='commands cheat sheet reference copy quick search')

about = section('A compute guide for the ESB Lab', '<p>This guide is for members of the <a href="https://sites.google.com/view/evosysbiophysics/home">Evolutionary Systems Biophysics / Chowdhury Lab</a> at BITS Pilani, Hyderabad Campus. It brings the lab’s onboarding workflow together with practical guidance for Sharanga.</p><p>This is a lab learning resource. The HPC team’s current documentation and your account’s actual scheduler settings take precedence over examples here.</p>')
about += section('Where the guidance comes from', table(['Source','How it informed this guide'],[['<a href="https://sharanga.hpc.bits-hyderabad.ac.in/docs/faq/">Official Sharanga FAQ</a>','Cross-checked accounts, login, storage, and job scheduling online on 14 December 2026.'],['<a href="https://slurm.schedmd.com/sbatch.html">SchedMD · sbatch documentation</a>','Reference for batch directives, resource requests, output paths, and script parsing.']]))
about += section('A note on freshness', '<p>Operating-system, software-version, and hardware examples here age quickly, and this guide does not treat them as a current inventory. Use <code>sinfo</code>, <code>scontrol show partition</code>, and the HPC team to verify present-day limits and access.</p>')
about += section('Your privacy and access material', '<p>This site has no login, analytics, cookies, remote fonts, or key-upload form. It does not connect to Sharanga. Search and script generation run in your browser. The first-run checklist uses local browser storage; Reset clears that checklist. Other inputs are not saved by this site.</p><p>The hosting service can process ordinary web request metadata under its own policy. Clipboard access happens only when you press Copy. Script downloads contain the information you entered; check their contents before sharing them.</p><p>Private keys, public-key files, access archives, and the source PDFs are excluded from this project and its deployment. Arrange access privately with the lab. Do not put keys into GitHub issues.</p>')
about += section('Help keep the guide useful', '<p>When a command or cluster policy changes, update the guide with the source and verification date. Keep screenshots and examples free of credentials and unpublished data. The lab logo was supplied for this project and remains the lab’s branding.</p>')
add('about','Built for the way we research.','Sources, scope, privacy, and keeping this guide useful.',about,'Tools',keywords='about sources privacy credits policies documentation lab')

NAV = [('start','00','Your first job'),('access','01','Get connected'),('files','02','Move files & storage'),('resources','03','CPU & GPU resources'),('software','04','Software & environments'),('jobs','↗','Job script builder'),('monitor','05','Monitor your jobs'),('troubleshooting','?','Troubleshooting'),('reference','⌘','Command cheat sheet'),('about','◇','About this guide')]

for page in PAGES:
    slug = page['slug']
    nav = ''
    for s, icon, label in NAV:
        if s == 'start': nav += '<p class="nav-heading">THE COMPUTE GUIDE</p>'
        if s == 'troubleshooting': nav += '<p class="nav-heading tools">KEEP CLOSE</p>'
        current = ' aria-current="page"' if s == slug else ''
        nav += f'<a class="nav-link" href="{s}.html"{current}><span aria-hidden="true">{icon}</span>{label}</a>'
    header = '' if slug == 'index' else f'<header class="page-header"><p class="eyebrow">ESB Lab / {page["group"]}</p><h1>{page["title"]}</h1><p class="lead">{page["desc"]}</p></header>'
    pager = ''
    path = ['start','access','files','resources','software','jobs','monitor','troubleshooting','reference','about']
    if slug in path:
        i = path.index(slug)
        previous = path[i-1] if i else 'index'
        following = path[i+1] if i < len(path)-1 else 'index'
        titles = {p['slug']: p['title'].rstrip('.') for p in PAGES}
        pager = f'<nav class="pager" aria-label="Guide pages"><a href="{previous}.html">← {titles[previous]}</a><a href="{following}.html">{titles[following]} →</a></nav>'
    body_class = 'reading' if slug not in ['index','jobs','reference'] else ''
    html = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#18333c"><meta name="description" content="{escape(page['desc'],quote=True)}"><title>{page['title']} · ESB Lab HPC Compute Guide</title><link rel="icon" href="assets/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="assets/style.css"><script src="assets/search-data.js" defer></script><script src="assets/app.js" defer></script></head>
<body data-page="{slug}"><a class="skip" href="#main">Skip to content</a>
<aside class="sidebar" id="sidebar"><a class="brand" href="index.html"><span class="brand-mark">ESBLab</span><span><strong>High-Performance Computing (HPC) Guide</strong><small>Chowdhury Lab</small></span></a><nav aria-label="Main navigation">{nav}</nav><div class="sidebar-bottom"><span class="cluster-mark"></span>SHARANGA / BITS HYDERABAD<a href="{OFFICIAL}" target="_blank" rel="noopener">Official HPC documentation ↗</a><a href="{HOME}">← Back to Resources</a></div></aside>
<div class="site-body"><header class="topbar"><button class="menu-button" type="button" aria-label="Open navigation" aria-expanded="false" aria-controls="sidebar">☰</button><div class="breadcrumb">ESB Lab <b>/ {"Computing resources" if slug == "index" else next((n[2] for n in NAV if n[0] == slug), page['title'])}</b></div><div class="top-actions"><button class="search-trigger" type="button"><span>⌕ &nbsp; Search the guide</span><kbd>/</kbd></button><a href="https://sites.google.com/view/evosysbiophysics/home" target="_blank" rel="noopener">Lab website ↗</a></div></header>
<main class="content" id="main" tabindex="-1">{header}<div class="{body_class}">{page['body']}</div>{pager}</main>
<footer class="site-footer"><span>Evolutionary Systems Biophysics · Chowdhury Lab</span><span>A lab guide to Sharanga &nbsp; / &nbsp; <a href="about.html">Sources &amp; privacy</a> &nbsp; / &nbsp; <a href="{HOME}">danmuzata.github.io ↗</a></span></footer></div>
<dialog class="search-dialog" aria-labelledby="search-title"><div class="search-head"><h2 id="search-title">What are you working on?</h2><button class="close-search" type="button" aria-label="Close search">×</button></div><label class="code-label" for="site-search">SEARCH PAGES AND COMMANDS</label><input type="search" id="site-search" placeholder="Try SSH, GROMACS, quota, or a job error…" autocomplete="off"><div class="search-results" id="search-results" aria-live="polite"></div></dialog>
<div id="copy-status" class="sr-status" role="status" aria-live="polite"></div></body></html>'''
    (SITE / f'{slug}.html').write_text(html)

# Search content is generated from the rendered page text, including command examples.
from html.parser import HTMLParser
class Text(HTMLParser):
    def __init__(self): super().__init__(); self.parts=[]
    def handle_data(self, data): self.parts.append(data)
search = []
for p in PAGES:
    parser=Text(); parser.feed(p['body'])
    search.append(dict(url=p['slug']+'.html',title=p['title'],desc=p['desc'],text=' '.join(parser.parts)+' '+p['keywords']))
(SITE / 'assets/search-data.js').write_text('window.ESB_SEARCH = '+json.dumps(search,ensure_ascii=False)+';\n')
(SITE / '404.html').write_text('''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Page not found · ESB Lab</title><body style="font:18px/1.6 system-ui;padding:10vh 10vw;color:#18333c;background:#f8f8f2"><p>ESB LAB / HPC COMPUTE GUIDE</p><h1>This path needs a new direction.</h1><p>The page you requested could not be found.</p><p><a href="/hpc/">Return to the compute guide →</a></p></body></html>''')
print(f'Built {len(PAGES)} guide pages, search index, and 404 page in {SITE}')
