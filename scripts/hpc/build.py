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
  <div><p class="eyebrow">ESB Lab / Compute guide</p><h1><span class="hero-line">High-Performance Computing.</span><br>Meet <em>big compute.</em></h1>
  <p class="lead">From your first login to your next simulation.<br>A practical guide to Sharanga.</p>
  <div class="hero-actions"><a class="button" href="start.html">Run your first job <span aria-hidden="true">↗</span></a><a class="button secondary" href="jobs.html">Build a job script <span aria-hidden="true">→</span></a></div>
  <p class="hero-meta">BITS PILANI, HYDERABAD CAMPUS · CHOWDHURY LAB</p></div>
  <figure class="hero-art"><img src="assets/esb-logo.png" alt="ESB Chowdhury Lab — Evolutionary Systems Biophysics: a neural network, energy landscape, and protein structures" width="1280" height="585"><figcaption class="art-label">Explore. Simulate. Understand.</figcaption></figure>
</section>
<div class="principles"><div class="principle"><span class="symbol" aria-hidden="true">⌘</span><div><b>Learn by doing</b>Small steps, real commands</div></div><div class="principle"><span class="symbol" aria-hidden="true">↗</span><div><b>Built for our lab</b>Simulations, analysis &amp; ML</div></div><div class="principle"><span class="symbol" aria-hidden="true">◇</span><div><b>Keep it reproducible</b>Scripts, logs &amp; checkpoints</div></div></div>
<section><div class="split">
  <div class="panel"><p class="eyebrow">Before anything else</p><h3>One account. All of us.</h3><div class="reading"><p>All of us reach Sharanga through our supervisor&rsquo;s login. The cluster therefore sees a single user, with one home directory, one quota, and one place in the queue. A few shared habits keep that workable. They also stop one user&rsquo;s slip from becoming everybody&rsquo;s.</p></div><div class="hero-actions"><a class="button" href="rules.html">Read the house rules &rarr;</a></div></div>
  <div class="panel"><p class="eyebrow">The short version</p><div class="reading"><ul>
    <li>Work only in your own named folder. Nothing personal at the top of home.</li>
    <li>Never move, upgrade, or delete shared software. Ask the admins.</li>
    <li>Other users&rsquo; folders, and their jobs, are theirs.</li>
    <li>Real work goes through Slurm, never the login node.</li>
    <li>Request the cores, memory, and time your job needs, and no more.</li>
    <li>Unsure what a command does? Ask before you run it.</li>
  </ul></div></div>
