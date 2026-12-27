/* ==========================================================================
   SeqBench — protein analysis core
   Danny Muzata · https://danmuzata.github.io/tools/seqbench.html

   Pure functions, no DOM. The test harness requires this in Node and checks
   every number against Biopython's ProtParam, so the page and the library
   have to agree before anything ships.
   ========================================================================== */

(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.ProteinTools = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* Reference tables. Generated from Biopython 1.86 rather than retyped:
     the test harness compares this page's numbers against that same
     library, so a transcription slip here would be a silent disagreement. */

  // Average residue masses (free amino acid minus one water), Da
  var AA_RESIDUE = {"A": 71.0779, "C": 103.1429, "D": 115.0874, "E": 129.114, "F": 147.1738, "G": 57.0513, "H": 137.1393, "I": 113.1576, "K": 128.1723, "L": 113.1576, "M": 131.196, "N": 114.1026, "P": 97.1152, "Q": 128.1292, "R": 156.1857, "S": 87.0773, "T": 101.1039, "V": 99.131, "W": 186.2099, "Y": 163.1732};
  var WATER = 18.0153;

  /* Monoisotopic masses, generated from Biopython 1.86 by
     scripts/gen_mono.py. Residue mass = free amino acid - monoisotopic water.
     Monoisotopic mass uses the lightest stable isotope of each element and is
     what a high-resolution mass spectrometer reports for a small peptide;
     average mass uses isotopic abundances and is what a protein is weighed as. */
  var WATER_MONO = 18.0105646;
  var AA_RESIDUE_MONO = {
    A: 71.037113,
    C: 103.009184,
    D: 115.026943,
    E: 129.042593,
    F: 147.068414,
    G: 57.021463,
    H: 137.058912,
    I: 113.084064,
    K: 128.094963,
    L: 113.084064,
    M: 131.040484,
    N: 114.042927,
    P: 97.052764,
    Q: 128.058577,
    R: 156.101111,
    S: 87.032028,
    T: 101.047678,
    V: 99.068414,
    W: 186.079313,
    Y: 163.063328
  };

  // Kyte & Doolittle 1982 hydropathy
  var KD = {"A": 1.8, "C": 2.5, "D": -3.5, "E": -3.5, "F": 2.8, "G": -0.4, "H": -3.2, "I": 4.5, "K": -3.9, "L": 3.8, "M": 1.9, "N": -3.5, "P": -1.6, "Q": -3.5, "R": -4.5, "S": -0.8, "T": -0.7, "V": 4.2, "W": -0.9, "Y": -1.3};

  // Guruprasad et al. 1990 dipeptide instability weights
  var DIWV = {
    A: {"A": 1.0, "C": 44.94, "D": -7.49, "E": 1.0, "F": 1.0, "G": 1.0, "H": -7.49, "I": 1.0, "K": 1.0, "L": 1.0, "M": 1.0, "N": 1.0, "P": 20.26, "Q": 1.0, "R": 1.0, "S": 1.0, "T": 1.0, "V": 1.0, "W": 1.0, "Y": 1.0},
    C: {"A": 1.0, "C": 1.0, "D": 20.26, "E": 1.0, "F": 1.0, "G": 1.0, "H": 33.6, "I": 1.0, "K": 1.0, "L": 20.26, "M": 33.6, "N": 1.0, "P": 20.26, "Q": -6.54, "R": 1.0, "S": 1.0, "T": 33.6, "V": -6.54, "W": 24.68, "Y": 1.0},
    D: {"A": 1.0, "C": 1.0, "D": 1.0, "E": 1.0, "F": -6.54, "G": 1.0, "H": 1.0, "I": 1.0, "K": -7.49, "L": 1.0, "M": 1.0, "N": 1.0, "P": 1.0, "Q": 1.0, "R": -6.54, "S": 20.26, "T": -14.03, "V": 1.0, "W": 1.0, "Y": 1.0},
    E: {"A": 1.0, "C": 44.94, "D": 20.26, "E": 33.6, "F": 1.0, "G": 1.0, "H": -6.54, "I": 20.26, "K": 1.0, "L": 1.0, "M": 1.0, "N": 1.0, "P": 20.26, "Q": 20.26, "R": 1.0, "S": 20.26, "T": 1.0, "V": 1.0, "W": -14.03, "Y": 1.0},
    F: {"A": 1.0, "C": 1.0, "D": 13.34, "E": 1.0, "F": 1.0, "G": 1.0, "H": 1.0, "I": 1.0, "K": -14.03, "L": 1.0, "M": 1.0, "N": 1.0, "P": 20.26, "Q": 1.0, "R": 1.0, "S": 1.0, "T": 1.0, "V": 1.0, "W": 1.0, "Y": 33.601},
    G: {"A": -7.49, "C": 1.0, "D": 1.0, "E": -6.54, "F": 1.0, "G": 13.34, "H": 1.0, "I": -7.49, "K": -7.49, "L": 1.0, "M": 1.0, "N": -7.49, "P": 1.0, "Q": 1.0, "R": 1.0, "S": 1.0, "T": -7.49, "V": 1.0, "W": 13.34, "Y": -7.49},
    H: {"A": 1.0, "C": 1.0, "D": 1.0, "E": 1.0, "F": -9.37, "G": -9.37, "H": 1.0, "I": 44.94, "K": 24.68, "L": 1.0, "M": 1.0, "N": 24.68, "P": -1.88, "Q": 1.0, "R": 1.0, "S": 1.0, "T": -6.54, "V": 1.0, "W": -1.88, "Y": 44.94},
    I: {"A": 1.0, "C": 1.0, "D": 1.0, "E": 44.94, "F": 1.0, "G": 1.0, "H": 13.34, "I": 1.0, "K": -7.49, "L": 20.26, "M": 1.0, "N": 1.0, "P": -1.88, "Q": 1.0, "R": 1.0, "S": 1.0, "T": 1.0, "V": -7.49, "W": 1.0, "Y": 1.0},
    K: {"A": 1.0, "C": 1.0, "D": 1.0, "E": 1.0, "F": 1.0, "G": -7.49, "H": 1.0, "I": -7.49, "K": 1.0, "L": -7.49, "M": 33.6, "N": 1.0, "P": -6.54, "Q": 24.64, "R": 33.6, "S": 1.0, "T": 1.0, "V": -7.49, "W": 1.0, "Y": 1.0},
    L: {"A": 1.0, "C": 1.0, "D": 1.0, "E": 1.0, "F": 1.0, "G": 1.0, "H": 1.0, "I": 1.0, "K": -7.49, "L": 1.0, "M": 1.0, "N": 1.0, "P": 20.26, "Q": 33.6, "R": 20.26, "S": 1.0, "T": 1.0, "V": 1.0, "W": 24.68, "Y": 1.0},
    M: {"A": 13.34, "C": 1.0, "D": 1.0, "E": 1.0, "F": 1.0, "G": 1.0, "H": 58.28, "I": 1.0, "K": 1.0, "L": 1.0, "M": -1.88, "N": 1.0, "P": 44.94, "Q": -6.54, "R": -6.54, "S": 44.94, "T": -1.88, "V": 1.0, "W": 1.0, "Y": 24.68},
    N: {"A": 1.0, "C": -1.88, "D": 1.0, "E": 1.0, "F": -14.03, "G": -14.03, "H": 1.0, "I": 44.94, "K": 24.68, "L": 1.0, "M": 1.0, "N": 1.0, "P": -1.88, "Q": -6.54, "R": 1.0, "S": 1.0, "T": -7.49, "V": 1.0, "W": -9.37, "Y": 1.0},
    P: {"A": 20.26, "C": -6.54, "D": -6.54, "E": 18.38, "F": 20.26, "G": 1.0, "H": 1.0, "I": 1.0, "K": 1.0, "L": 1.0, "M": -6.54, "N": 1.0, "P": 20.26, "Q": 20.26, "R": -6.54, "S": 20.26, "T": 1.0, "V": 20.26, "W": -1.88, "Y": 1.0},
    Q: {"A": 1.0, "C": -6.54, "D": 20.26, "E": 20.26, "F": -6.54, "G": 1.0, "H": 1.0, "I": 1.0, "K": 1.0, "L": 1.0, "M": 1.0, "N": 1.0, "P": 20.26, "Q": 20.26, "R": 1.0, "S": 44.94, "T": 1.0, "V": -6.54, "W": 1.0, "Y": -6.54},
    R: {"A": 1.0, "C": 1.0, "D": 1.0, "E": 1.0, "F": 1.0, "G": -7.49, "H": 20.26, "I": 1.0, "K": 1.0, "L": 1.0, "M": 1.0, "N": 13.34, "P": 20.26, "Q": 20.26, "R": 58.28, "S": 44.94, "T": 1.0, "V": 1.0, "W": 58.28, "Y": -6.54},
    S: {"A": 1.0, "C": 33.6, "D": 1.0, "E": 20.26, "F": 1.0, "G": 1.0, "H": 1.0, "I": 1.0, "K": 1.0, "L": 1.0, "M": 1.0, "N": 1.0, "P": 44.94, "Q": 20.26, "R": 20.26, "S": 20.26, "T": 1.0, "V": 1.0, "W": 1.0, "Y": 1.0},
    T: {"A": 1.0, "C": 1.0, "D": 1.0, "E": 20.26, "F": 13.34, "G": -7.49, "H": 1.0, "I": 1.0, "K": 1.0, "L": 1.0, "M": 1.0, "N": -14.03, "P": 1.0, "Q": -6.54, "R": 1.0, "S": 1.0, "T": 1.0, "V": 1.0, "W": -14.03, "Y": 1.0},
    V: {"A": 1.0, "C": 1.0, "D": -14.03, "E": 1.0, "F": 1.0, "G": -7.49, "H": 1.0, "I": 1.0, "K": -1.88, "L": 1.0, "M": 1.0, "N": 1.0, "P": 20.26, "Q": 1.0, "R": 1.0, "S": 1.0, "T": -7.49, "V": 1.0, "W": 1.0, "Y": -6.54},
    W: {"A": -14.03, "C": 1.0, "D": 1.0, "E": 1.0, "F": 1.0, "G": -9.37, "H": 24.68, "I": 1.0, "K": 1.0, "L": 13.34, "M": 24.68, "N": 13.34, "P": 1.0, "Q": 1.0, "R": 1.0, "S": 1.0, "T": -14.03, "V": -7.49, "W": 1.0, "Y": 1.0},
    Y: {"A": 24.68, "C": 1.0, "D": 24.68, "E": -6.54, "F": 1.0, "G": -7.49, "H": 13.34, "I": 1.0, "K": 1.0, "L": 1.0, "M": 44.94, "N": 1.0, "P": 13.34, "Q": 1.0, "R": -15.91, "S": 1.0, "T": -7.49, "V": 1.0, "W": -9.37, "Y": 13.34}
  };

  // Isoelectric point pKa values (Bjellqvist, as Biopython ships them)
  var POS_PK = {"H": 5.98, "K": 10.0, "Nterm": 7.5, "R": 12.0};
  var NEG_PK = {"C": 9.0, "Cterm": 3.55, "D": 4.05, "E": 4.45, "Y": 10.0};
  var PK_CTERM = {"D": 4.55, "E": 4.75};
  var PK_NTERM = {"A": 7.59, "E": 7.7, "M": 7.0, "P": 8.36, "S": 6.93, "T": 6.82, "V": 7.44};

  // Atom counts per residue (the free amino acid minus one water),
  // for the molecular formula. Checked against the mass table below.
  var AA_ATOMS = {
    A: {"C": 3, "H": 5, "N": 1, "O": 1, "S": 0},
    C: {"C": 3, "H": 5, "N": 1, "O": 1, "S": 1},
    D: {"C": 4, "H": 5, "N": 1, "O": 3, "S": 0},
    E: {"C": 5, "H": 7, "N": 1, "O": 3, "S": 0},
    F: {"C": 9, "H": 9, "N": 1, "O": 1, "S": 0},
    G: {"C": 2, "H": 3, "N": 1, "O": 1, "S": 0},
    H: {"C": 6, "H": 7, "N": 3, "O": 1, "S": 0},
    I: {"C": 6, "H": 11, "N": 1, "O": 1, "S": 0},
    K: {"C": 6, "H": 12, "N": 2, "O": 1, "S": 0},
    L: {"C": 6, "H": 11, "N": 1, "O": 1, "S": 0},
    M: {"C": 5, "H": 9, "N": 1, "O": 1, "S": 1},
    N: {"C": 4, "H": 6, "N": 2, "O": 2, "S": 0},
    P: {"C": 5, "H": 7, "N": 1, "O": 1, "S": 0},
    Q: {"C": 5, "H": 8, "N": 2, "O": 2, "S": 0},
    R: {"C": 6, "H": 12, "N": 4, "O": 1, "S": 0},
    S: {"C": 3, "H": 5, "N": 1, "O": 2, "S": 0},
    T: {"C": 4, "H": 7, "N": 1, "O": 2, "S": 0},
    V: {"C": 5, "H": 9, "N": 1, "O": 1, "S": 0},
    W: {"C": 11, "H": 10, "N": 2, "O": 1, "S": 0},
    Y: {"C": 9, "H": 9, "N": 1, "O": 2, "S": 0}
  };

  var AA20 = "ACDEFGHIKLMNPQRSTVWY";

  /* Grouping used for the composition read-out. Cysteine sits with the polar
     residues here, as Expasy's ProtParam groups it. */
  var AA_CLASS = {
    A: "hydrophobic", V: "hydrophobic", L: "hydrophobic", I: "hydrophobic",
    M: "hydrophobic", P: "hydrophobic", G: "special",
    F: "aromatic", W: "aromatic", Y: "aromatic",
    S: "polar", T: "polar", C: "polar", N: "polar", Q: "polar",
    D: "acidic", E: "acidic",
    K: "basic", R: "basic", H: "basic"
  };

  var AA_NAME = {
    A: "Ala", R: "Arg", N: "Asn", D: "Asp", C: "Cys", E: "Glu", Q: "Gln",
    G: "Gly", H: "His", I: "Ile", L: "Leu", K: "Lys", M: "Met", F: "Phe",
    P: "Pro", S: "Ser", T: "Thr", W: "Trp", Y: "Tyr", V: "Val"
  };

  /* ------------------------------------------------------------- parsing */

  /* Protein FASTA often carries a trailing '*' for the stop and sometimes
     'X' for an unknown residue. Both are kept but excluded from any figure
     that needs a defined side chain, rather than quietly deleted. */
  /* Records are kept apart, not concatenated: fusing two chains together
     would report a molecular weight and a digest for a protein that does
     not exist. */
  function splitRecords(text) {
    var recs = [], cur = null;
    String(text == null ? "" : text).split(/\r?\n/).forEach(function (line) {
      var t = line.trim();
      if (t.charAt(0) === ">" || t.charAt(0) === ";") {
        cur = { header: t.slice(1).trim(), body: [] };
        recs.push(cur);
      } else {
        if (!cur) { cur = { header: "", body: [] }; recs.push(cur); }
        cur.body.push(line);
      }
    });
    return recs.filter(function (r) { return /\S/.test(r.body.join("")); });
  }

  function parseProtein(text, index) {
    var recs = splitRecords(text);
    var which = Math.max(0, Math.min(recs.length - 1, index || 0));
    var rec = recs[which] || { header: "", body: [] };
    var headers = rec.header ? [rec.header] : [];
    var upper = rec.body.join("").replace(/[\s\d]/g, "").toUpperCase();

    /* Gaps and stops are counted apart. A dash is alignment padding and a
       star is a terminator; lumping them together would let an aligned
       sequence look as though it were full of stop codons. */
    var clean = "", invalid = {}, unknown = 0, stops = 0, gaps = 0, internalStops = 0;
    for (var i = 0; i < upper.length; i++) {
      var ch = upper.charAt(i);
      if (AA20.indexOf(ch) !== -1) clean += ch;
      else if (ch === "X" || ch === "B" || ch === "Z" || ch === "J" || ch === "U" || ch === "O") {
        clean += ch; unknown++;
      } else if (ch === "*") {
        stops++;
        if (upper.slice(i + 1).replace(/[^A-Z*]/g, "").length) internalStops++;
      } else if (ch === "-" || ch === ".") {
        gaps++;
      } else {
        invalid[ch] = (invalid[ch] || 0) + 1;
      }
    }
    return {
      header: headers.length ? headers[0] : "",
      headerCount: headers.length,
      recordCount: recs.length,
      recordIndex: which,
      records: recs.map(function (r, i) {
        return { index: i, header: r.header || "record " + (i + 1) };
      }),
      sequence: clean,
      defined: clean.replace(/[^ACDEFGHIKLMNPQRSTVWY]/g, ""),
      unknownCount: unknown,
      stopsRemoved: stops,
      internalStops: internalStops,
      gapsRemoved: gaps,
      rawLength: rec.body.join("").replace(/\s/g, "").length,
      parsedLength: clean.length,
      /* Fraction of parsed residues that have a defined side chain. Every
         property below is computed from those only, so this is the number
         that says how much of the molecule the figures actually describe. */
      coverage: clean.length ? clean.replace(/[^ACDEFGHIKLMNPQRSTVWY]/g, "").length / clean.length : null,
      invalid: invalid,
      invalidCount: Object.keys(invalid).reduce(function (n, k) { return n + invalid[k]; }, 0)
    };
  }

  /* Is this nucleotide or protein? A, C, G and T are all amino acids too, so
     the call is made on how overwhelmingly the sequence is built from them.
     The page exposes an override, because a heuristic should never be the
     last word on what someone pasted. */
  /* A sequence of only A, C, G and T is valid DNA *and* a valid peptide
     (Ala-Cys-Gly-Thr). A confident guess hides that, so the caller is told
     the reading is contested and can ask instead of assuming. */
  function readingIsAmbiguous(seq) {
    var s = String(seq || "").toUpperCase().replace(/[^A-Z]/g, "");
    if (!s.length) return false;
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      // must be readable as a nucleotide AND as an amino acid
      if ("ACGT".indexOf(ch) === -1) return false;
      if (AA20.indexOf(ch) === -1) return false;
    }
    return true;
  }

  function detectType(seq) {
    var s = String(seq || "").toUpperCase().replace(/[^A-Z*]/g, "");
    if (!s.length) return { type: "empty", confidence: 0 };
    var nt = 0;
    for (var i = 0; i < s.length; i++) {
      if ("ACGTUN".indexOf(s.charAt(i)) !== -1) nt++;
    }
    var frac = nt / s.length;
    if (frac >= 0.9 && s.length >= 12) return { type: "nucleotide", confidence: frac };
    return { type: "protein", confidence: 1 - frac };
  }

  /* --------------------------------------------------------- composition */

  function composition(protein) {
    var counts = {}, i;
    for (i = 0; i < AA20.length; i++) counts[AA20.charAt(i)] = 0;
    var other = 0;
    for (i = 0; i < protein.length; i++) {
      var ch = protein.charAt(i);
      if (counts[ch] === undefined) other++;
      else counts[ch]++;
    }
    var defined = protein.length - other;
    var rows = AA20.split("").map(function (a) {
      return {
        aa: a, name: AA_NAME[a], cls: AA_CLASS[a], count: counts[a],
        percent: defined ? counts[a] / defined * 100 : 0
      };
    });
    var byClass = {};
    rows.forEach(function (r) {
      byClass[r.cls] = (byClass[r.cls] || 0) + r.count;
    });
    return { counts: counts, rows: rows, other: other, defined: defined, byClass: byClass };
  }

  /* ----------------------------------------------------------- the basics */

  function molecularWeight(protein, opts) {
    if (opts && opts.monoisotopic) return molecularWeightMono(protein);
    var seq = protein.replace(/[^ACDEFGHIKLMNPQRSTVWY]/g, "");
    if (!seq.length) return null;
    var sum = 0;
    for (var i = 0; i < seq.length; i++) sum += AA_RESIDUE[seq.charAt(i)];
    return sum + WATER;
  }

  /* Monoisotopic mass uses the lightest stable isotope of each element,
     which is what a high-resolution instrument reports for a peptide.
     Average mass, above, uses isotopic abundances and is what the whole
     protein weighs. Both add one water for the free termini. */
  function molecularWeightMono(protein) {
    var seq = String(protein || "").toUpperCase().replace(/[^ACDEFGHIKLMNPQRSTVWY]/g, "");
    if (!seq.length) return null;
    var sum = 0;
    for (var i = 0; i < seq.length; i++) sum += AA_RESIDUE_MONO[seq.charAt(i)];
    return sum + WATER_MONO;
  }

  function molecularFormula(protein) {
    var seq = protein.replace(/[^ACDEFGHIKLMNPQRSTVWY]/g, "");
    if (!seq.length) return null;
    var atoms = { C: 0, H: 2, N: 0, O: 1, S: 0 };   // the terminating water
    for (var i = 0; i < seq.length; i++) {
      var a = AA_ATOMS[seq.charAt(i)];
      atoms.C += a.C; atoms.H += a.H; atoms.N += a.N; atoms.O += a.O; atoms.S += a.S;
    }
    var text = ["C", "H", "N", "O", "S"].filter(function (e) { return atoms[e]; })
      .map(function (e) { return e + atoms[e]; }).join("");
    return { atoms: atoms, text: text, total: atoms.C + atoms.H + atoms.N + atoms.O + atoms.S };
  }

  function aromaticity(protein) {
    var c = composition(protein);
    if (!c.defined) return null;
    return (c.counts.Y + c.counts.W + c.counts.F) / c.defined;
  }

  function gravy(protein) {
    var seq = protein.replace(/[^ACDEFGHIKLMNPQRSTVWY]/g, "");
    if (!seq.length) return null;
    var sum = 0;
    for (var i = 0; i < seq.length; i++) sum += KD[seq.charAt(i)];
    return sum / seq.length;
  }

  /* Guruprasad et al. 1990. Above 40 the protein is predicted unstable. */
  function instabilityIndex(protein) {
    var seq = protein.replace(/[^ACDEFGHIKLMNPQRSTVWY]/g, "");
    if (seq.length < 2) return null;
    var score = 0;
    for (var i = 0; i < seq.length - 1; i++) {
      score += DIWV[seq.charAt(i)][seq.charAt(i + 1)];
    }
    return (10.0 / seq.length) * score;
  }

  /* Ikai 1980: relative volume occupied by the aliphatic side chains. */
  function aliphaticIndex(protein) {
    var c = composition(protein);
    if (!c.defined) return null;
    var p = function (a) { return c.counts[a] / c.defined * 100; };
    return p("A") + 2.9 * p("V") + 3.9 * (p("I") + p("L"));
  }

  function secondaryStructureFraction(protein) {
    var c = composition(protein);
    if (!c.defined) return null;
    var frac = function (set) {
      var n = 0;
      for (var i = 0; i < set.length; i++) n += c.counts[set.charAt(i)];
      return n / c.defined;
    };
    return { helix: frac("EMALK"), turn: frac("NPGSD"), sheet: frac("VIYFWLT") };
  }

  /* Gill & von Hippel 1989, as ProtParam applies it. */
  function extinctionCoefficient(protein) {
    var c = composition(protein);
    var reduced = c.counts.W * 5500 + c.counts.Y * 1490;
    var cystines = reduced + Math.floor(c.counts.C / 2) * 125;
    var mw = molecularWeight(protein);
    return {
      reduced: reduced,
      cystines: cystines,
      // absorbance of a 1 g/L solution through 1 cm
      a280Reduced: mw ? reduced / mw : null,
      a280Cystines: mw ? cystines / mw : null
    };
  }

  /* --------------------------------------------------------- charge / pI */

  /* Henderson-Hasselbalch over the ionisable groups, with the Bjellqvist pKa
     set and the terminal corrections, matching Biopython exactly. */
  function chargeAtPH(protein, pH) {
    var seq = protein.replace(/[^ACDEFGHIKLMNPQRSTVWY]/g, "");
    if (!seq.length) return null;
    var c = composition(seq);
    var pos = { Nterm: POS_PK.Nterm, K: POS_PK.K, R: POS_PK.R, H: POS_PK.H };
    var neg = { Cterm: NEG_PK.Cterm, D: NEG_PK.D, E: NEG_PK.E, C: NEG_PK.C, Y: NEG_PK.Y };
    var nterm = seq.charAt(0), cterm = seq.charAt(seq.length - 1);
    if (PK_NTERM[nterm] !== undefined) pos.Nterm = PK_NTERM[nterm];
    if (PK_CTERM[cterm] !== undefined) neg.Cterm = PK_CTERM[cterm];

    var count = function (k) { return k === "Nterm" || k === "Cterm" ? 1 : c.counts[k]; };

    var positive = 0, k;
    for (k in pos) positive += count(k) * (1 / (Math.pow(10, pH - pos[k]) + 1));
    var negative = 0;
    for (k in neg) negative += count(k) * (1 / (Math.pow(10, neg[k] - pH) + 1));
    return positive - negative;
  }

  /* Isoelectric point by bisection.

     The bracket is the full pH 0-14 range rather than Biopython's 4.05-12.
     That narrower window silently returns its own boundary for sequences
     whose pI lies outside it: poly-arginine came back as 11.99997, which is
     the ceiling, not an answer. Inside the window both brackets converge on
     the same root, so ordinary proteins are unaffected.

     If the charge does not change sign across the whole range there is no
     pI under this model, and null is returned rather than a boundary. */
  function isoelectricPoint(protein) {
    var seq = protein.replace(/[^ACDEFGHIKLMNPQRSTVWY]/g, "");
    if (!seq.length) return null;

    var min = 0, max = 14;
    var qLow = chargeAtPH(seq, min), qHigh = chargeAtPH(seq, max);
    if (qLow === null || qHigh === null) return null;
    // the root must be bracketed: positive at low pH, negative at high pH
    if (qLow <= 0 || qHigh >= 0) return null;

    var pH = (min + max) / 2;
    while (max - min > 0.0001) {
      if (chargeAtPH(seq, pH) > 0) min = pH; else max = pH;
      pH = (min + max) / 2;
    }
    return pH;
  }

  function chargeCurve(protein, from, to, step) {
    from = from === undefined ? 0 : from;
    to = to === undefined ? 14 : to;
    step = step || 0.25;
    var points = [];
    for (var pH = from; pH <= to + 1e-9; pH += step) {
      points.push({ pH: Math.round(pH * 1000) / 1000, charge: chargeAtPH(protein, pH) });
    }
    return points;
  }

  /* ------------------------------------------------------- hydropathy plot */

  function hydropathyWindow(protein, window) {
    var seq = protein.replace(/[^ACDEFGHIKLMNPQRSTVWY]/g, "");
    if (!window) window = seq.length >= 60 ? 9 : Math.max(3, Math.floor(seq.length / 5) | 1);
    if (window > seq.length) window = seq.length;
    if (window < 1) return { window: 0, points: [] };
    var points = [];
    for (var i = 0; i + window <= seq.length; i++) {
      var sum = 0;
      for (var j = 0; j < window; j++) sum += KD[seq.charAt(i + j)];
      points.push({ position: i + Math.floor(window / 2) + 1, value: sum / window });
    }
    return { window: window, points: points };
  }

  /* --------------------------------------------------------------- digest */

  /* Specificities as the common references state them. "notBefore" encodes
     the proline rule: trypsin does not cut K-P or R-P. */
  var ENZYMES = [
    { id: "trypsin", name: "Trypsin", after: "KR", notBefore: "P" },
    { id: "trypsin-p", name: "Trypsin (no Pro rule)", after: "KR", notBefore: "" },
    { id: "lysc", name: "Lys-C", after: "K", notBefore: "" },
    { id: "argc", name: "Arg-C", after: "R", notBefore: "P" },
    { id: "chymotrypsin", name: "Chymotrypsin (high specificity)", after: "FYW", notBefore: "P" },
    { id: "chymotrypsin-low", name: "Chymotrypsin (low specificity)", after: "FYWLM", notBefore: "P" },
    { id: "gluc", name: "Glu-C (V8, phosphate)", after: "E", notBefore: "P" },
    { id: "gluc-de", name: "Glu-C (V8, bicarbonate)", after: "DE", notBefore: "P" },
    { id: "aspn", name: "Asp-N", before: "D" },
    { id: "cnbr", name: "CNBr", after: "M", notBefore: "" }
  ];

  function enzymeById(id) {
    for (var i = 0; i < ENZYMES.length; i++) if (ENZYMES[i].id === id) return ENZYMES[i];
    return ENZYMES[0];
  }

  /* Returns peptides with 1-based coordinates, mass and pI. missedCleavages
     adds the longer peptides you get when a site is skipped, which is what a
     real digest produces and what a search engine expects. */
  /* In-silico digest.

     opts: { missed, monoisotopic, minLength, maxLength }

     Peptides at 0 missed cleavages tile the protein exactly: their spans
     are contiguous and their masses sum to the protein plus one water per
     bond broken. Peptides WITH missed cleavages overlap those, so the two
     sets must never be mixed when checking that identity. `fullDigest`
     below holds only the 0-missed set, which is the one that tiles. */
  function digest(protein, enzymeId, opts) {
    if (typeof opts === "number") opts = { missed: opts };
    opts = opts || {};
    var seq = protein.replace(/[^ACDEFGHIKLMNPQRSTVWY]/g, "");
    var enz = enzymeById(enzymeId);
    var missed = Math.max(0, Math.min(5, opts.missed || 0));
    var mono = !!opts.monoisotopic;
    var minLen = typeof opts.minLength === "number" ? opts.minLength : 0;
    var maxLen = typeof opts.maxLength === "number" ? opts.maxLength : Infinity;
    var massOf = function (s) { return mono ? molecularWeightMono(s) : molecularWeight(s); };

    if (!seq.length) {
      return { enzyme: enz, peptides: [], fullDigest: [], sites: 0, missed: missed,
               monoisotopic: mono, length: 0, coverage: null, filtered: 0,
               minLength: minLen, maxLength: maxLen };
    }

    // cut positions: index of the first residue of the next peptide
    var cuts = [0];
    for (var i = 0; i < seq.length - 1; i++) {
      if (enz.after) {
        if (enz.after.indexOf(seq.charAt(i)) !== -1 &&
            (!enz.notBefore || enz.notBefore.indexOf(seq.charAt(i + 1)) === -1)) cuts.push(i + 1);
      } else if (enz.before) {
        if (enz.before.indexOf(seq.charAt(i + 1)) !== -1) cuts.push(i + 1);
      }
    }
    cuts.push(seq.length);

    var all = [], full = [];
    for (var a = 0; a < cuts.length - 1; a++) {
      for (var m = 0; m <= missed && a + 1 + m < cuts.length; m++) {
        var s0 = cuts[a], e0 = cuts[a + 1 + m];
        var pep = seq.slice(s0, e0);
        if (!pep) continue;
        var rec = {
          start: s0 + 1,
          end: e0,
          length: pep.length,
          missed: m,
          sequence: pep,
          mass: massOf(pep),
          monoisotopic: mono,
          pi: isoelectricPoint(pep)
        };
        all.push(rec);
        if (m === 0) full.push(rec);
      }
    }

    var kept = all.filter(function (q) { return q.length >= minLen && q.length <= maxLen; });

    /* Coverage: the share of residues that appear in at least one kept
       peptide. With filters off this is 1; with a length filter it says how
       much of the protein you would actually see. */
    var seen = new Array(seq.length);
    kept.forEach(function (q) {
      for (var j = q.start - 1; j < q.end; j++) seen[j] = 1;
    });
    var covered = 0;
    for (var k = 0; k < seq.length; k++) if (seen[k]) covered++;

    return {
      enzyme: enz,
      peptides: kept,
      fullDigest: full,
      sites: cuts.length - 2,
      missed: missed,
      monoisotopic: mono,
      length: seq.length,
      coverage: seq.length ? covered / seq.length : null,
      coveredResidues: covered,
      filtered: all.length - kept.length,
      minLength: minLen,
      maxLength: maxLen === Infinity ? null : maxLen
    };
  }


  /* ---------------------------------------------------------------- misc */

  function toFasta(header, seq, width) {
    width = width || 60;
    var out = ">" + (header || "protein") + "\n";
    for (var i = 0; i < seq.length; i += width) out += seq.substr(i, width) + "\n";
    return out;
  }

  return {
    AA20: AA20,
    AA_NAME: AA_NAME,
    AA_CLASS: AA_CLASS,
    ENZYMES: ENZYMES,
    KD: KD,
    parseProtein: parseProtein,
    splitRecords: splitRecords,
    detectType: detectType,
    readingIsAmbiguous: readingIsAmbiguous,
    composition: composition,
    molecularWeight: molecularWeight,
    molecularWeightMono: molecularWeightMono,
    WATER: WATER,
    WATER_MONO: WATER_MONO,
    molecularFormula: molecularFormula,
    aromaticity: aromaticity,
    gravy: gravy,
    instabilityIndex: instabilityIndex,
    aliphaticIndex: aliphaticIndex,
    secondaryStructureFraction: secondaryStructureFraction,
    extinctionCoefficient: extinctionCoefficient,
    chargeAtPH: chargeAtPH,
    isoelectricPoint: isoelectricPoint,
    chargeCurve: chargeCurve,
    hydropathyWindow: hydropathyWindow,
    digest: digest,
    toFasta: toFasta
  };
});
