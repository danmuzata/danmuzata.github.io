"""Emit the NCBI genetic code tables straight from Biopython.

Typing 20 codon tables by hand is 1280 opportunities for a typo that no
reviewer would catch. These are generated, and the test suite re-derives
them from the same source.
"""
from Bio.Data import CodonTable
import json, textwrap

WANT = [1, 2, 3, 4, 5, 6, 9, 10, 11, 12, 13, 14, 16, 21, 22, 23, 24, 25, 26, 33]
BASES = "TCAG"
out = {}
for tid in WANT:
    t = CodonTable.unambiguous_dna_by_id[tid]
    aa = []
    for a in BASES:
        for b in BASES:
            for c in BASES:
                codon = a + b + c
                if codon in t.stop_codons:
                    aa.append("*")
                else:
                    aa.append(t.forward_table[codon])
    out[tid] = {
        "name": t.names[0],
        "aa": "".join(aa),
        "starts": sorted(t.start_codons),
        "stops": sorted(t.stop_codons),
    }

lines = ["  /* NCBI genetic code tables, generated from Biopython "
         f"{__import__('Bio').__version__} by",
         "     scripts/gen_codes.py. The amino acid string is indexed TCAG x TCAG x TCAG,",
         "     the same order the NCBI tables use, so index = 16*b1 + 4*b2 + b3. */",
         "  var CODE_ORDER = \"TCAG\";",
         "  var GENETIC_CODES = {"]
for tid in WANT:
    d = out[tid]
    lines.append(f'    {tid}: {{')
    lines.append(f'      name: {json.dumps(d["name"])},')
    lines.append(f'      aa: {json.dumps(d["aa"])},')
    lines.append(f'      starts: {json.dumps(d["starts"])},')
    lines.append(f'      stops: {json.dumps(d["stops"])}')
    lines.append(f'    }}{"," if tid != WANT[-1] else ""}')
lines.append("  };")
print("\n".join(lines))