</div></section>
<section><div class="section-heading"><h2>A little guidance. A lot of possibility.</h2><small>YOUR PATH THROUGH SHARANGA</small></div><div class="journey-grid">
''' + ''.join(f'<a class="journey-card {"featured" if i == 1 else ""}" href="{slug}.html"><span class="card-number">0{i} / {tag}<span class="arrow" aria-hidden="true">↗</span></span><h3>{title}</h3><p>{desc}</p></a>' for i, slug, tag, title, desc in [
    (1,'access','CONNECT','Get connected','Accounts, SSH keys, and your first login. Windows, macOS, or Linux.'),
    (2,'files','ORGANIZE','Move your research','Transfer inputs, organize projects, and bring your results home.'),
    (3,'resources','CHOOSE','Find your compute','Understand CPU and GPU partitions. Check what’s available.'),
    (4,'software','PREPARE','Set up your tools','Modules, Python environments, and reproducible software.'),
    (5,'jobs','LAUNCH','Put your work in motion','Build a Slurm script for analysis, simulations, or model training.'),
    (6,'monitor','FOLLOW THROUGH','Watch. Learn. Improve.','Read the queue, inspect logs, and make your next run better.'),
]) + '''</div></section>
<section><div class="section-heading"><h2>From a structure to a trajectory.</h2><small>THE MOLECULAR DYNAMICS TRACK</small></div><div class="journey-grid">
''' + ''.join(f'<a class="journey-card" href="{slug}.html"><span class="card-number">{tag}<span class="arrow" aria-hidden="true">↗</span></span><h3>{title}</h3><p>{desc}</p></a>' for slug, tag, title, desc in [
    ('prepare','STEP ONE / BUILD','Build your system','Repair the structure, parameterise the ligand, and solvate a neutral box.'),
    ('equilibrate','STEP TWO / SETTLE','Equilibrate &amp; launch','Minimise, reach temperature and density, then build the file the cluster needs.'),
    ('analysis','STEP THREE / MEASURE','Read the trajectory','Undo the periodic box, then measure stability, flexibility and contacts.'),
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
start += note('Examples use <code>YOUR_USERNAME</code>, <code>YOUR_WORKDIR</code>, and <code>JOB_ID</code>. Replace these before running a command. <code>YOUR_WORKDIR</code> is your own named folder in the shared account’s home — make it first, following the <a href="rules.html">house rules</a>.')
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

rules = section('One account. All of us.', '<p>Sharanga accounts are issued to faculty. We all reach the cluster through our supervisor’s login. The cluster therefore does not see us as individuals. It sees one user. We share one home directory, one storage quota, and one place in the queue.</p><p>The banner shown before you log in is clear. The system is for authorised users only, and usage may be monitored and recorded by the institute administration. Everything done on this account is recorded against the account holder, not against whoever ran the command. That is why these rules exist.</p>' + note('These are the lab’s own house rules, agreed among ourselves. They sit on top of the facility’s policies and the login banner. They do not replace them.'))

rules += section('Where your work lives', step(1, 'Work inside your own folder', '<p>The prompt you land on looks like <code>[LAB_ACCOUNT@hpc01 ~]$</code>. Here <code>LAB_ACCOUNT</code> is our supervisor’s username, and <code>~</code> is that account’s home directory. On your first login, look at what is already there. Then make a folder named after yourself.</p>' + code('cd ~\nls -l\nmkdir -p YOURNAME\ncd YOURNAME\npwd') + '<p>Use your own name in capitals, such as <code>DANNY</code> or <code>PURBITA</code>. Anyone running <code>ls</code> can then tell whose work is whose. Keep everything you create inside that folder. That includes scripts, inputs, trajectories, notebooks, environments, and quick tests. This path is what <code>YOUR_WORKDIR</code> means everywhere else in the guide.</p>')
+ step(2, 'Keep the shared home clean', '<p>The top level of home is shared ground. Only two kinds of thing belong there. The first is software installed for the whole lab, such as GROMACS, NAMD, PyMOL, and the Conda installation. The second is one folder per user. Nothing personal belongs at that level.</p><p>Do not move, rename, reorganise, upgrade, or delete anything there. This holds even for files that look like clutter or an old version. An old version is often what somebody’s running job depends on. If something looks wrong, report it rather than fix it.</p>' + note('There is no recycle bin and no undo. <code>rm</code> deletes at once, and home is not promised to be backed up. One <code>rm -rf</code> in the wrong directory can end several projects.', True))
+ step(3, 'Ask the admins before installing software', '<p>Some software is visible to everyone on the account. A new package, a version upgrade, a module change, and a shared environment all fall into that group. Email <a href="mailto:p20230078@hyderabad.bits-pilani.ac.in">Danny</a> and <a href="mailto:p20240001@hyderabad.bits-pilani.ac.in">Deeptanshu</a> first. Do not install into the shared area yourself, and do not upgrade a shared package because your own script wants a newer one. Inside your own Conda environment, in your own folder, manage your packages freely.</p><p>The login message also asks for compilation and package installation to run in an interactive Slurm shell. Anaconda installs are included.</p>' + code('srun --partition=compute --cpus-per-task=4 --mem=8G --time=02:00:00 --pty bash') + '<p>Check the partition name and its current limits with <code>sinfo</code> before you use that line.</p>'))

rules += section('Running your work', step(4, 'Never run your work on the login node', '<p>You land on <code>hpc01</code> when you log in. This is the login node, and it is one shared machine. Every user who is logged in shares it at the same time. Keep it for light work. Editing files, moving small amounts of data, and submitting jobs all belong here.</p><p>The real power sits in the compute and accelerator nodes. You never use those directly. You ask Slurm for them, and Slurm runs your work there for you.</p><p>Running a job on the login node means typing the computation at the prompt instead of submitting it. Your work then runs on the machine everyone else is trying to type on. That is what makes the cluster slow for everybody.</p>'
+ note('<strong>This has already been raised with our lab.</strong> The HPC team has complained that jobs are being run directly on the login node. If you have something running there now, stop it and resubmit it as a job script.', True)
+ table(['This runs on the login node','Do this instead'],[['<code>python train.py</code> typed at the prompt','Put the command in <code>job.sh</code>, then run <code>sbatch job.sh</code>'],['<code>gmx mdrun</code>, <code>./a.out</code>, or any simulation run directly','The same command inside a batch script, launched with <code>srun</code>'],['Anything left running with <code>&amp;</code>, or inside <code>screen</code> or <code>tmux</code>','A submitted job. It already survives you logging out.'],['Compiling, <code>pip install</code>, or <code>conda install</code>','An interactive Slurm shell, as in rule 03'],['A Jupyter kernel started on <code>hpc01</code>','Start it inside an allocation, following the facility’s instructions'],['Compressing or archiving tens of gigabytes','A short batch job']])
+ '<p>Some commands are fine at the prompt. <code>nano</code>, <code>vim</code>, <code>cd</code>, <code>ls</code>, a small <code>cp</code>, <code>sbatch</code>, <code>squeue</code>, <code>sacct</code>, and <code>module avail</code> all belong there. If a command will take more than a moment, or work your data hard, put it in a job.</p><p>To see what is running, and whether it is yours:</p>'
+ code('ps -eo pid,%cpu,%mem,etime,cmd --sort=-%cpu | head -20\npwdx PID')
+ '<p>We share one Linux account, so that list shows other users’ processes next to your own. Identify yours by the command and by <code>pwdx</code>, which prints the working directory. Then stop only that one.</p>'
+ code('kill PID\nkill -9 PID   # only if it ignores the first')
+ note('<code>scancel</code> will not help here. It cancels Slurm jobs, and a login-node process was never submitted as one. Use <code>kill</code> with the process ID. Never use <code>pkill</code>, <code>killall</code>, or <code>kill</code> by user, because on a shared account those stop everybody’s processes.', True)
+ '<p>Then move the work into a batch script and submit it. <a href="jobs.html">Build your job script</a> will write a correct one for you, and <a href="start.html">Your first job</a> walks through submitting it.</p>')
+ step(5, 'Ask only for the resources your job needs', '<p>Whatever you request is reserved for you. It stays reserved whether your program uses it or not. Asking for 64 cores for a four-core job does not make it finish sooner. It leaves 60 cores idle and holds up the users queued behind you. Your own job also waits longer, because the scheduler needs a bigger gap before it can start.</p><p>Over-requesting is the easiest way to slow each other down without meaning to. On a shared account, the limits we reach are shared as well.</p><ul><li><strong>Cores:</strong> only as many as the program can genuinely use. A plain Python or R script uses one. Check that an application is parallel before asking for more.</li><li><strong>Memory:</strong> enough for the peak, with a sensible margin. <code>--mem</code> is host RAM, not GPU memory.</li><li><strong>Walltime:</strong> a realistic estimate with some headroom. Shorter honest requests often start sooner, because they fit into gaps in the schedule.</li><li><strong>GPUs:</strong> only if your build actually uses one. A GPU does nothing for a CPU-only program, and an unused GPU is one another user could have had.</li></ul><p>Measure instead of guessing. When a job finishes, compare what you asked for with what it used. Size the next run from that.</p>'
+ code('seff JOB_ID\nsacct -j JOB_ID --format=JobID,State,Elapsed,Timelimit,AllocCPUS,ReqMem,MaxRSS')
+ '<p>Benchmark something small before a long run. Submit one job before you submit a hundred. Use a job array rather than many separate submissions. Exit interactive allocations as soon as you finish, because an idle <code>--pty</code> shell holds its cores until the walltime expires.</p>'
+ note('Not sure what to put in the script? <a href="jobs.html">Build your job script</a> turns your choices into a readable Slurm script, and explains what each directive reserves. It cannot see live partition limits, so check those with <code>sinfo</code> before you submit.'))
+ step(6, 'Storage is shared, so spend it carefully', '<p>On 15 December 2026 the account’s home had 92 GiB free of the 500 GiB allotted. When home fills, nobody can write to it. Jobs that are already running then fail partway through. Know your own footprint.</p>'
+ code('du -sh ~/YOURNAME\ndu -h --max-depth=1 "$HOME" 2>/dev/null | sort -hr | head\nusertools quota info')
+ '<p>Large datasets and bulk output belong on scratch, where the banner describes no size limit. Scratch is deleted 30 days after a file was last modified, and it is not backed up. Treat it as working space, never as an archive.</p><p>A separate limit applies to the number of files. Thousands of small outputs can exhaust it while using very little space. Nothing on the cluster is a backup, so download whatever you cannot afford to lose. See <a href="files.html">Move files &amp; storage</a>.</p>'))

rules += section('Sharing with other users', step(7, 'Stay out of other users’ folders', '<p>A shared account can read everything inside it. Being able to open something is not permission to open it. Do not browse, copy, edit, or delete anything in another user’s folder without asking first. If you need their data for your own work, ask them for it.</p>')
+ step(8, 'Never stop work that is not yours', '<p><code>squeue --me</code> lists the whole account, so most of what you see belongs to someone else. Confirm that a job is yours before you cancel it. The working directory is the giveaway.</p>' + code('squeue --me --format="%.10i %.24j %.9T %.10M %Z"\nscontrol show job JOB_ID | grep -E \'JobName|WorkDir|SubmitTime\'\nscancel JOB_ID') + '<p>Put your name at the front of every job name, such as <code>danny_md_run1</code>. Other users can then spot their own at a glance.</p>' + note('We are all one Linux account, so blunt commands reach everybody. <code>scancel -u LAB_ACCOUNT</code> cancels the whole lab’s queue. <code>pkill python</code> and <code>killall</code> stop other users’ processes alongside yours. Cancel by job ID, kill by process ID, and never act by user.', True)))

rules += section('Care and common sense', step(9, 'Ask when you are not sure', '<p>Ask before you run a command you do not fully understand. This matters most for <code>rm -rf</code>, <code>chmod -R</code>, <code>chown</code>, <code>mv</code> on a shared path, and any wildcard you have not inspected. The same holds for a line pasted from the internet or from an AI assistant. Ask a labmate, or better, ask the admins. Thirty seconds of asking costs less than a week of lost work.</p><p>When a command takes a pattern, look at what the pattern matches first.</p>' + code('ls -d old_run_*/      # see exactly what matches\nrm -rf old_run_*/     # only once you are sure'))
+ step(10, 'Keep the key safe', '<p>The private key belongs to the account holder. Do not forward it, mail it, or upload it to Drive, WhatsApp, or a repository. Do not log in from a shared or public machine. Keep the laptop that holds it locked. Tell the admins the same day if that laptop is lost or stolen. A new user does not get your copy, because the admins arrange their own access.</p>')
+ step(11, 'Leave the place tidy', '<p>Clear what you no longer need before you finish a project or leave the lab. Move what matters to lab storage. Leave a short README in your folder saying what is where, and which script produced it. Tell the admins so that access can be reviewed.</p>'))

rules += section('Read the message of the day', '<p>The text printed at login is not decoration. It carries the current quota, the current scratch policy, and whatever else the HPC team needs us to know. It also changes. The values below were shown on <strong>15 December 2026</strong>, and are recorded here as an example of what to look for. Read your own.</p>' + table(['What the banner showed','On 15 December 2026','Why it matters to you'],[['Home quota','407.85 GiB used of 500 GiB allotted, leaving 92.15 GiB free','Shared across the whole lab. Your cleanup frees space for everyone.'],['Home file count','116,547 of 1,200,000 inodes used','Many small files can exhaust this before the space runs out.'],['Scratch','No size limit, and 20,000,000 inodes','Where bulk working data belongs.'],['Scratch retention','Deleted 30 days after last modification, under the revised policy','Not an archive. Copy results out before they age out.'],['Parallel jobs','Requested to run on compute or accelerator nodes','Keeps the login node usable for everyone.'],['Compilation and installs','Requested to run in an interactive Slurm shell','Includes Anaconda package installation.'],['Backups','Users asked to keep their own','The cluster is not your backup.']]))

rules += section('Who to ask', table(['If this is your question','Ask'],[['Installing software, upgrading a version, changing a shared environment','<a href="mailto:p20230078@hyderabad.bits-pilani.ac.in">Danny Muzata</a> and <a href="mailto:p20240001@hyderabad.bits-pilani.ac.in">Deeptanshu</a>'],['Something in the shared area looks wrong, or you think you broke something','The admins, straight away. Early is always better.'],['A command you are unsure about, or a job that will not run','A labmate first, then the admins. See <a href="troubleshooting.html">Troubleshooting</a>'],['Access for a new user, or a lost laptop holding the key','The admins, and your supervisor'],['A node is down, a quota looks wrong, or a facility policy is unclear','<a href="mailto:hpc@hyderabad.bits-pilani.ac.in">The HPC team</a>, with your supervisor in the loop']]) + '<p>Nobody minds a question about a shared machine. A silent deletion is another matter.</p>')
add('rules','House rules for a shared account.','We all reach Sharanga through one login. These are the habits that keep it workable.',rules,'Shared account',keywords='house rules etiquette shared account housekeeping policy conduct admins home directory quota scratch cleanup permissions supervisor pi mkdir workdir login node slowing server complaint kill process cores memory walltime over-requesting resource mindful users etiquette')

files = section('Give every project a home', '<p>Work inside your own named folder in the shared account’s home, as set out in the <a href="rules.html">house rules</a>. Keep scripts, inputs, results, and logs in separate folders. Include your name in job names when sharing an account.</p>' + code('cd YOUR_WORKDIR\nmkdir -p my-project/{inputs,scripts,results,logs}\npwd\nls -lh') + '<p>The brace syntax above is for Bash. For reproducibility, save your batch script, software versions, random seeds, and input parameters alongside each run.</p>')
files += section('Upload: laptop → HPC', '<p>Run file-transfer commands on your <strong>laptop</strong>. Replace the example source path, username, key path, and remote directory.</p>' + code('scp -i ~/.ssh/sharanga -r ./inputs YOUR_USERNAME@hpc.bits-hyderabad.ac.in:YOUR_WORKDIR/my-project/','On your laptop · macOS / Linux / OpenSSH') + code('pscp -i "C:\\Keys\\approved-key.ppk" "C:\\Research\\md_prod.sh" YOUR_USERNAME@hpc.bits-hyderabad.ac.in:YOUR_WORKDIR/my-project/scripts/','On your laptop · Windows cmd / PuTTY PSCP'))
files += section('Download: HPC → laptop', '<p>The remote source comes first; the local destination comes second. The trailing <code>.</code> means your current local folder.</p>' + code('scp -i ~/.ssh/sharanga YOUR_USERNAME@hpc.bits-hyderabad.ac.in:YOUR_WORKDIR/my-project/results/md.log .','On your laptop · macOS / Linux / OpenSSH') + code('pscp -i "C:\\Keys\\approved-key.ppk" YOUR_USERNAME@hpc.bits-hyderabad.ac.in:YOUR_WORKDIR/my-project/results/md.log "D:\\Research\\md.log"','On your laptop · Windows cmd / PuTTY PSCP') + note('The second PSCP example in the supplied lab PDF is a <strong>download</strong>, despite its upload label. Always read source → destination before starting a transfer.'))
files += section('Large transfers and graphical tools', '<p>For a resumable transfer on macOS/Linux (where rsync is installed on both ends), use the SSH alias configured in <a href="access.html">Get connected</a>. The trailing slash on <code>results/</code> copies its contents.</p>' + code('rsync -avP sharanga:YOUR_WORKDIR/my-project/results/ ./results/','On your laptop · macOS / Linux') + '<p>For a graphical workflow, use an SFTP client such as WinSCP. Set the host to <code>hpc.bits-hyderabad.ac.in</code>, port 22, your approved username, and the matching private key. Confirm source and destination before dragging files.</p>')
files += section('Home is limited. Scratch is temporary.', table(['Location','Use it for','Keep in mind'],[['<code>$HOME</code>','Scripts, configuration, and small essential files','The official storage page describes a 40 GiB quota; the lab account’s login banner showed 500 GiB allotted on 15 December 2026, shared by everyone on it. Read your own banner.'],['<code>$SCRATCH</code>','Temporary simulation output and large working data','The login banner describes deletion 30 days after last modification, under a revised policy, with no scratch backups. Older documents say 15 days. Archive results elsewhere either way.']]) + code('usertools quota info\nprintf \'%s\\n\' "$SCRATCH"\ndu -h --max-depth=1 "$HOME" 2>/dev/null | sort -hr') + note('Do not treat scratch as an archive. Check your actual quota and retention policy with the HPC team. Back up important trajectories, checkpoints, and results to lab-approved storage.',True) + '<p><a href="https://sharanga.hpc.bits-hyderabad.ac.in/docs/faq/storage/">Official storage policy</a> · To inspect a scratch file, use <code>stat FILE</code> and, where available, <code>usertools file access FILE</code>.</p>')
add('files','Move your research.','A tidy workspace, transfers in both directions, and results that survive your run.',files,keywords='scp pscp rsync sftp files storage scratch quota windows upload download backup')

resources = section('One cluster, different kinds of work', '<div class="split"><div class="panel"><p class="eyebrow">CPU</p><h3>Analysis &amp; parallel simulation</h3><p>Use CPU resources for preprocessing, numerical work, and applications that scale across CPU cores. More allocated cores help only when your program uses them.</p></div><div class="panel"><p class="eyebrow">GPU</p><h3>Acceleration, when your code supports it</h3><p>Use GPU resources for GPU-enabled molecular dynamics and machine learning. Host RAM (<code>--mem</code>) is separate from GPU memory.</p></div></div>')
resources += section('Ask the cluster what is available', code('sinfo\nsinfo -o "%P %a %l %D %G"\nsinfo -N -o "%N %P %t %C %m %G"\nscontrol show partition') + '<p><code>%P</code> is the partition, <code>%l</code> its time limit, <code>%G</code> configured generic resources, and <code>%C</code> allocated/idle/other/total CPU counts. A configured GPU count is not a count of free GPUs.</p><p>To inspect a candidate partition, run <code>scontrol show partition PARTITION_NAME</code>. Free hardware does not guarantee immediate scheduling: priority, reservations, account access, and QOS limits still apply.</p>')
resources += section('Which partition, and for how long', '<p>Partition names, their walltime limits, and the number of nodes behind each one are listed on <a href="jobs.html">Put your work in motion</a>, read from <code>sinfo</code> on 19 December 2026. They live beside the script builder, because that is where you choose one. Older lab documents name a generic <code>gpu</code> partition, which no longer matches the cluster.</p><p>Access is a separate question from existence. A partition appearing in <code>sinfo</code> does not mean this account may use it, and the CSIS partition is restricted to that group. Confirm your own access before you plan around a particular node type.</p>')
resources += section('Choose deliberately', '<ol><li>Match the partition to the application’s actual CPU/GPU support.</li><li>Start with a small benchmark inside a Slurm allocation.</li><li>Check the current partition and account limits with the HPC team.</li><li>Request explicit CPU, memory, and time values in your script.</li><li>Review completed-job usage before scaling up.</li></ol><p>Run <code>nvidia-smi</code> inside your GPU allocation to inspect assigned GPUs. Seeing an idle node does not authorize running directly on it.</p><a class="button" href="jobs.html">Build a script →</a>')
add('resources','Find your compute.','Understand what your workload needs, then check the cluster’s current settings.',resources,keywords='cpu gpu h100 h200 a100 v100 partitions sinfo cores resources qos memory')

software = section('Discover before you install', '<p>Sharanga provides environment modules and Spack for centrally installed software. Use the installed names and versions shown on the cluster; historical versions in the PDF are examples.</p>' + code('module avail\nmodule list\nmodule spider gromacs\nmodule spider cuda') + '<p><code>module spider</code> is available with Lmod; if your module implementation lacks it, use <code>module avail</code> and <code>module help MODULE_NAME</code>.</p>')
software += section('Load a consistent software stack', code('module show MODULE_NAME\nmodule load MODULE_NAME\nmodule list') + '<p>Replace <code>MODULE_NAME</code> with the exact entry from <code>module avail</code>. Load the same compiler/MPI stack used to build an application. Add these setup lines to the batch script so it works independently of your interactive shell.</p>' + code('spack find\nspack find --loaded') + '<p>Where Spack is configured, inspect available packages and use <code>spack load PACKAGE_SPEC</code> with the package/version/compiler you actually need. Avoid mixing unrelated module and Spack stacks.</p>')
software += section('Python and Conda', '<p>First check the facility’s <a href="https://sharanga.hpc.bits-hyderabad.ac.in/docs/faq/software/anaconda/">software documentation</a> or ask the HPC team for its current Anaconda module. In a batch script, explicitly initialize Conda rather than relying on an interactive-only <code>.bashrc</code>.</p>' + code('# Replace this path with your confirmed Conda installation.\nsource /path/to/conda/etc/profile.d/conda.sh\nconda activate esb-research\npython --version\nconda list','Example setup · edit before use') + '<p>Environment creation, installations, and heavy dependency solving should follow facility policy. Run scientific workloads through Slurm. Save a reproducible environment description with the project.</p>' + code('conda env export --from-history > environment.yml\npython -m pip freeze > requirements.txt','Inside the intended environment'))
software += section('For molecular dynamics', '<p>Identify whether the installed GROMACS build uses thread-MPI (<code>gmx</code>) or external MPI (<code>gmx_mpi</code>), and whether it supports GPUs. The builder includes a <strong>single-task, CPU GROMACS example</strong>; it does not assume a particular GPU-enabled build.</p>' + code('gmx --version\n# Or, for an external-MPI installation:\ngmx_mpi --version','On HPC · after loading your confirmed module') + '<p>Match ranks and threads to the application build. A GPU allocation alone does not enable acceleration in a CPU-only executable. Check the application log to confirm GPU use.</p>'
+ note('The lab\u2019s own GROMACS workflow has its own pages. <a href="prepare.html">Build your system</a> covers structure preparation and ligand parameterisation, <a href="equilibrate.html">Equilibrate, then launch</a> covers the <code>.mdp</code> files and the run input, and <a href="analysis.html">Read the trajectory</a> covers the analysis. Preparation runs on your laptop, so the Ubuntu GROMACS package is enough for it.'))
software += section('Record what made the result', '<p>Keep the code revision, input checksums, software versions, environment file, Slurm script, random seeds, and job ID with each run. Preserve checkpoints using the application’s supported mechanism.</p>')
add('software','Set up your tools.','Make the environment explicit, repeatable, and appropriate for your application.',software,keywords='modules spack conda python gromacs cuda mpi environment software reproducibility')

jobs = note('The builder opens on the lab\u2019s GROMACS GPU job, with the partition, cores, memory, walltime, module loads and <code>mdrun</code> line already filled in from our own protocols. Change what your run needs and the script rewrites itself. It checks structure, resource values, and the walltime against the partition limits read from <code>sinfo</code> on 19 December 2026. <strong>It cannot see live limits, your account\u2019s permissions, or whether your command will run.</strong> Confirm those on Sharanga.')
jobs += '''<noscript><p class="noscript">The interactive builder needs JavaScript. Use the complete batch example in <a href="start.html">Your first job</a> without JavaScript.</p></noscript>
<div class="builder-layout"><section class="panel"><h2>Plan your run</h2><form id="job-form" class="builder-form">
<label class="wide">Workload<select id="preset"><option value="gromacs_md">GROMACS production MD · GPU</option><option value="gromacs">GROMACS · CPU / thread-MPI</option><option value="hello">Hello / scheduler smoke test</option><option value="python">Python analysis · CPU</option><option value="gpu">Python training · GPU</option><option value="mpi">MPI executable · CPU</option></select><small>Opens on the lab's GROMACS GPU run. The same script serves apo and holo systems.</small></label>
<label class="wide">Job name<input id="job-name" value="yourname_md" required maxlength="64" pattern="[A-Za-z0-9_-]+"><small>Start it with your own name, so the shared queue stays readable.</small></label>
<label class="wide">Partition<select id="partition" required><option value="">Choose a partition…</option><option value="compute">compute · CPU · no time limit · 22 nodes</option><option value="big_compute">big_compute · CPU · 5 days · 18 nodes</option><option value="big_compute_amd_9655">big_compute_amd_9655 · CPU · AMD · 5 days · 6 nodes</option><option value="gpu_v100_1">gpu_v100_1 · GPU · no time limit · 1 node</option><option value="gpu_v100_2" selected>gpu_v100_2 · GPU · 3 days · 3 nodes</option><option value="gpu_a100_8">gpu_a100_8 · GPU · 5 days · 1 node</option><option value="gpu_h100_4">gpu_h100_4 · GPU · 4 days · 2 nodes</option><option value="gpu_h200_8">gpu_h200_8 · GPU · 2 days · 1 node</option><option value="gpu_rtx_pro_6000_6_csis_hyd">gpu_rtx_pro_6000_6_csis_hyd · GPU · CSIS only · 2 days · 1 node</option></select><small id="partition-hint">Read from sinfo on 19 December 2026. Confirm your own access.</small></label>
<label>Tasks / MPI ranks<input id="tasks" type="number" min="1" max="192" step="1" value="1" required></label>
<label>CPU cores per task<input id="cpus" type="number" min="1" max="192" step="1" value="8" required><small>Becomes OMP_NUM_THREADS.</small></label>
<label>Total host RAM (GiB)<input id="memory" type="number" min="1" max="4096" step="1" value="4" required><small>Not GPU memory. Our MD runs use 4 to 8.</small></label>
<label>Walltime (HH:MM:SS)<input id="walltime" value="72:00:00" required pattern="[0-9]{1,3}:[0-5][0-9]:[0-5][0-9]"><small>72:00:00 is three days. Checked against the partition limit.</small></label>
<label class="wide">GPU cards to reserve<input id="gpus" type="number" min="0" max="8" step="1" value="1" required><small>Written into the script as --gres=gpu:N. Use 0 for a CPU-only job. One GROMACS mdrun uses one card, so our MD runs use 1.</small></label>
<label>Email me<select id="mail-type"><option value="">Never</option><option value="END,FAIL">When it ends or fails</option><option value="ALL">Every state change</option></select><small>Adds --mail-type.</small></label>
<label>Your email address<input id="mail-user" type="email" placeholder="pXXXXXXXX@hyderabad.bits-pilani.ac.in" maxlength="100" autocomplete="off"><small>Your own address, not the account holder’s.</small></label>
<label class="wide">Working directory<input id="workdir" value="." required><small>A literal absolute path, or . for the submission directory. Shell variables are not expanded.</small></label>
<label class="wide">Environment setup<textarea id="setup" rows="4" spellcheck="false" placeholder="module load YOUR_CONFIRMED_MODULE">module purge
module load cuda-12.1.0-gcc-11.2.0-s5o57xp
source /path/to/gromacs-2024.5/bin/GMXRC</textarea><small>From the lab protocols. Replace the GMXRC path with the lab’s own, and confirm the module name with module avail.</small></label>
<label class="wide">Application command<textarea id="command" rows="3" required spellcheck="false">gmx mdrun -deffnm md -cpi md.cpt -ntomp "$OMP_NUM_THREADS" -pin on -nb gpu -pme gpu -cpt 10 -maxh 70 -v</textarea><small>The builder prefixes this with srun. Keep -maxh below the walltime, so GROMACS writes a final checkpoint before Slurm kills it.</small></label>
</form></section><section class="builder-output" aria-labelledby="script-heading"><div class="section-heading"><h2 id="script-heading">Your batch script</h2><small>job.sh</small></div>
<div class="terminal"><div class="terminal-bar"><span>bash / Slurm</span><button type="button" class="copy" id="copy-script">Copy script</button></div><pre id="script-output" tabindex="0" aria-label="Generated job script"></pre></div>
<div id="builder-errors" class="form-errors" role="status"></div><div class="hero-actions"><button class="button" type="button" id="download-script">Download job.sh ↓</button></div><p class="validation" id="builder-status"></p></section></div>
'''
jobs += section('Partitions, and the walltime each one allows', '<p>The partition you choose sets the hardware and the longest job it will accept. Ask for more time than the limit and the job is rejected, or sits pending. The table below was read from <code>sinfo</code> on <strong>19 December 2026</strong>. Treat it as a starting point and check the live output yourself.</p>' + code('sinfo\nscontrol show partition PARTITION_NAME') + table(['Partition','Longest job','Nodes seen','Use it for'],[['<code>compute</code>','No limit set','22','General CPU work.'],['<code>big_compute</code>','5 days','18','Large parallel CPU jobs. This is the default partition.'],['<code>big_compute_amd_9655</code>','5 days','6','Large parallel CPU jobs on the AMD nodes.'],['<code>gpu_v100_1</code>','No limit set','1','A single V100 GPU.'],['<code>gpu_v100_2</code>','3 days','3','V100 GPUs.'],['<code>gpu_a100_8</code>','5 days','1','A100 GPUs.'],['<code>gpu_h100_4</code>','4 days','2','H100 GPUs.'],['<code>gpu_h200_8</code>','2 days','1','H200 GPUs.'],['<code>gpu_rtx_pro_6000_6_csis_hyd</code>','2 days','1','CSIS group only. Do not assume lab access.']]) + '<p><code>sinfo</code> marks the default partition with an asterisk, and on 19 December 2026 that was <code>big_compute</code>. A script with no <code>--partition</code> line lands there, which is rarely what you intended. Name the partition every time.</p><p>The STATE column describes each group of nodes. <code>idle</code> is free, <code>mix</code> is partly in use, <code>alloc</code> is fully in use, <code>drain</code> is not accepting new work, and <code>plnd</code> is being held for a job the scheduler has already planned. A trailing symbol marks a further condition, which <code>scontrol show node NODENAME</code> will explain. Idle hardware does not guarantee a quick start, because priority and account limits still apply.</p>'
+ note('<p>The partition limit is not the only cap. On 19 December 2026 a job on <code>gpu_h100_4</code> asking for 8 CPU cores sat in the queue with the reason <code>QOSMaxCpuPerJobLimit</code>. The partition would have taken the request, but the QOS attached to the account would not. Read the reason before you assume the cluster is simply busy.</p>' + code('squeue --me --format="%.10i %.14P %.10T %.24r"\nsacctmgr show qos format=Name,MaxTRESPerJob%40,MaxWall'), True))

jobs += section('Submit deliberately', '<p>Save the script on HPC in the project directory. Inspect it, verify that the software and inputs exist, then check the request and submit.</p>' + code('sbatch --test-only job.sh\nsbatch job.sh\nsqueue --me') + '<p>Successful submission gives you a job ID. It does not mean the job has started. Logs appear when it runs. <a href="monitor.html">Learn to follow the job →</a></p>')
jobs += section('Know what you requested', table(['Directive','What it means'],[['<code>--ntasks</code>','Independent tasks / MPI ranks. A plain Python script usually uses one.'],['<code>--cpus-per-task</code>','CPU cores reserved for each task; not an instruction to automatically parallelize your program.'],['<code>--mem</code>','Host memory per node; this builder uses one node. This is not GPU VRAM.'],['<code>--gres=gpu:N</code>','GPU count for the allocation. Only emitted when GPU count is greater than zero.'],['<code>--time</code>','Walltime limit. Save checkpoints before the job reaches it.'],['<code>%x</code> / <code>%j</code>','Slurm expands these into the job name and job ID in log filenames.']]) + '<p>Everything you request here is reserved for you whether your program uses it or not, so ask for what the job needs rather than the largest number the partition allows. See <a href="rules.html">House rules</a> on sizing a request, and never run the command on the login node instead of submitting it.</p>')
# The lab's own production job script, reproduced from the GROMACS protocol
# documents. Only the GMXRC path is changed, because the original names the
# shared account's home directory. Written once here, then both embedded in the
# page and written to hpc/assets/md_job.sh, so the two can never drift apart.
MD_JOB = """#!/bin/bash
#SBATCH -J Complex_500ns
#SBATCH -p gpu_v100_2
#SBATCH --gres=gpu:1
#SBATCH -N 1
#SBATCH --ntasks=1
#SBATCH --cpus-per-task=8
#SBATCH --mem=8G
#SBATCH -t 3-00:00:00
#SBATCH -o slurm.%j.out
#SBATCH -e slurm.%j.err
#SBATCH --mail-type=END,FAIL
#SBATCH --mail-user=YOUR_EMAIL

set -e

module purge
module load cuda-12.1.0-gcc-11.2.0-s5o57xp
source /path/to/gromacs-2024.5/bin/GMXRC

export OMP_NUM_THREADS=$SLURM_CPUS_PER_TASK
cd "$SLURM_SUBMIT_DIR"

echo "Job started: $(date)"
echo "Node: $(hostname)"
echo "GROMACS version:"
gmx --version

# Run with GPU acceleration for nonbonded interactions and PME.
# Stop before the 72-hour scheduler limit to allow checkpointing.
srun gmx mdrun \\
    -deffnm md \\
    -cpi md.cpt \\
    -ntomp "$OMP_NUM_THREADS" \\
    -pin on \\
    -nb gpu \\
    -pme gpu \\
    -cpt 10 \\
    -maxh 70 \\
    -v

echo "Job ended: $(date)"
"""

jobs += section('The lab\u2019s GROMACS job script', '<p>This is the script our protocols use, for a 500 ns production run on one GPU. It assumes <code>md.tpr</code> is already in the directory, built as <a href="equilibrate.html">Equilibrate, then launch</a> describes. Apo or holo, it is the same script.</p>'
+ '<p>Write it on the cluster, in the project directory.</p>'
+ code('nano md_Protein_Name.sh')
+ code(MD_JOB, 'md_Protein_Name.sh · save on HPC')
+ '<div class="hero-actions"><a class="button" href="assets/md_job.sh" download="md_job.sh">Download the script \u2193</a><a class="button secondary" href="equilibrate.html">Where md.tpr comes from \u2192</a></div>'
+ '<p>In nano, <kbd>Ctrl</kbd>+<kbd>O</kbd> writes the file, <kbd>Enter</kbd> confirms the name, and <kbd>Ctrl</kbd>+<kbd>X</kbd> exits. The only part you edit is the header.</p>'
+ table(['Header line','What it sets','What to check'],[
    ['<code>-J Complex_500ns</code>','The job name, and <code>%x</code> in any log filename.','Start it with your own name, so the shared queue stays readable.'],
    ['<code>-p gpu_v100_2</code>','The partition.','It must exist in <code>sinfo</code>, and your walltime must fit its limit.'],
    ['<code>--gres=gpu:1</code>','One GPU card for the job.','Useful only if the GROMACS build is GPU enabled.'],
    ['<code>-N 1</code> and <code>--ntasks=1</code>','One node, one task.','Thread-MPI GROMACS wants a single task. Give it cores, not ranks.'],
    ['<code>--cpus-per-task=8</code>','Cores for that task, which become <code>OMP_NUM_THREADS</code>.','A QOS cap can reject this even where the partition would accept it.'],
    ['<code>--mem=8G</code>','Host RAM.','Not GPU memory. GPU memory comes with the card.'],
    ['<code>-t 3-00:00:00</code>','Walltime, as D-HH:MM:SS.','Three days. Change <code>-maxh</code> whenever you change this.'],
    ['<code>-o</code> and <code>-e</code>','Where output and errors are written.','<code>%j</code> expands to the job ID.'],
    ['<code>--mail-user=YOUR_EMAIL</code>','Who is emailed when the job ends or fails.','Your own address, not the account holder\u2019s.'],
    ['<code>source .../GMXRC</code>','The GROMACS build this run uses.','Replace the placeholder with the lab path. Ask the admins for it.'],
    ['<code>module load cuda-...</code>','The CUDA toolkit.','Confirm the exact module name with <code>module avail</code>.']])
+ note('<p>The walltime is three days, but <code>-maxh 70</code> makes <code>mdrun</code> stop at 70 hours and write a final checkpoint. If the run has not finished, submit the same script again. <code>-cpi md.cpt</code> picks it up from there.</p><p>Those two numbers have to move together. Raise <code>-t</code> without raising <code>-maxh</code> and you waste the extra time. Raise <code>-maxh</code> without raising <code>-t</code> and Slurm kills <code>mdrun</code> mid-write, losing the tail of the run.</p>', True))

jobs += section('Check the quota, then submit', '<p>Home is shared across the whole lab, and a 500 ns trajectory is not small. Keep at least 20 GB free for the trajectory and its checkpoints. The allotment was 500 GiB on 15 December 2026, so read the total on the last line and subtract.</p>'
+ code('''# What the shared home is already using
du -h --max-depth=1 "$HOME" 2>/dev/null | sort -h

