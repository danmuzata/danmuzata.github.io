"""Emit protein substitution matrices from Biopython, for SeqAlign.

BLOSUM62 alone is 576 integers. Typing them is not a reasonable thing to
ask of a reviewer, so they are generated and the test suite re-derives
them from the same source.
"""
from Bio.Align import substitution_matrices
import Bio

WANT = ["BLOSUM62", "BLOSUM45", "BLOSUM80", "PAM250"]
print(f"  /* Protein substitution matrices, generated from Biopython {Bio.__version__}")
print("     by scripts/gen_matrices.py. Stored as a flat object keyed 'XY' so a")
print("     lookup is one property access and symmetry is explicit in the data. */")
print("  var MATRICES = {")
blocks = []
for name in WANT:
    m = substitution_matrices.load(name)
    alpha = "".join(m.alphabet)
    pairs = []
    for a in alpha:
        for b in alpha:
            pairs.append(f'"{a}{b}":{int(m[a, b])}')
    blocks.append(
        f'    {name}: {{\n'
        f'      name: "{name}",\n'
        f'      alphabet: "{alpha}",\n'
        f'      s: {{{",".join(pairs)}}}\n'
        f'    }}'
    )
print(",\n".join(blocks))
print("  };")
