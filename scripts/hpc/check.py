#!/usr/bin/env python3
"""Validate the public artifact, without reading source keys or using the network."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote
import re
import subprocess
import json
import tempfile

ROOT = Path(__file__).resolve().parents[2]
SITE = ROOT / 'hpc'
errors = []

class Page(HTMLParser):
    def __init__(self, path):
        super().__init__(convert_charrefs=True)
        self.path=path; self.ids=set(); self.links=[]; self.headings=0; self.main=0; self.lang=False
    def handle_starttag(self, tag, attrs):
        a=dict(attrs)
        if tag=='html': self.lang=a.get('lang')=='en'
        if tag=='h1': self.headings+=1
        if tag=='main': self.main+=1
        if 'id' in a:
            if a['id'] in self.ids: errors.append(f'{self.path.name}: duplicate id {a["id"]}')
            self.ids.add(a['id'])
        if tag=='img' and not a.get('alt'): errors.append(f'{self.path.name}: missing image alt')
        for key in ('href','src'):
            if key in a: self.links.append(a[key])

pages={}
for path in SITE.glob('*.html'):
    p=Page(path); p.feed(path.read_text()); pages[path.resolve()]=p
    if p.headings!=1 or not p.lang: errors.append(f'{path.name}: expected one h1 and English document language')
    if path.name!='404.html' and p.main!=1: errors.append(f'{path.name}: expected one main landmark')

for path,p in pages.items():
    for link in p.links:
        parsed=urlsplit(link)
        if parsed.scheme or parsed.netloc: continue
        if parsed.path.startswith('/'):
            if path.name=='404.html' and parsed.path=='/hpc/': continue
            errors.append(f'{path.name}: unexpected root-relative link {link}'); continue
        target=(path.parent / unquote(parsed.path)).resolve() if parsed.path else path
        if not target.is_relative_to(SITE.resolve()): errors.append(f'{path.name}: link outside deployment {link}')
        elif not target.is_file(): errors.append(f'{path.name}: missing file {link}')
        elif parsed.fragment and target in pages and unquote(parsed.fragment) not in pages[target].ids:
            errors.append(f'{path.name}: missing anchor {link}')

for path in SITE.rglob('*'):
    if not path.is_file(): continue
    if path.suffix.lower() in {'.ppk','.pub','.pem','.key','.zip','.pdf'}:
        errors.append(f'Forbidden deployment file: {path.name}')
    if path.suffix in {'.html','.js','.css','.svg','.sh'}:
        text=path.read_text()
        if re.search(r'(PuTTY-User-Key-File-|-----BEGIN (?:OPENSSH |RSA |EC )?PRIVATE KEY-----|Private-Lines:)',text):
            errors.append(f'Private key material detected: {path.name}')
        if 'schowdhury' in text: errors.append(f'Personal access identifier unexpectedly present: {path.name}')
        if path.suffix=='.css' and ('@import' in text or re.search(r'url\(\s*[\'\"]?https?:',text)):
            errors.append('Unexpected remote stylesheet/font dependency')
for name in ('app.js','search-data.js'):
    subprocess.run(['node','--check',str(SITE/'assets'/name)],check=True)
# Shipped shell assets are downloadable, so they must parse as Bash.
for shipped in sorted(SITE.rglob('*.sh')):
    subprocess.run(['bash','-n',str(shipped)],check=True,timeout=10,capture_output=True)
if errors:
    raise SystemExit('\n'.join(errors))
print(f'PASS: {len(pages)} HTML pages and {len(list(SITE.rglob("*.sh")))} shell asset; local links/assets/anchors, IDs, landmarks, alt text, Bash syntax, and deployment exclusions.')
subprocess.run(['node',str(Path(__file__).resolve().parent/'check-app.cjs')],check=True,timeout=30)
fixtures=json.loads((ROOT/'artifacts/generated-scripts.json').read_text())
with tempfile.TemporaryDirectory() as temp:
    for i,script in enumerate(fixtures['scripts']):
        path=Path(temp)/f'job-{i}.sh'; path.write_text(script)
        subprocess.run(['bash','-n',str(path)],check=True,timeout=10,capture_output=True)
    literal=subprocess.run(['bash','-c',fixtures['quotedLine'].replace('cd -- ',"printf '%s' ",1)],check=True,capture_output=True,text=True,timeout=10)
    assert literal.stdout==fixtures['expectedPath'], 'Working directory must remain literal.'
print(f'PASS: Bash syntax for {len(fixtures["scripts"])} generated scripts; shell quoting preserves literal paths.')