# Submit
sbatch md_Protein_Name.sh

# And again, once the run has started writing
du -h --max-depth=1 "$HOME" 2>/dev/null | sort -h''')
+ '<p><code>sbatch</code> returns a job ID. That means the scheduler accepted the request, not that the job has started. See <a href="monitor.html">Watch. Learn. Improve.</a> for following it, and <a href="rules.html">House rules</a> on storage.</p>')

jobs += section('Follow it, and pick it up again', code('''squeue --me
scontrol show job JOB_ID | grep -E \'JobName|WorkDir|Reason\'
sinfo -N -l | grep gpu''')
+ '<p>A job stuck at <code>PD</code> is not always just busy. Read the reason in brackets. <code>QOSMaxCpuPerJobLimit</code> means the request itself is outside a cap, and waiting will never clear it. See <a href="troubleshooting.html">Get unstuck</a>.</p>'
+ '<p>When it leaves the queue, check what it actually did.</p>'
+ code('''tail -20 md.log
tail -50 slurm.JOB_ID.out
tail -50 slurm.JOB_ID.err
ls -lh md.xtc''')
+ '<p><code>Finished mdrun</code> in <code>md.log</code> is the only line that confirms the simulation completed. The <code>.err</code> file should be empty. A Slurm state of <code>COMPLETED</code> says the shell exited, nothing more.</p>'
+ '<p>If it stopped at 70 hours instead, resubmit the same script unchanged. Then copy the results home and analyse them, as <a href="analysis.html">Read the trajectory</a> sets out.</p>')

add('jobs','Put your work in motion.','Build a readable Slurm script for your next experiment.',jobs,'Tools',keywords='script builder generator slurm sbatch gromacs mpi python training download partitions walltime gpu h100 h200 a100 v100 qos mail notification production checkpoint resume maxh apo holo nano quota squeue job script md_job.sh')

monitor = section('Find your job in the queue', code('squeue --me\nsqueue --me --format="%.18i %.24j %.10T %.10M %.30R"') + '<p>On a shared account, this includes labmates’ jobs. Identify your run by job ID and the name you put in the script.</p>' + table(['State','Meaning','Next step'],[['<code>PD / PENDING</code>','Waiting for scheduling','Read the reason; pending does not necessarily mean broken.'],['<code>R / RUNNING</code>','Resources allocated; job running','Inspect application output and checkpoints.'],['<code>CG / COMPLETING</code>','Work is finishing / cleaning up','Wait for completion; then inspect accounting.']]))
monitor += section('Read the reason, then the logs', code('scontrol show job JOB_ID\nsqueue --start -j JOB_ID\ntail -f yourname_job_JOB_ID.out\ntail -n 80 yourname_job_JOB_ID.err') + '<p>Replace the log filenames with those generated by your job. <strong>Ctrl+C stops watching tail; it does not stop the batch job.</strong> Start-time estimates can change. See <a href="troubleshooting.html">Troubleshooting</a> for pending reasons and common errors.</p>')
monitor += section('When a job disappears', '<p>A finished job leaves <code>squeue</code>. Use accounting to see its state, exit code, run time, and memory usage.</p>' + code('sacct -j JOB_ID --format=JobID,JobName,State,ExitCode,Elapsed,MaxRSS\nseff JOB_ID') + '<p>If <code>seff</code> is unavailable, use <code>sacct</code>. Memory usage may appear on the <code>.batch</code> or other step row. A scheduler state of COMPLETED means the script exited successfully; inspect scientific outputs to verify that the experiment succeeded.</p>')
monitor += section('Stop only the intended job', code('scontrol show job JOB_ID | grep -E \'JobName|WorkDir\'\nscancel JOB_ID') + note('Confirm the job is yours before cancelling it — the working directory tells you. On a shared account, cancelling by username stops the entire lab’s queue. See the <a href="rules.html">house rules</a>.',True))
monitor += section('Make the next run better', '<p>Compare requested resources to actual usage. Adjust CPU count, memory headroom, and walltime using a representative benchmark. Save checkpoints and test the application’s resume procedure before long runs. Download important results and record the final job ID with your experiment.</p>')
add('monitor','Watch. Learn. Improve.','Understand the queue, follow your logs, and close the loop on every run.',monitor,keywords='squeue scancel sacct seff tail logs job status pending running completed checkpoint')

# ---------------------------------------------------------------------------
# Molecular dynamics. Built from the lab's two GROMACS protocol documents of
# December 2026: an apo protein run on AMBER99SB-ILDN with TIP3P, and a
# protein-ligand complex on CHARMM36 (Feb 2026) with CGenFF 5.0 and SPC/E.
# The account username, its absolute GROMACS path, and the name of the student
# the documents were written for are replaced by placeholders throughout.
# Where the guide departs from those documents, the departure is marked.
# ---------------------------------------------------------------------------
MD_REF = 'https://manual.gromacs.org/current/user-guide/mdp-options.html'

prepare = section('Two tracks, one destination', '<p>Every simulation in the lab begins with a structure and ends at one binary file, <code>md.tpr</code>. What happens in between depends on what is in the box. An apo protein needs a protein topology and nothing else. A protein&ndash;ligand complex needs a parameterised ligand as well, and the ligand is where the work goes.</p><p>Both tracks meet again at the same three files: a topology, a solvated and neutral structure, and the groups the thermostat will use. From that point on the pipeline is identical, so this page splits only where it has to.</p>'
+ table(['Stage','Runs where','Why there'],[['Structure repair, parameterisation, box building','Your laptop','Interactive, and small. These tools finish in seconds.'],['Minimisation and equilibration','Either','Short enough for a laptop. Submit it to Slurm when the box is large.'],['Production MD','Sharanga, through Slurm','Days of GPU time. Never on the login node.'],['Trajectory analysis','Your laptop','Needs the trajectory and <code>md.tpr</code> side by side.']])
+ note('Install software on your own machine, not into the shared account. The <a href="rules.html">house rules</a> explain why, and what to do if you need something installed on the cluster.'))

prepare += section('Choose the force field first', '<p>This is the one decision everything else follows from. The force field fixes the water model, and it fixes every cutoff in every <code>.mdp</code> file you will write. The lab runs two combinations.</p>'
+ table(['','Apo protein','Protein&ndash;ligand complex'],[['Force field','AMBER99SB-ILDN','CHARMM36 (Feb 2026) with CGenFF 5.0'],['Water model','TIP3P','SPC/E'],['<code>rcoulomb</code>, <code>rvdw</code>','1.0 nm','1.2 nm'],['Van der Waals treatment','<code>vdw-modifier = Potential-shift-Verlet</code>','<code>vdwtype = cutoff</code> with <code>vdw-modifier = force-switch</code> and <code>rvdw-switch = 1.0</code>'],['Dispersion correction','<code>DispCorr = EnerPres</code> in production','<code>DispCorr = no</code>'],['Ligand parameters','None needed','Generated by the CGenFF server, then cleaned into <code>unk.itp</code>']])
+ note('These cutoffs arrive with the force field. They are not a matter of taste. CHARMM36 was parameterised with the force-switch treatment and no dispersion correction, and AMBER99SB-ILDN was not. Copy the nonbonded block from one track into the other and the energetics change quietly, with no error anywhere.', True))

prepare += section('Set up the local toolchain', '<p>Run this once. The virtual environment keeps PDBFixer and OpenMM away from the system Python, where an upgrade can break them.</p>'
+ code('''sudo apt update && sudo apt upgrade -y
sudo apt install -y gromacs gromacs-data perl python3-pip python3-venv python3-full
sudo apt install -y python3-matplotlib python3-numpy

