import json, subprocess
from Bio.Data import CodonTable
js = subprocess.run(["node","-e","""
const N=require("/home/danny/PROJECTS/GITHUB_WEBSITE/DMMuzata/assets/js/nucleotide-analyzer.js");
const out={};
for (const c of N.codeList()) { const t=N.codeTable(c.id);
  out[c.id]={name:t.name,map:t.map,starts:t.starts,stops:t.stops}; }
console.log(JSON.stringify(out));
"""], capture_output=True, text=True, check=True).stdout
got = json.loads(js)
checks = fails = 0
for tid_s, d in got.items():
    tid = int(tid_s)
    bt = CodonTable.unambiguous_dna_by_id[tid]
    for codon, aa in d["map"].items():
        checks += 1
        want = "*" if codon in bt.stop_codons else bt.forward_table[codon]
        if aa != want:
            fails += 1; print(f"  table {tid} {codon}: got {aa} want {want}")
    for key, want in (("starts", sorted(bt.start_codons)), ("stops", sorted(bt.stop_codons))):
        checks += 1
        if sorted(d[key]) != want:
            fails += 1; print(f"  table {tid} {key}: got {sorted(d[key])} want {want}")
    checks += 1
    if d["name"] != bt.names[0]:
        fails += 1; print(f"  table {tid} name: {d['name']} vs {bt.names[0]}")
print(f"  tables: {len(got)}   checks: {checks}   failures: {fails}")
