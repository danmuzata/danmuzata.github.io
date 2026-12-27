"""Cross-check Conserva's column entropy against scipy.stats.entropy.

scipy computes Shannon entropy from a probability vector; Conserva derives
the vector from the column itself. Agreeing to 1e-12 across random
alignments means the counting, the normalisation and the log base are all
right, not just the formula.
"""
import json, random, subprocess
import numpy as np
from scipy.stats import entropy as sp_entropy

JS = r"""
const C=require("/home/danny/PROJECTS/GITHUB_WEBSITE/DMMuzata/assets/js/conserva-core.js");
const {rows,type}=JSON.parse(process.argv[1]);
const r=C.analyse(rows.map((s,i)=>({id:"s"+i,seq:s})),{type});
console.log(JSON.stringify(r.columns.map(c=>({
  e:c.entropy, cons:c.conservation, canon:c.canonicalCount,
  gaps:c.gaps, other:c.otherCount, freq:c.frequencies, consensus:c.consensus}))));
"""

random.seed(99)
checks = fails = 0

def run(rows, type_):
    return json.loads(subprocess.check_output(
        ["node", "-e", JS, json.dumps({"rows": rows, "type": type_})], text=True))

CASES = []
# random nucleotide alignments, with gaps and ambiguity mixed in
for _ in range(25):
    n, w = random.randint(2, 12), random.randint(1, 25)
    CASES.append(([("".join(random.choice("ACGT-N") for _ in range(w))) for _ in range(n)],
                  "nucleotide", "ACGT"))
# random protein alignments
for _ in range(25):
    n, w = random.randint(2, 10), random.randint(1, 20)
    CASES.append(([("".join(random.choice("ACDEFGHIKLMNPQRSTVWY-X") for _ in range(w)))
                   for _ in range(n)], "protein", "ACDEFGHIKLMNPQRSTVWY"))

for rows, type_, canon in CASES:
    got = run(rows, type_)
    width = len(rows[0])
    for i, col in enumerate(got):
        chars = [r[i] for r in rows]
        canon_chars = [c for c in chars if c in canon]
        gaps = sum(1 for c in chars if c in "-.~")
        other = len(chars) - len(canon_chars) - gaps

        checks += 1
        if col["gaps"] != gaps or col["other"] != other or col["canon"] != len(canon_chars):
            fails += 1
            print(f"  binning: col {i+1} js={col['gaps']},{col['other']},{col['canon']} "
                  f"py={gaps},{other},{len(canon_chars)}")
            continue

        if not canon_chars:
            checks += 1
            if col["e"] is not None:
                fails += 1
                print(f"  col {i+1}: entropy should be null with no canonical chars")
            continue

        vals = {}
        for c in canon_chars:
            vals[c] = vals.get(c, 0) + 1
        counts = np.array(list(vals.values()), dtype=float)
        want = float(sp_entropy(counts / counts.sum(), base=2))

        checks += 1
        if abs(col["e"] - want) > 1e-12:
            fails += 1
            print(f"  entropy: col {i+1} js={col['e']} scipy={want}")

        # frequencies must sum to one over the eligible residues
        checks += 1
        s = sum(col["freq"].values())
        if abs(s - 1.0) > 1e-12:
            fails += 1
            print(f"  frequencies sum to {s} at col {i+1}")

        # normalised conservation must agree and stay in range
        checks += 1
        want_c = 1 - want / np.log2(len(canon))
        want_c = min(1.0, max(0.0, want_c))
        if abs(col["cons"] - want_c) > 1e-12:
            fails += 1
            print(f"  conservation: col {i+1} js={col['cons']} py={want_c}")

        # consensus must be a most-frequent residue
        checks += 1
        top = max(vals.values())
        if col["consensus"] not in [k for k, v in vals.items() if v == top]:
            fails += 1
            print(f"  consensus: col {i+1} js={col['consensus']} not a mode of {vals}")

print(f"  alignments: {len(CASES)}   checks: {checks}   failures: {fails}")