python3 -m venv ~/md_env
source ~/md_env/bin/activate
pip install --upgrade pip
pip install openmm pdbfixer
python -c "import openmm; print(openmm.__version__)"

source /usr/share/gromacs/bin/GMXRC
gmx --version''', 'On your laptop · Ubuntu or WSL, once')
+ '<p>The Ubuntu GROMACS package is fine for preparation. It is usually a CPU build, and it is not the build your production run uses. Check the cluster\u2019s own version with <code>gmx --version</code> there before you rely on a feature. See <a href="software.html">Set up your tools</a>.</p>')

apo = '<h2>Apo protein: from PDB to topology</h2>'
apo += step(1, 'Look at the structure before you trust it', '<p>A deposited structure is an experimental result, not a ready input. Find out what is in it, and what is missing from it, before anything else touches the file.</p>'
+ code('''head -50 protein.pdb
grep -c '^ATOM' protein.pdb
grep '^HETATM' protein.pdb
grep '^REMARK 465' protein.pdb | head -30
grep '^REMARK   2' protein.pdb''', 'On your laptop · in the project folder')
+ '<p><code>HETATM</code> lines are ligands, ions and crystallographic water. Decide what each one is for before you delete any of it. <code>REMARK 465</code> lists the residues the crystallographer could not see, and <code>REMARK 2</code> carries the resolution.</p>'
+ note('The lab protocol greps for lines beginning <code>MISSING</code>. No such record exists in the PDB format, so that command always returns nothing, which reads like good news. Missing residues live in <code>REMARK 465</code>, as above.', True))
apo += step(2, 'Rebuild what the crystal could not see', '<p>PDBFixer adds back side-chain atoms that are absent from the deposited coordinates. Read what it reports before you accept it.</p>'
+ code('''python3 - <<'EOF'
from pdbfixer import PDBFixer
from openmm.app import PDBFile

fixer = PDBFixer(filename='protein.pdb')
fixer.findMissingResidues()
fixer.findMissingAtoms()
print('Missing residues:', fixer.missingResidues)
print('Missing atoms:', fixer.missingAtoms)
fixer.addMissingAtoms()
fixer.removeHeterogens(True)        # True keeps crystallographic water
with open('protein_fixed.pdb', 'w') as out:
    PDBFile.writeFile(fixer.topology, fixer.positions, out)
