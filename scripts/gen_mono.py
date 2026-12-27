"""Emit monoisotopic residue masses from Biopython, for SeqBench.

Residue mass = free amino acid monoisotopic mass - monoisotopic water.
Generated rather than typed: 20 six-decimal constants is 120 digits that
no reviewer would check by eye.
"""
from Bio.Data import IUPACData
import Bio

AA20 = "ACDEFGHIKLMNPQRSTVWY"
WATER = 18.0105646
free = IUPACData.monoisotopic_protein_weights
print(f"  /* Monoisotopic masses, generated from Biopython {Bio.__version__} by")
print("     scripts/gen_mono.py. Residue mass = free amino acid - monoisotopic water.")
print("     Monoisotopic mass uses the lightest stable isotope of each element and is")
print("     what a high-resolution mass spectrometer reports for a small peptide;")
print("     average mass uses isotopic abundances and is what a protein is weighed as. */")
print(f"  var WATER_MONO = {WATER};")
print("  var AA_RESIDUE_MONO = {")
rows = [f'    {a}: {free[a] - WATER:.6f}' for a in AA20]
print(",\n".join(rows))
print("  };")
