"""Cross-check SeqAlign's scores against Biopython's PairwiseAligner.

Only the optimal SCORE is compared, never the particular alignment: when
several alignments tie, each implementation picks one by its own
tie-breaking rule and both are correct. The score is the invariant.
"""
import json, random, subprocess

JS = r"""
const A=require("/home/danny/PROJECTS/GITHUB_WEBSITE/DMMuzata/assets/js/align-core.js");
const cases=JSON.parse(process.argv[1]);
console.log(JSON.stringify(cases.map(c=>{
  const r=A.align(c.a,c.b,c.opts);
  if(!r.ok) return {ok:false, reason:r.reason};
  return {ok:true, score:r.score, alignedA:r.alignedA, alignedB:r.alignedB,
          identical:r.identical, gaps:r.gaps, length:r.length};
})));
"""

def biopython_score(a, b, mode, match, mismatch, gap, matrix=None):
    from Bio import Align
    al = Align.PairwiseAligner()
    al.mode = mode
    al.open_gap_score = gap          # linear: open == extend
    al.extend_gap_score = gap
    al.end_insertion_score = gap
    al.end_deletion_score = gap
    if matrix:
        from Bio.Align import substitution_matrices
        al.substitution_matrix = substitution_matrices.load(matrix)
    else:
        al.match_score = match
        al.mismatch_score = mismatch
    return al.score(a, b)

random.seed(4242)
def rnd(alpha, n): return "".join(random.choice(alpha) for _ in range(n))
NT, AA = "ACGT", "ACDEFGHIKLMNPQRSTVWY"

cases = []
# hand-chosen edge cases
fixed = [
    ("ACGTACGT", "ACGTACGT", "nucleotide", None),
    ("ACGTACGT", "TGCATGCA", "nucleotide", None),
    ("ACGTACGT", "ACGT",     "nucleotide", None),
    ("AAAA",     "AAAAAAAA", "nucleotide", None),
    ("ACGTTTTTACGT", "ACGTACGT", "nucleotide", None),
    ("A", "A", "nucleotide", None),
    ("A", "C", "nucleotide", None),
    ("MKWVTFISLLFLFSSAYS", "MKWVTFISLLFLFSSAYS", "protein", "BLOSUM62"),
    ("MKWVTFISLLFLFSSAYS", "MKWVTLISLLFLFSSAYS", "protein", "BLOSUM62"),
    ("MKWVTFISLLFLFSSAYS", "MKWVTFISLLSSAYS",    "protein", "BLOSUM62"),
    ("MQIFVKTLTGKTITLEVEPSDTIENVK", "MQIFVKTLTGKTITLEVESSDTIENVK", "protein", "BLOSUM62"),
    ("ACDEFGHIKL", "WYVTSRQPNM", "protein", "BLOSUM62"),
    ("MKWVTFISLL", "MKWVTFISLL", "protein", None),
]
for a, b, typ, mat in fixed:
    cases.append({"a": a, "b": b, "type": typ, "matrix": mat})
# random pairs
for _ in range(30):
    cases.append({"a": rnd(NT, random.randint(8, 60)), "b": rnd(NT, random.randint(8, 60)),
                  "type": "nucleotide", "matrix": None})
for _ in range(30):
    cases.append({"a": rnd(AA, random.randint(8, 50)), "b": rnd(AA, random.randint(8, 50)),
                  "type": "protein", "matrix": "BLOSUM62"})
for _ in range(10):
    cases.append({"a": rnd(AA, random.randint(8, 40)), "b": rnd(AA, random.randint(8, 40)),
                  "type": "protein", "matrix": "PAM250"})

checks = fails = 0
for mode in ("global", "local"):
    for gap in (-5, -2, -8):
        payload = []
        for c in cases:
            o = {"type": c["type"], "mode": mode, "gap": gap}
            if c["matrix"]:
                o["matrix"] = c["matrix"]
            else:
                o["match"] = 2 if c["type"] == "nucleotide" else 1
                o["mismatch"] = -3 if c["type"] == "nucleotide" else -1
            payload.append({"a": c["a"], "b": c["b"], "opts": o})
        got = json.loads(subprocess.check_output(
            ["node", "-e", JS, json.dumps(payload)], text=True))
        for c, g, pl in zip(cases, got, payload):
            checks += 1
            want = biopython_score(c["a"], c["b"], mode,
                                   pl["opts"].get("match"), pl["opts"].get("mismatch"),
                                   gap, c["matrix"])
            if not g["ok"] or abs(g["score"] - want) > 1e-9:
                fails += 1
                print(f"  {mode} gap={gap} {c['type']:10s} {c['a'][:18]:20s} {c['b'][:18]:20s} "
                      f"js={g.get('score')} bio={want}")
            # the ungapped alignment must equal the original residues
            if g["ok"]:
                checks += 1
                ua = g["alignedA"].replace("-", "")
                ub = g["alignedB"].replace("-", "")
                a_clean = c["a"].upper()
                b_clean = c["b"].upper()
                if ua not in a_clean or ub not in b_clean:
                    fails += 1
                    print(f"  UNGAPPED MISMATCH {mode} {c['a'][:16]} -> {ua[:16]}")
print(f"  cases: {len(cases)}   checks: {checks}   failures: {fails}")