print('Wrote protein_fixed.pdb')
EOF''', 'On your laptop · inside md_env')
+ '<p>Rebuilding a side chain is a repair. Rebuilding a whole loop is a modelling choice, and it belongs in your methods section. The two printed lines above tell you which of the two you are about to do.</p>'
+ '<p><code>removeHeterogens(True)</code> strips ligands and ions and keeps water. Hydrogens are not added here, and they do not need to be, because <code>pdb2gmx</code> rebuilds every one of them in step 5.</p>')
apo += step(3, 'Keep only the records pdb2gmx needs', code('''grep -E '^(ATOM|TER|END)' protein_fixed.pdb > clean.pdb
grep -c '^ATOM' clean.pdb
grep -c '^TER' clean.pdb''')
+ '<p>Compare the atom count with the one from step 1. It should have risen, by the atoms PDBFixer added, and fallen by the heteroatoms you meant to drop. A number you cannot account for means something went wrong, and now is when it is cheap to find. Each <code>TER</code> marks the end of one chain.</p>')
apo += step(4, 'Take the chain you actually study', '<p>Many structures hold several copies of the same protein. If you study one, keep one.</p>'
+ code('''awk 'substr($0,1,4)=="ATOM" && substr($0,22,1)=="A" || substr($0,1,3)=="TER"' clean.pdb > protein_A.pdb
grep -c '^ATOM' protein_A.pdb''')
+ note('The lab protocol splits each line into whitespace-separated fields and tests <code>$5=="A"</code>. That holds until two columns run together. A four-character atom name, a residue number of 1000 or more, or a negative coordinate shifts every field after it, and atoms then vanish without a word. The chain identifier sits in column 22 of every valid PDB line, so read it by position, as above.', True))
apo += step(5, 'Build the topology', code('''gmx pdb2gmx -f protein_A.pdb -o processed.gro -water tip3p -ff amber99sb-ildn -ignh
head -2 processed.gro''')
+ '<p><code>-ignh</code> discards the hydrogens in the file and rebuilds them under the force field\u2019s own naming. That is why the atom count on line 2 is larger than the count you just measured.</p>'
+ '<p>Write down the total charge <code>pdb2gmx</code> prints. You will check it against the ions you add. The command also writes <code>posre.itp</code>, the protein position restraints, and <code>topol.top</code> already includes it.</p>')

holo = '<h2>Protein&ndash;ligand complex: parameterise, then assemble</h2>'
holo += step(1, 'Fetch the force field', code('''wget "https://mackerell.umaryland.edu/download.php?filename=CHARMM_ff_params_files/charmm36-feb2026_cgenff-5.0.ff.tgz" -O charmm36-feb2026_cgenff-5.0.ff.tgz
tar -xzvf charmm36-feb2026_cgenff-5.0.ff.tgz
ls -d charmm36*''')
+ '<p>The folder <code>charmm36-feb2026_cgenff-5.0.ff</code> has to sit in the working directory, because <code>topol.top</code> will include it by relative path.</p>'
+ '<p>You also need <code>sort_mol2_bonds.pl</code> for step 4. The lab protocol downloads it from a third-party GitHub mirror. Read any script before you run it, and prefer a copy that came with your own force-field download if there is one.</p>')
holo += step(2, 'Split the complex', '<p>Check the ligand\u2019s residue name in PyMOL first. <code>UNK</code>, <code>UNL</code> and <code>LIG</code> are all common. This guide uses <code>UNK</code> throughout, so replace it everywhere if yours differs.</p>'
+ code('''grep '^HETATM' complex.pdb | grep UNK > ligand.pdb
grep -c . ligand.pdb''')
+ '<p>Compare that count with the atom count PyMOL shows for the ligand. A bare <code>grep UNK</code> over the whole file also matches any other line carrying those three letters, which is the kind of error that only surfaces much later.</p>'
+ '<p>Then build the receptor. Open <code>complex.pdb</code> in UCSF Chimera or a text editor, delete the ligand residue, and save the protein alone as <code>receptor.pdb</code>.</p>')
holo += step(3, 'Add hydrogens, then save as Mol2', '<p>Open <code>ligand.pdb</code> in Avogadro. Choose <strong>Build &rarr; Add Hydrogens</strong>, then <strong>File &rarr; Save As &rarr; SYBYL Mol2</strong>, and save it as <code>ligand.mol2</code>.</p><p>Crystal structures almost never carry ligand hydrogens, and CGenFF needs every one of them. Check the protonation state you have been given is the one you want at your pH, because Avogadro will not ask.</p>')
holo += step(4, 'Sort the bonds, then unify the residue label', code('''perl sort_mol2_bonds.pl ligand.mol2 ligand_fix.mol2
sed -i -E 's/0[[:space:]]+UNK0/1 UNK/g; s/1[[:space:]]+GLU1/1 UNK/g' ligand_fix.mol2
grep -n 'UNK' ligand_fix.mol2 | head''')
+ '<p>Avogadro does not write the bond list in the order CGenFF expects, and the Perl script reorders it. It prints the atom and bond counts as it goes, so note both.</p>'
+ '<p>The <code>sed</code> line fixes a separate problem. A ligand with a glutamate-like tail, as folic acid and methotrexate both have, comes back split in two. Avogadro labels the body <code>UNK0</code> and the tail <code>GLU1</code>. CGenFF needs every atom in substructure 1 under one residue name.</p>'
+ '<p>Last, open the file and replace the placeholder molecule name on line 2, often <code>*****</code>, with <code>UNK</code>.</p>')
holo += step(5, 'Parameterise on the CGenFF server', '<p>Log in, choose <strong>Upload Molecule</strong> and select <code>ligand_fix.mol2</code>. Run <strong>Process input</strong>, then <strong>Run CGenFF engine</strong>, then <strong>Convert to GROMACS</strong>. Extract the download into your working directory. It gives you <code>ligand_fix_gmx.pdb</code> and <code>ligand_fix_gmx.top</code>.</p>'
+ note('CGenFF returns a penalty score beside each assigned parameter. The score measures how close your molecule sits to the chemistry CGenFF was fitted against, and a high one means the analogy is weak. Read the penalties, and read the server\u2019s guidance on what counts as high, before you commit 500 ns of GPU time to them.', True))
holo += step(6, 'Build the receptor topology', code('gmx pdb2gmx -f receptor.pdb -o protein_processed.gro -ignh -ter')
+ table(['Prompt','Choose'],[['Force field','CHARMM36'],['Water model','SPC/E'],['Start terminus','NH3+'],['End terminus','COO&minus;']])
+ note('Pick by name, never by number. Menu positions move between GROMACS versions, and the wrong force field here is a mistake you will not see again until the results look odd.')
+ '<p>Write down the total charge. The protein\u2019s charge and the ligand\u2019s charge together are what <code>genion</code> has to cancel.</p>')
holo += step(7, 'Clean the ligand topology', '<p>The CGenFF topology is written as a standalone file. It has to become an include, which means everything <code>topol.top</code> already provides must come out of it.</p>'
+ code('''cp ligand_fix_gmx.top unk.itp
grep -A 3 'moleculetype' unk.itp''')
+ '<p>Note the molecule name exactly as printed, capitals and all. CGenFF often calls it <code>Other</code>. That string has to reappear in <code>[ molecules ]</code> in step 9.</p>'
+ code('''sed -i 's|charmm36.ff|charmm36-feb2026_cgenff-5.0.ff|g' unk.itp
sed -i '/forcefield\\.itp/d; /lig_ffbonded\\.itp/d; /spce\\.itp/d; /tip3p\\.itp/d; /ions\\.itp/d; /posre\\.itp/d' unk.itp
sed -i '/\\[ system \\]/,$d' unk.itp

# The test. This must print nothing at all.
grep -n '#include\\|\\[ system \\]\\|\\[ molecules \\]' unk.itp''')
+ '<p>Leaving any of those includes in place defines the same thing twice, and <code>grompp</code> will say so. The last command is how you know you are finished.</p>')
holo += step(8, 'Merge the coordinates', code('''gmx editconf -f ligand_fix_gmx.pdb -o unk.gro
cp protein_processed.gro complex.gro''')
+ '<p>Note the ligand atom count <code>editconf</code> prints. Now open both <code>.gro</code> files in an editor. Copy every atom line out of <code>unk.gro</code>, which is all of it except the first two lines and the last. Paste it into <code>complex.gro</code> directly above its final box-vector line.</p>'
+ '<p>Then set line 2 of <code>complex.gro</code> to the protein count plus the ligand count. GROMACS refuses to read the file if that number is wrong, which here is exactly the behaviour you want.</p>')
holo += step(9, 'Register the ligand in topol.top', code('cp charmm36.ff/lig_ffbonded.itp charmm36-feb2026_cgenff-5.0.ff/')
+ '<p>Then make three edits to <code>topol.top</code>, in this order.</p>'
+ code('''; 1) Immediately after the existing force-field include
#include "./charmm36-feb2026_cgenff-5.0.ff/forcefield.itp"
#include "./charmm36-feb2026_cgenff-5.0.ff/lig_ffbonded.itp"

; 2) After the protein position restraints, before the water topology
; Include ligand topology
#include "unk.itp"

; 3) At the very bottom
[ molecules ]
; name              count
Protein_chain_A     1
Other               1''', 'topol.top · three edits')
+ note('Two things have to agree here. The name under <code>[ molecules ]</code> must match what you found with <code>grep</code> in step 7, capitals included. The order of that list must match the order the molecules appear in <code>complex.gro</code>. Get the order wrong and <code>grompp</code> accepts the file while assigning the wrong atoms to the wrong molecule.', True))

prepare += '<div class="tabs" role="group" aria-label="Simulation track"><button type="button" data-os="apo" aria-pressed="true">Apo protein</button><button type="button" data-os="holo" aria-pressed="false">Protein&ndash;ligand complex</button></div>'
prepare += '<section data-os-panel="apo">' + apo + '</section>'
prepare += '<section data-os-panel="holo" hidden>' + holo + '</section>'

prepare += section('One box, filled and neutral', '<p>From here the two tracks run the same commands. The complex track feeds in <code>complex.gro</code>, and the apo track feeds in <code>processed.gro</code>.</p>'
+ code('''gmx editconf -f complex.gro -o newbox.gro -bt cubic -d 1.5 -c
gmx solvate -cp newbox.gro -cs spc216.gro -p topol.top -o solv.gro
tail -5 topol.top''')
+ '<p><code>-d 1.5</code> leaves 1.5 nm between the solute and the box edge, so the protein never meets its own periodic image inside a cutoff. <code>-c</code> centres it. Note the box vectors that <code>editconf</code> prints, because a later <code>mdrun</code> error will send you back to them.</p>'
+ '<p><code>spc216.gro</code> is a pre-equilibrated box of three-site water, and it is the right filler for SPC/E and TIP3P alike. The water model itself comes from the topology, which <code>pdb2gmx</code> wrote from your <code>-water</code> choice, not from this file. Confirm that <code>solvate</code> added a <code>SOL</code> line at the bottom of <code>topol.top</code>.</p>'
+ '<p>Ions come next. <code>genion</code> cannot read a topology directly, so it needs a <code>.tpr</code>, and a <code>.tpr</code> needs an <code>.mdp</code>. This one never runs, which is why plain cut-off electrostatics are enough in it.</p>'
+ code('''cat > ions.mdp << 'EOF'
; ions.mdp. Exists only so grompp can build a .tpr for genion.
integrator    = steep
emtol         = 1000.0
emstep        = 0.01
nsteps        = 50000
nstlist       = 1
cutoff-scheme = Verlet
coulombtype   = cutoff
rcoulomb      = 1.0
rvdw          = 1.0
pbc           = xyz
EOF

gmx grompp -f ions.mdp -c solv.gro -p topol.top -o ions.tpr
gmx genion -s ions.tpr -o solv_ions.gro -p topol.top -pname NA -nname CL -neutral''')
+ '<p>At the prompt, choose the solvent group by name, <code>SOL</code>, not by the number beside it. The numbers differ between systems.</p>'
+ note('Add <code>-conc 0.15</code> to bring the box to roughly physiological salt instead of bare neutrality. The lab\u2019s apo protocol does this, and its complex protocol does not. Either is defensible. Decide once, apply it to every run you intend to compare, and record which you chose.'))

prepare += section('Check the arithmetic before you go on', '<p>Five numbers have travelled with you through this page. Reconcile them now, while the system is small and the commands are cheap to repeat.</p>'
+ table(['Number','Where it came from','What it has to satisfy'],[['Protein charge','<code>pdb2gmx</code>','Cancelled by the ions <code>genion</code> reports adding'],['Ligand atom count','<code>editconf</code> on the ligand','Added to line 2 of <code>complex.gro</code>'],['System atom count','Line 2 of the merged <code>.gro</code>','Protein atoms plus ligand atoms, exactly'],['Ligand molecule name','<code>grep -A 3 moleculetype unk.itp</code>','Appears verbatim under <code>[ molecules ]</code>'],['Net charge after ions','Ion counts in <code>topol.top</code>','Zero']])
+ '<p><code>gmx grompp</code> prints the system charge every time it runs. If it is not zero to within rounding, stop and find out why. A charged periodic box under PME is not a system with a small error in it. It is a different system.</p>'
+ '<p>Keep all five in the project README alongside the scripts, as <a href="files.html">Move your research</a> suggests. In six months they are the difference between a reproducible run and a plausible guess.</p>'
+ '<div class="hero-actions"><a class="button" href="equilibrate.html">Equilibrate the system &rarr;</a></div>')
add('prepare','Build your system.','From a deposited structure to a solvated, neutral box, for an apo protein or a protein&ndash;ligand complex.',prepare,'Molecular dynamics',keywords='gromacs pdb2gmx editconf solvate genion pdbfixer cgenff charmm36 amber99sb-ildn tip3p spce mol2 avogadro ligand parameterisation topology itp apo holo complex force field water model box ions charge')

MINIM_MDP = '''; minim.mdp. Nonbonded block is CHARMM36.
integrator     = steep         ; steepest descent
emtol          = 1000.0        ; stop once Fmax < 1000 kJ/mol/nm
emstep         = 0.01          ; initial step size, nm
nsteps         = 50000         ; an upper bound, not a target

; Neighbour searching
cutoff-scheme  = Verlet
nstlist        = 1
rlist          = 1.2

; Electrostatics
coulombtype    = PME
rcoulomb       = 1.2
pme-order      = 4
fourierspacing = 0.16

; Van der Waals
vdwtype        = cutoff
vdw-modifier   = force-switch
rvdw-switch    = 1.0
rvdw           = 1.2
DispCorr       = no

pbc            = xyz
'''

FF_SWAP = '''; Replaces the nonbonded block above for AMBER99SB-ILDN with TIP3P.
; Use one or the other. Never both.
rcoulomb       = 1.0
rvdw           = 1.0
vdwtype        = cutoff
vdw-modifier   = Potential-shift-Verlet
; rvdw-switch has no meaning here, so delete that line.
; In production, use DispCorr = EnerPres instead of DispCorr = no.
'''

NVT_MDP = '''title                = NVT equilibration, 100 ps
define               = -DPOSRES    ; restrain the solute

; Run control
integrator           = md          ; leap-frog
dt                   = 0.002       ; 2 fs
nsteps               = 50000       ; 50000 x 2 fs = 100 ps

; Output
nstxout              = 500
nstvout              = 500
nstenergy            = 500
nstlog               = 500

; Constraints
continuation         = no          ; first dynamics of the run
constraint-algorithm = lincs
constraints          = h-bonds     ; what allows the 2 fs step
lincs-iter           = 1
lincs-order          = 4

; Nonbonded, CHARMM36
cutoff-scheme        = Verlet
nstlist              = 10
rlist                = 1.2
coulombtype          = PME
rcoulomb             = 1.2
pme-order            = 4
fourierspacing       = 0.16
vdwtype              = cutoff
vdw-modifier         = force-switch
rvdw-switch          = 1.0
rvdw                 = 1.2
DispCorr             = no

; Thermostat
tcoupl               = V-rescale
tc-grps              = Protein_lig Water_and_ions
tau-t                = 0.1 0.1
ref-t                = 300 300

; Barostat
pcoupl               = no          ; constant volume

pbc                  = xyz

; Starting velocities
gen-vel              = yes
gen-temp             = 300
gen-seed             = -1
'''

NPT_MDP = '''title                = NPT equilibration, 100 ps
define               = -DPOSRES

integrator           = md
dt                   = 0.002
nsteps               = 50000       ; 100 ps

nstxout              = 500
nstvout              = 500
nstenergy            = 500
nstlog               = 500

continuation         = yes         ; carries on from NVT
constraint-algorithm = lincs
constraints          = h-bonds
lincs-iter           = 1
lincs-order          = 4

cutoff-scheme        = Verlet
nstlist              = 10
rlist                = 1.2
coulombtype          = PME
rcoulomb             = 1.2
pme-order            = 4
fourierspacing       = 0.16
vdwtype              = cutoff
vdw-modifier         = force-switch
rvdw-switch          = 1.0
rvdw                 = 1.2
DispCorr             = no

tcoupl               = V-rescale
tc-grps              = Protein_lig Water_and_ions
tau-t                = 0.1 0.1
ref-t                = 300 300

; Barostat on, box free to resize
pcoupl               = C-rescale   ; stochastic cell rescaling
pcoupltype           = isotropic
tau-p                = 2.0
ref-p                = 1.0
compressibility      = 4.5e-5      ; water, bar^-1
refcoord-scaling     = com         ; restraint references follow the box

pbc                  = xyz

gen-vel              = no          ; velocities come from nvt.cpt
'''

MD_MDP = '''title                = Production MD, 500 ns
; No define line. Production runs without position restraints.

integrator           = md
dt                   = 0.002
nsteps               = 250000000   ; 250,000,000 x 2 fs = 500 ns

; Output. The .trr is suppressed on purpose.
nstxout              = 0
nstvout              = 0
nstfout              = 0
nstenergy            = 5000        ; every 10 ps
nstlog               = 5000
nstxout-compressed   = 5000        ; one .xtc frame every 10 ps
compressed-x-grps    = System

continuation         = yes
constraint-algorithm = lincs
constraints          = h-bonds
lincs-iter           = 1
lincs-order          = 4

cutoff-scheme        = Verlet
nstlist              = 10
rlist                = 1.2
coulombtype          = PME
rcoulomb             = 1.2
pme-order            = 4
fourierspacing       = 0.16
vdwtype              = cutoff
vdw-modifier         = force-switch
rvdw-switch          = 1.0
rvdw                 = 1.2
DispCorr             = no

tcoupl               = V-rescale
tc-grps              = Protein_lig Water_and_ions
tau-t                = 0.1 0.1
ref-t                = 300 300

pcoupl               = Parrinello-Rahman
pcoupltype           = isotropic
tau-p                = 2.0
ref-p                = 1.0
compressibility      = 4.5e-5

pbc                  = xyz

gen-vel              = no          ; velocities come from npt.cpt
'''

equil = section('What each stage is for', '<p>Four stages stand between a built box and a trajectory worth analysing. None of them is optional, and none of them is where you save time.</p>'
+ table(['Stage','What it fixes','How you know it worked'],[['Minimisation','The steric clashes that building a system always leaves behind','Potential energy settles at a large negative value, and <code>Fmax</code> falls below <code>emtol</code>'],['NVT','The box is not at temperature yet','Temperature sits at <code>ref-t</code> with no drift'],['NPT','The box is the size you guessed, not the size it should be','Density reaches about 1000 kg m<sup>&minus;3</sup> and stops climbing'],['Production','Nothing. This is the only trajectory you analyse','It finished, and <code>md.log</code> says <code>Finished mdrun</code>']])
+ '<p>The <code>.mdp</code> files below are written for CHARMM36 with a ligand. Every one of them carries a nonbonded block that has to change for AMBER99SB-ILDN, and a <code>tc-grps</code> line that has to change for an apo system. Both changes are set out once, under minimisation, and they apply to all four files.</p>'
+ note('Every keyword here is documented in the <a href="' + MD_REF + '" target="_blank" rel="noopener">GROMACS mdp options reference</a>. When this guide and that reference disagree, the reference is right.'))

equil += section('Energy minimisation', code(MINIM_MDP, 'minim.mdp · save in the project folder')
+ code('''gmx grompp -f minim.mdp -c solv_ions.gro -p topol.top -o em.tpr
gmx mdrun -v -deffnm em

echo 'Potential' | gmx energy -f em.edr -o potential.xvg
tail -5 em.log''')
+ '<p>Read <code>em.log</code> rather than assuming. A minimisation that converged says so, and reports <code>Fmax</code> below <code>emtol</code>. One that stopped at <code>nsteps</code> did not converge, and starting dynamics on it is how a run dies in its first picosecond.</p>'
+ '<p><strong>For the apo track</strong>, swap the nonbonded block in every <code>.mdp</code> file on this page.</p>'
+ code(FF_SWAP, 'AMBER99SB-ILDN · the only nonbonded block that belongs')
+ '<p><strong>Also for the apo track</strong>, there is no ligand and so no merged group. Write <code>tc-grps = Protein Non-Protein</code> wherever this page shows <code>tc-grps = Protein_lig Water_and_ions</code>, and drop <code>-n index.ndx</code> from every command.</p>')

equil += section('Index groups and position restraints', '<p>Position restraints hold the solute near its starting coordinates while the water settles around it. They are switched on by <code>define = -DPOSRES</code> in the equilibration files, and they are absent from production.</p>'
+ '<p>An apo protein needs nothing here. <code>pdb2gmx</code> wrote <code>posre.itp</code>, <code>topol.top</code> already includes it, and the default <code>Protein</code> and <code>Non-Protein</code> groups are all the thermostat wants. A complex needs two extra pieces of work.</p>'
+ step(1, 'Restrain the ligand too', '<p>Without this the solute is half restrained. The protein stays put and the ligand drifts out of the site during the very stage meant to keep it there.</p>'
+ code('''gmx make_ndx -f unk.gro -o index_unk.ndx
#   at the prompt, select heavy atoms only, then quit:
#     0 & ! a H*
#     q

gmx genrestr -f unk.gro -n index_unk.ndx -o posre_unk.itp -fc 1000 1000 1000''')
+ '<p>Restrain heavy atoms only. Hydrogens follow the atoms they are bonded to, and restraining them separately fights LINCS. The force constants are kJ mol<sup>&minus;1</sup> nm<sup>&minus;2</sup> in x, y and z.</p>'
+ '<p>Then add this block to <code>topol.top</code>, directly below <code>#include "unk.itp"</code>.</p>'
+ code('''; Ligand position restraints
#ifdef POSRES
#include "posre_unk.itp"
#endif''', 'topol.top · below the ligand include'))
+ step(2, 'Build the thermostat groups', '<p>The protein and the ligand belong on one thermostat, and the solvent on another. Coupling a ligand to the solvent bath is a slow way to get a wrong temperature.</p>'
+ code('''gmx make_ndx -f em.gro -o index.ndx
#   merge the protein with the ligand group, then quit:
#     1 | 13
#     q

grep '\\[' index.ndx''')
+ note('Group numbers are not stable. The ligand is not always group 13. Read the list <code>make_ndx</code> prints, and then read the name it gives the merged group. It may well be <code>Protein_Other</code> rather than <code>Protein_lig</code>. Whatever it is, <code>tc-grps</code> has to spell it identically in all three <code>.mdp</code> files, or <code>grompp</code> stops with a group-not-found error.', True)))

equil += section('NVT: bring it to temperature', code(NVT_MDP, 'nvt.mdp')
+ code('''gmx grompp -f nvt.mdp -c em.gro -r em.gro -p topol.top -n index.ndx -o nvt.tpr
gmx mdrun -v -deffnm nvt

gmx energy -f nvt.edr -o temperature.xvg   # choose Temperature''')
+ '<p><code>-r</code> supplies the reference coordinates the restraints pull towards. Here it is the same file as <code>-c</code>, and <code>grompp</code> will refuse to run without it. Temperature should reach <code>ref-t</code> quickly and then stay there. A steady climb or fall means the thermostat groups are wrong.</p>'
+ note('The lab\u2019s complex protocol runs 5000 steps, which is 10 ps. That is a smoke test, not equilibration. Use it once to prove the files parse and the groups exist, then run the 50000 steps above before you trust the box.', True))

equil += section('NPT: let the box find its density', code(NPT_MDP, 'npt.mdp')
+ code('''gmx grompp -f npt.mdp -c nvt.gro -r nvt.gro -t nvt.cpt -p topol.top -n index.ndx -o npt.tpr
gmx mdrun -v -deffnm npt

gmx energy -f npt.edr -o pressure.xvg
gmx energy -f npt.edr -o density.xvg
gmx energy -f npt.edr -o volume.xvg''')
+ '<p><code>-t nvt.cpt</code> carries the velocities and the coupling state across, which is what <code>continuation = yes</code> and <code>gen-vel = no</code> expect to find.</p>'
+ '<p>Density is the number to watch. It should rise towards roughly 1000 kg m<sup>&minus;3</sup> and flatten. If it is still climbing at the end of the run, the box has not finished shrinking, and the run needs extending.</p>'
+ note('Instantaneous pressure in a box this size swings by hundreds of bar from one frame to the next. That is physics, not a fault, and it never settles. Only the running average means anything. The lab protocol asks you to extend the run if pressure is outside &plusmn;5 bar, which no finite box will ever satisfy. Judge the average instead, and judge the density first.', True)
+ '<p>To extend an NPT run that has not converged:</p>'
+ code('''gmx convert-tpr -s npt.tpr -extend 100 -o npt_extend.tpr
gmx mdrun -deffnm npt -s npt_extend.tpr -cpi npt.cpt''')
+ note('<code>-extend</code> counts picoseconds. <code>-extend 100</code> adds 100 ps, not 100 ns. The lab protocol prints that command under a sentence asking for 100 ns, and elsewhere asks for 100 to 500 ns of NPT where 100 to 500 ps is what the stage needs. A thousandfold error in either direction is easy to copy and expensive to notice.', True)
+ '<p>One more difference worth keeping. This page uses <code>C-rescale</code> here and <code>Parrinello-Rahman</code> in production, following the complex protocol. The apo protocol uses Parrinello-Rahman for both. Parrinello-Rahman can oscillate when it starts on a box far from its equilibrium volume. That is exactly the box NPT begins with, so the split above is the safer habit.</p>')

equil += section('Production: the only trajectory you analyse', code(MD_MDP, 'md.mdp')
+ '<p>Two output decisions in that file set how much disk your run costs, and both are easy to get wrong in the expensive direction.</p>'
+ table(['Run length','<code>nstxout-compressed</code>','One frame every','Frames written'],[['10 ns','500','1 ps','10,000'],['500 ns','5000','10 ps','50,000'],['1000 ns','5000','10 ps','100,000'],['1000 ns','50000','100 ps','10,000']])
+ '<p>Pick the interval from the motion you want to resolve, not from habit. A side-chain flip needs close frames. A domain motion does not. Home is shared, so a frame interval is a decision about everyone\u2019s quota as well as your own. See the <a href="rules.html">house rules</a> on storage.</p>'
+ note('Keep <code>nstxout = 0</code>. It suppresses the full-precision <code>.trr</code>, which for a solvated box over 500 ns runs into terabytes. The compressed <code>.xtc</code> carries everything the analyses on the next page need. <code>compressed-x-grps = System</code> keeps water in the file, which costs size but leaves solvent analysis possible later.')
+ '<p>Then build the run input. This is the last command of the preparation pipeline.</p>'
+ code('''gmx grompp -f md.mdp -c npt.gro -t npt.cpt -p topol.top -n index.ndx -o md.tpr
ls -lh md.tpr''')
+ '<p><code>md.tpr</code> holds parameters, topology, coordinates and velocities in one binary file. Nothing else from your laptop is needed on the cluster.</p>')

equil += section('Send it to Sharanga', '<p>Copy the run input across, then submit. Replace the placeholders as everywhere else in this guide.</p>'
+ code('scp -i ~/.ssh/sharanga md.tpr YOUR_USERNAME@hpc.bits-hyderabad.ac.in:YOUR_WORKDIR/my-project/', 'On your laptop · macOS / Linux / OpenSSH')
+ '<p>The destination folder has to exist first. <a href="files.html">Move your research</a> covers transfers in both directions, and Windows users will want the PSCP form there.</p>'
+ note('You can run minimisation and equilibration on the cluster instead, which is the better choice for a large box. Send <code>topol.top</code>, <code>solv_ions.gro</code>, <code>index.ndx</code> and the four <code>.mdp</code> files, then run the four <code>grompp</code> and <code>mdrun</code> pairs inside one job. Take the job script on <a href="jobs.html">Put your work in motion</a> and put the four pairs where its single <code>mdrun</code> line sits.')
+ '<div class="hero-actions"><a class="button" href="jobs.html">Build the job script &rarr;</a><a class="button secondary" href="analysis.html">Analyse the trajectory &rarr;</a></div>')
add('equilibrate','Equilibrate, then launch.','Minimise, bring the box to temperature and density, and build the one file the cluster needs.',equil,'Molecular dynamics',keywords='mdp minim nvt npt production equilibration grompp mdrun posres position restraints genrestr make_ndx thermostat tc-grps barostat parrinello-rahman c-rescale density pressure temperature nstxout-compressed frames md.tpr checkpoint lincs')

analysis = section('Bring the run home, and check it finished', '<p>Analysis happens on your laptop. It needs two files together: <code>md.xtc</code> for the coordinates, and <code>md.tpr</code> for the topology that says what those coordinates are. Neither is useful alone.</p>'
+ code('''# On the cluster, first. "Finished mdrun" is the only confirmation that counts.
tail -20 md.log
ls -lh md.xtc
tail -50 slurm.JOB_ID.err''', 'On HPC · before you copy anything')
+ '<p>A Slurm state of <code>COMPLETED</code> only says the shell exited cleanly. It says nothing about the simulation. Check the log.</p>'
+ code('''scp -i ~/.ssh/sharanga YOUR_USERNAME@hpc.bits-hyderabad.ac.in:YOUR_WORKDIR/my-project/md.xtc ./
scp -i ~/.ssh/sharanga YOUR_USERNAME@hpc.bits-hyderabad.ac.in:YOUR_WORKDIR/my-project/md.tpr ./
scp -i ~/.ssh/sharanga YOUR_USERNAME@hpc.bits-hyderabad.ac.in:YOUR_WORKDIR/my-project/md.log ./
scp -i ~/.ssh/sharanga YOUR_USERNAME@hpc.bits-hyderabad.ac.in:YOUR_WORKDIR/my-project/md.edr ./''', 'On your laptop')
+ note('Clear the folder from the shared account once you have verified the local copy, and only then. Home is shared and there is no undo. The <a href="rules.html">house rules</a> cover both halves of that sentence.'))

analysis += section('Undo the periodic box, in the right order', '<p>Molecules in a periodic box get cut across the edge and jump from one side to the other. Neither is real, and both wreck every measurement below. Four passes of <code>trjconv</code> remove them. The order matters more than any single flag.</p>'
+ code('''# 1. Make molecules whole again              · choose System
gmx trjconv -s md.tpr -f md.xtc     -o whole.xtc  -pbc whole

# 2. Stop atoms jumping across the box        · choose System
gmx trjconv -s md.tpr -f whole.xtc  -o nojump.xtc -pbc nojump

# 3. Put the solute in the middle             · centre on Protein, output System
gmx trjconv -s md.tpr -f nojump.xtc -o center.xtc -pbc mol -center

# 4. Remove overall tumbling                  · fit on Backbone, output System
gmx trjconv -s md.tpr -f center.xtc -o fit.xtc    -fit rot+trans''')
+ note('Both lab protocols centre before removing jumps. <code>-pbc nojump</code> works by comparing each frame with the one before it, so it has to see coordinates that have not already been shifted frame by frame. Run it second, as above. Keep the fit as a separate final pass, as above. GROMACS objects when <code>-fit</code> is combined with a <code>-pbc</code> option, and the two corrections do not belong in one pass in any case.', True)
+ '<p>The output group on that last pass is the decision that is painful to undo.</p>'
+ table(['Track','Output group for pass 4','Why'],[['Apo protein','<code>Protein</code>','Water and ions are not being analysed, and the file stays small'],['Protein&ndash;ligand','<code>System</code>','A protein-only trajectory has no ligand left in it to measure']])
+ note('Write <code>Protein</code> on a complex and every ligand measurement below becomes impossible. Re-running <code>trjconv</code> costs minutes. Re-running 500 ns costs three days of somebody\u2019s GPU allocation.', True))

analysis += section('Stability: RMSD against time', code('''# Protein. Fit on Backbone, measure Backbone.
gmx rms -s md.tpr -f fit.xtc -o rmsd_protein.xvg -tu ns''')
+ '<p>Fitting and measuring on the same group gives the backbone RMSD that is conventionally reported. Measuring <code>Protein</code> after fitting on <code>Backbone</code> answers a slightly different question, and includes side-chain motion.</p>'
+ '<p>One thing to state plainly whenever you report this number. The reference is the structure inside <code>md.tpr</code>, which is the end of NPT. It is not the deposited crystal structure.</p>'
+ code('''# Ligand. Fit on Backbone, measure the ligand group.
gmx rms -s md.tpr -f fit.xtc -n index.ndx -o rmsd_ligand.xvg -tu ns''')
+ '<p>Fitting on the protein backbone and then measuring the ligand takes the protein\u2019s own tumbling out, and asks whether the ligand moved inside its site. A ligand that leaves the site appears here as a step, not as noise. If the ligand group is missing from the prompt, pass <code>-n index.ndx</code>, which still holds the groups you built for equilibration.</p>')

analysis += section('Flexibility: RMSF per residue', code('''# Fit on Backbone, measure C-alpha.
gmx rmsf -s md.tpr -f fit.xtc -o rmsf.xvg -res''')
+ '<p><code>-res</code> averages over each residue, so one C&alpha; gives one value and the plot reads against residue number. Termini and long loops always sit high, in every protein, and that is not a finding.</p>'
+ '<p>What is worth reporting is a change in the middle of the chain between two conditions, such as a mutant against wild type. Compare RMSF only between runs of the same length, fitted on the same group, and sampled at the same frame interval. Flexibility measured over 10 ns and flexibility measured over 500 ns are different quantities.</p>')

analysis += section('Contacts: protein&ndash;ligand hydrogen bonds', code('''# First group Protein, second group the ligand.
gmx hbond -s md.tpr -f fit.xtc -num hbonds_protein_ligand.xvg''')
+ '<p>The count is per frame, and it fluctuates. The useful figures are the average over the equilibrated part of the run and which residues the bonds involve, never the value in any single frame.</p>'
+ '<p>GROMACS decides a hydrogen bond on geometry, using a donor-acceptor distance and an angle cutoff. The number therefore depends on those cutoffs rather than on any energy, so quote the criteria alongside the count.</p>')

analysis += section('Collective motion: principal component analysis', code('''# Both commands: choose C-alpha.
gmx covar  -s md.tpr -f fit.xtc -o eigenval.xvg -v eigenvec.trr -av average.pdb
gmx anaeig -v eigenvec.trr -s md.tpr -f fit.xtc -first 1 -last 2 -2d pca_2d.xvg''')
+ '<p><code>covar</code> builds the covariance matrix of the C&alpha; fluctuations and diagonalises it. <code>eigenval.xvg</code> reports how much of the total motion each component carries, and the first few usually carry most of it. <code>average.pdb</code> is the mean structure.</p>'
+ '<p><code>anaeig</code> then projects the trajectory onto the first two components. The resulting plot shows which conformational states the run visited, and whether it moved between them or sat in one.</p>'
+ note('PCA is unusually sensitive to fitting and to sampling. Project a trajectory fitted on the group you analyse, discard the unequilibrated start, and treat the first eigenvector of a short run with suspicion. Ten nanoseconds has not sampled enough for its principal components to describe the protein rather than the run.', True)
+ '<p>Some external tools want C&alpha; coordinates on their own, as a trajectory and a matching structure.</p>'
+ code('''gmx make_ndx -f md.tpr -o index_ca.ndx
#   a CA
#   q

gmx trjconv -s md.tpr -f fit.xtc -n index_ca.ndx -o ca.xtc            # choose CA
gmx trjconv -s md.tpr -f fit.xtc -n index_ca.ndx -o ca.pdb -dump 0    # choose CA''')
+ '<p>The <code>CA</code> group should hold exactly one atom per residue, so count the residues in your own protein and check that number. The lab protocol quotes 159, which is the residue count of the protein it was written for, not a value to verify against. The two files travel together: <code>ca.pdb</code> is the topology for <code>ca.xtc</code>.</p>')

analysis += section('Reading the result honestly', '<ul>'
+ '<li>A flat RMSD is not proof of convergence. It shows the run stopped moving on the timescale you watched it.</li>'
+ '<li>Cut the trajectory before the plateau and say in your methods where you cut. Analysing the approach to equilibrium along with the equilibrium is how a drift becomes a finding.</li>'
+ '<li>One trajectory is one sample. Independent replicates with different seeds are the only way to separate a real difference from a lucky start.</li>'
+ '<li>Compare like with like. Same force field, same water model, same length, same fit group, same frame interval.</li>'
+ '<li>Keep <code>md.tpr</code>, the four <code>.mdp</code> files, the job ID and the GROMACS version beside every figure. A plot without them cannot be reproduced, including by you.</li>'
+ '</ul>'
+ '<p>Then close the loop on the compute side as well. <a href="monitor.html">Watch. Learn. Improve.</a> covers reading what the job actually used, which is how the next run gets a more honest resource request.</p>')
add('analysis','Read the trajectory.','Correct the periodic box, then measure stability, flexibility, contacts and collective motion.',analysis,'Molecular dynamics',keywords='trjconv pbc whole nojump center fit rmsd rmsf hbond hydrogen bonds covar anaeig pca principal component eigenvector c-alpha xtc xvg trajectory analysis convergence replicates')

faq = [
('Permission denied (publickey)','The server did not accept a usable key for that username. Check the approved username, selected private key, OpenSSH/PuTTY format, and public-key enrollment. A .pub file cannot authenticate as a private key. See <a href="access.html">Get connected</a>.'),
('Connection timed out or host key changed','For timeouts, confirm connectivity and current access-network requirements with the HPC team. For a changed host key, verify the new fingerprint with the HPC team before removing or replacing saved host entries.'),
('Pending: Priority or Resources','The scheduler may be waiting for higher-priority work or enough matching resources. Inspect the job with <code>scontrol show job JOB_ID</code>. Request realistic time, memory, and cores; a shorter request can sometimes fit an earlier scheduling window.'),
('Pending: QOS / account resource limits','Per-job and shared-account limits can block a request. Coordinate with labmates, inspect the requested resources, and confirm limits with the HPC team. If the request itself exceeds an allowed cap, waiting alone will not fix it.'),
('Pending: QOSMaxCpuPerJobLimit, QOSMinCpuNotSatisfied, or PartitionTimeLimit','The request falls outside a cap, so waiting will not clear it. <code>QOSMaxCpuPerJobLimit</code> means the job asks for more CPU cores than the QOS allows, which can happen on a GPU partition that the partition itself would have accepted. <code>QOSMinCpuNotSatisfied</code> means it asks for too few. <code>PartitionTimeLimit</code> means the walltime exceeds the partition maximum. Read the caps with <code>sacctmgr show qos format=Name,MaxTRESPerJob%40,MaxWall</code> and <code>scontrol show partition PARTITION_NAME</code>, then correct the request and resubmit.'),
('Pending: Dependency, DependencyNeverSatisfied, or JobHeldUser','Inspect the dependency job’s final state. A failed prerequisite may prevent an afterok dependency from running. A user-held job can be released with <code>scontrol release JOB_ID</code> after confirming that it is yours and should run.'),
('Invalid partition or Invalid qos specification','The name may be outdated, or your account may lack access. Read <code>sinfo</code> and ask the HPC team to confirm your account’s permitted partitions/QOS. The CSIS partition in the reference kit is group restricted.'),
('OUT_OF_MEMORY versus CUDA out of memory','OUT_OF_MEMORY usually concerns host RAM allocated with --mem; inspect accounting and reduce memory use or request adequate RAM. CUDA out of memory concerns GPU VRAM: lower batch size, use an appropriate precision strategy, or choose an accessible GPU with enough memory.'),
('TIMEOUT: the run stopped at its walltime','Save checkpoints with the application’s supported mechanism. Resume from a verified checkpoint in a new allocation. Increasing walltime must stay within the partition and account limits.'),
('module, conda, or Python package not found','Batch shells may not inherit interactive setup. Add verified module commands or explicit Conda initialization to the script. Check the executable and environment, and run a small scheduled test before the full workload.'),
('The script has CRLF line endings','Files edited on Windows can contain carriage returns. Save job.sh with Unix LF endings, or run <code>dos2unix job.sh</code> on HPC if installed. Then repeat the scheduler check.'),
('Disk quota exceeded or missing scratch files','Inspect <code>usertools quota info</code> and directory sizes. Archive needed results before removing files. Scratch is temporary and has no promised recovery. Ask the HPC team about lost home files; restoration is subject to policy and availability.'),
('My GPU is not visible to Python','Check that the job requested a GPU and is actually running inside its allocation, then inspect nvidia-smi there. Check the Python environment’s CUDA build and driver compatibility. A GPU request is necessary but is not sufficient to fix every CUDA configuration issue.'),
('COMPLETED, but the scientific result is missing','Check the application’s outputs, logs, exit codes, working directory, and expected checkpoint/result files. A shell can finish successfully even if an earlier command failed; the generated scripts use set -euo pipefail to surface many shell errors.'),
('grompp: the number of coordinates does not match the topology','Two things have to agree. The atom count on line 2 of the merged <code>.gro</code> file must equal the protein atoms plus the ligand atoms, and the order of <code>[ molecules ]</code> in <code>topol.top</code> must match the order the molecules appear in the coordinate file. Recount both before you change anything else. See <a href="prepare.html">Build your system</a>.'),
('grompp: residue UNK not found in the residue topology database','<code>pdb2gmx</code> only knows residues the force field defines, and a ligand is not one of them. Delete the ligand from the receptor file, parameterise it separately through CGenFF, and bring it in with <code>#include "unk.itp"</code>. Running <code>pdb2gmx</code> on the whole complex cannot work.'),
('grompp: group Protein_lig not found in the index file','The name in <code>tc-grps</code> has to match a group in the index file exactly. <code>make_ndx</code> builds the merged name from the two groups it joined, so it is often <code>Protein_Other</code> rather than <code>Protein_lig</code>. Run <code>grep "\\[" index.ndx</code>, copy the name you actually see, and correct every <code>.mdp</code> file. Remember that an apo system wants <code>Protein Non-Protein</code> and no index file at all.'),
('grompp: the system has a non-zero total charge','<code>genion</code> did not cancel the charge, usually because the solvent group was chosen by a number that meant something else, or because a charged ligand was added after the ions. Compare the charge <code>pdb2gmx</code> printed with the ion counts at the bottom of <code>topol.top</code>. A charged box under PME is not a small error; it is a different system.'),
('LINCS warnings, or the run explodes in its first picoseconds','Usually the minimisation did not converge, or the nonbonded block does not match the force field. Confirm that <code>em.log</code> reports <code>Fmax</code> below <code>emtol</code>, and that CHARMM36 cutoffs have not been pasted into an AMBER run or the reverse. Starting production from an unequilibrated box does the same thing.'),
('mdrun: there is no domain decomposition for the requested ranks','Each domain has to be at least as wide as the longest cutoff, so a small box and many ranks cannot be combined. Compare the box vectors <code>gmx editconf</code> printed with <code>rvdw</code> and <code>rcoulomb</code>. Rebuild with a larger <code>-d</code>, or request fewer ranks. Thread-MPI GROMACS on one GPU wants one task.'),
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
('Build a protein topology','MD','gmx pdb2gmx -f protein_A.pdb -o processed.gro -water tip3p -ff amber99sb-ildn -ignh','Laptop · note the total charge it prints.'),
('Centre the solute in a box','MD','gmx editconf -f complex.gro -o newbox.gro -bt cubic -d 1.5 -c','Laptop · 1.5 nm from solute to box edge.'),
('Fill the box with water','MD','gmx solvate -cp newbox.gro -cs spc216.gro -p topol.top -o solv.gro','Laptop · updates topol.top with the SOL count.'),
('Neutralise with ions','MD','gmx genion -s ions.tpr -o solv_ions.gro -p topol.top -pname NA -nname CL -neutral','Laptop · choose the SOL group by name, not number.'),
('Build the production run input','MD','gmx grompp -f md.mdp -c npt.gro -t npt.cpt -p topol.top -n index.ndx -o md.tpr','Laptop · md.tpr is all the cluster needs.'),
('Confirm a run finished','MD','tail -20 md.log','HPC · look for "Finished mdrun".'),
('Make molecules whole again','MD','gmx trjconv -s md.tpr -f md.xtc -o whole.xtc -pbc whole','Laptop · first of four PBC passes.'),
('Measure backbone RMSD','MD','gmx rms -s md.tpr -f fit.xtc -o rmsd_protein.xvg -tu ns','Laptop · fit and measure on Backbone.'),
('Measure per-residue RMSF','MD','gmx rmsf -s md.tpr -f fit.xtc -o rmsf.xvg -res','Laptop · choose C-alpha at the prompt.'),
('Count protein-ligand hydrogen bonds','MD','gmx hbond -s md.tpr -f fit.xtc -num hbonds_protein_ligand.xvg','Laptop · Protein first, ligand second.'),
]
reference = '<p>Replace uppercase placeholders before running commands. Copy buttons copy the command only. Read the location note: laptop and HPC terminals serve different roles.</p><label for="command-search" class="code-label">FILTER COMMANDS</label><input class="command-search" type="search" id="command-search" placeholder="Try: upload, quota, pending, memory…"><div class="command-filters" role="group" aria-label="Command category">' + ''.join(f'<button class="filter" type="button" data-filter="{c}" aria-pressed="{str(c=="All").lower()}">{c}</button>' for c in ['All','Access','Files','Resources','Software','Jobs','MD']) + '</div><p id="command-count" class="code-label" role="status"></p><div id="commands">' + ''.join(f'<article class="command-card" data-category="{cat}"><div><h3>{title}</h3><p>{desc}</p><span class="tag">{cat}</span></div>{code(cmd,"")}</article>' for title,cat,cmd,desc in COMMANDS) + '</div><p id="command-empty" hidden>No commands match. Try a broader search or another category.</p>'
add('reference','The useful bits, within reach.','A searchable command cheat sheet for everyday research computing.',reference,'Tools',keywords='commands cheat sheet reference copy quick search')

about = section('A compute guide for the ESB Lab', '<p>This guide is for members of the <a href="https://sites.google.com/view/evosysbiophysics/home">Evolutionary Systems Biophysics / Chowdhury Lab</a> at BITS Pilani, Hyderabad Campus. It brings the lab’s onboarding workflow together with practical guidance for Sharanga.</p><p>This is a lab learning resource. The HPC team’s current documentation and your account’s actual scheduler settings take precedence over examples here.</p>')
about += section('Where the guidance comes from', table(['Source','How it informed this guide'],[['<a href="https://sharanga.hpc.bits-hyderabad.ac.in/docs/faq/">Official Sharanga FAQ</a>','Cross-checked accounts, login, storage, and job scheduling online on 14 December 2026.'],['<a href="https://slurm.schedmd.com/sbatch.html">SchedMD · sbatch documentation</a>','Reference for batch directives, resource requests, output paths, and script parsing.'],['Lab GROMACS protocol documents, December 2026','Two internal walkthroughs supplied for this guide, one for an apo protein on AMBER99SB-ILDN and one for a protein&ndash;ligand complex on CHARMM36 with CGenFF. The commands, parameters and force-field choices on the three molecular dynamics pages come from them. Where this guide departs from them, the departure is marked on the page.'],['<a href="https://manual.gromacs.org/current/user-guide/mdp-options.html">GROMACS · mdp options</a>','Linked from the molecular dynamics pages as the authority for any simulation parameter shown here.']]))
about += section('A note on freshness', '<p>Operating-system, software-version, and hardware examples here age quickly, and this guide does not treat them as a current inventory. Use <code>sinfo</code>, <code>scontrol show partition</code>, and the HPC team to verify present-day limits and access.</p>')
about += section('Your privacy and access material', '<p>This site has no login, analytics, cookies, remote fonts, or key-upload form. It does not connect to Sharanga. Search and script generation run in your browser. The first-run checklist uses local browser storage; Reset clears that checklist. Other inputs are not saved by this site.</p><p>The hosting service can process ordinary web request metadata under its own policy. Clipboard access happens only when you press Copy. Script downloads contain the information you entered; check their contents before sharing them.</p><p>Private keys, public-key files, access archives, and the source PDFs are excluded from this project and its deployment. Arrange access privately with the lab. Do not put keys into GitHub issues.</p><p>The same applies to the source documents behind the molecular dynamics pages. Those protocols were written against one account, and they carried its username, its absolute GROMACS install path, and the name of the student they were prepared for. All three are replaced here by the placeholders used elsewhere in this guide. A build check fails if that username reappears in any published file.</p>')
about += section('Help keep the guide useful', '<p>When a command or cluster policy changes, update the guide with the source and verification date. Keep screenshots and examples free of credentials and unpublished data. The lab logo was supplied for this project and remains the lab’s branding.</p>')
add('about','Built for the way we research.','Sources, scope, privacy, and keeping this guide useful.',about,'Tools',keywords='about sources privacy credits policies documentation lab')

NAV = [('rules','§','House rules'),('start','00','Your first job'),('access','01','Get connected'),('files','02','Move files & storage'),('resources','03','CPU & GPU resources'),('software','04','Software & environments'),('jobs','↗','Job script builder'),('monitor','05','Monitor your jobs'),('prepare','06','Build your system'),('equilibrate','07','Equilibrate & launch'),('analysis','08','Read the trajectory'),('troubleshooting','?','Troubleshooting'),('reference','⌘','Command cheat sheet'),('about','◇','About this guide')]

for page in PAGES:
    slug = page['slug']
    nav = ''
    for s, icon, label in NAV:
        if s == 'rules': nav += '<p class="nav-heading">SHARED ACCOUNT</p>'
        if s == 'start': nav += '<p class="nav-heading">THE COMPUTE GUIDE</p>'
        if s == 'prepare': nav += '<p class="nav-heading tools">MOLECULAR DYNAMICS</p>'
        if s == 'troubleshooting': nav += '<p class="nav-heading tools">KEEP CLOSE</p>'
        current = ' aria-current="page"' if s == slug else ''
        nav += f'<a class="nav-link" href="{s}.html"{current}><span aria-hidden="true">{icon}</span>{label}</a>'
    header = '' if slug == 'index' else f'<header class="page-header"><p class="eyebrow">ESB Lab / {page["group"]}</p><h1>{page["title"]}</h1><p class="lead">{page["desc"]}</p></header>'
    pager = ''
    path = ['rules','start','access','files','resources','software','jobs','monitor','prepare','equilibrate','analysis','troubleshooting','reference','about']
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
<aside class="sidebar" id="sidebar"><a class="brand" href="index.html"><span class="brand-mark">ESB</span><span><strong>HPC Guide</strong><small>Chowdhury Lab</small></span></a><nav aria-label="Main navigation">{nav}</nav><div class="sidebar-bottom"><span class="cluster-mark"></span>SHARANGA / BITS HYDERABAD<a href="{OFFICIAL}" target="_blank" rel="noopener">Official HPC documentation ↗</a><a href="{HOME}">← Back to Resources</a></div></aside>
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
# The downloadable copy of the job script is the same string the page displays.
(SITE / 'assets/md_job.sh').write_text(MD_JOB)
(SITE / 'assets/search-data.js').write_text('window.ESB_SEARCH = '+json.dumps(search,ensure_ascii=False)+';\n')
(SITE / '404.html').write_text('''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Page not found · ESB Lab</title><body style="font:18px/1.6 system-ui;padding:10vh 10vw;color:#18333c;background:#f8f8f2"><p>ESB LAB / HPC COMPUTE GUIDE</p><h1>This path needs a new direction.</h1><p>The page you requested could not be found.</p><p><a href="/hpc/">Return to the compute guide →</a></p></body></html>''')
print(f'Built {len(PAGES)} guide pages, search index, and 404 page in {SITE}')
