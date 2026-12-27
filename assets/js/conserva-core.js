/* ==========================================================================
   Conserva — conservation and alignment explorer, core
   Danny Muzata · https://danmuzata.github.io/tools/conserva.html

   Describes the variation present in an alignment you already have. It does
   not build alignments, and it does not infer evolutionary rate.

   The central number is Shannon entropy per column:

       H = -sum over residues of p * log2(p)

   computed over the valid non-gap characters of that column, where p is a
   residue's share of those characters. H is in bits: 0 when every sequence
   agrees, log2(K) when all K canonical residues are equally represented.

   Two things this measure is not, both of which it is routinely mistaken for:

   1. It is NOT an evolutionary rate. Every sequence counts once, so twenty
      near-identical sequences from one clade outvote one distant homologue
      twenty to one, and the column looks conserved because the sample is
      redundant, not because the site is constrained. A rate estimate needs
      a tree and a substitution model. There is no tree here.

   2. A conserved column is NOT a functional site. Conservation is evidence
      of constraint of some kind, and constraint has many causes: folding,
      binding, expression, or simply that the sequences share an ancestor
      too recently for anything to have changed.
   ========================================================================== */

(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ConservaTools = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var NT_CANON = "ACGT";
  var AA_CANON = "ACDEFGHIKLMNPQRSTVWY";
  var GAPS = "-.~";

  /* A ceiling on the work a tab will do. 4,000 rows of 10,000 columns is
     40 million cells, well past what a browser should attempt. */
  var MAX_CELLS = 4000000;

  function isGap(c) { return GAPS.indexOf(c) !== -1; }

  /* ---------------------------------------------------------- parsing */

  /* An aligned FASTA. Rows must be equal length: that is what "aligned"
     means, and silently padding a short row would invent residues. */
  function parseAlignment(text) {
    var rows = [], cur = null;
    String(text || "").split(/\r?\n/).forEach(function (line) {
      var t = line.trim();
      if (t.charAt(0) === ">" || t.charAt(0) === ";") {
        cur = { id: t.slice(1).trim(), parts: [] };
        rows.push(cur);
      } else if (t.length) {
        if (!cur) { cur = { id: "sequence 1", parts: [] }; rows.push(cur); }
        cur.parts.push(t.replace(/\s+/g, ""));
      }
    });
    var seqs = rows.map(function (r, i) {
      return { id: r.id || "sequence " + (i + 1), seq: r.parts.join("").toUpperCase() };
    }).filter(function (r) { return r.seq.length; });

    if (!seqs.length) {
      return { ok: false, reason: "empty",
               message: "No sequences found. Paste an aligned FASTA." };
    }
    if (seqs.length < 2) {
      return { ok: false, reason: "single-sequence",
               message: "An alignment needs at least two sequences. One sequence has nothing " +
                 "to be conserved against." };
    }
    var width = seqs[0].seq.length;
    var ragged = seqs.filter(function (r) { return r.seq.length !== width; });
    if (ragged.length) {
      var lens = seqs.map(function (r) { return r.seq.length; });
      return { ok: false, reason: "ragged",
               message: "Rows are not all the same length (" +
                 Math.min.apply(null, lens) + " to " + Math.max.apply(null, lens) +
                 " characters), so this is not an alignment. Conserva analyses an alignment " +
                 "you already have; it does not build one. Align the sequences first, then " +
                 "paste the result.",
               lengths: lens,
               raggedIds: ragged.map(function (r) { return r.id; }).slice(0, 10) };
    }
    if (seqs.length * width > MAX_CELLS) {
      return { ok: false, reason: "too-large",
               message: seqs.length + " sequences of " + width + " columns is " +
                 (seqs.length * width).toLocaleString("en-US") + " cells, over the " +
                 MAX_CELLS.toLocaleString("en-US") + " limit for an in-browser analysis." };
    }
    return { ok: true, rows: seqs, width: width, count: seqs.length };
  }

  function detectAlphabet(rows) {
    var nt = 0, total = 0;
    rows.forEach(function (r) {
      for (var i = 0; i < r.seq.length; i++) {
        var c = r.seq.charAt(i);
        if (isGap(c)) continue;
        total++;
        if ("ACGTUN".indexOf(c) !== -1) nt++;
      }
    });
    if (!total) return { type: "nucleotide", confidence: 0 };
    var frac = nt / total;
    return frac >= 0.9
      ? { type: "nucleotide", confidence: frac }
      : { type: "protein", confidence: 1 - frac };
  }

  function canonicalFor(type) { return type === "protein" ? AA_CANON : NT_CANON; }

  /* ------------------------------------------------------------ columns */

  /* One pass per column. Characters are sorted into three bins and the bins
     never mix:
       canonical  a residue of the declared alphabet; these drive entropy
       other      a non-gap character outside it (X, N, B, Z, *, U ...)
       gap        -, . or ~
     Entropy is computed over the canonical characters alone, so the
     frequencies sum to exactly one over those, and normalised conservation
     cannot leave [0, 1] because a column can hold at most K distinct ones. */
  function analyseColumn(rows, index, canon, opts) {
    var counts = {}, canonTotal = 0, other = 0, gaps = 0, otherCounts = {};
    for (var r = 0; r < rows.length; r++) {
      var c = rows[r].seq.charAt(index);
      if (isGap(c)) { gaps++; continue; }
      if (canon.indexOf(c) !== -1) {
        counts[c] = (counts[c] || 0) + 1;
        canonTotal++;
      } else {
        other++;
        otherCounts[c] = (otherCounts[c] || 0) + 1;
      }
    }
    var depth = rows.length;
    var gapFraction = depth ? gaps / depth : null;
    var coverage = depth ? (depth - gaps) / depth : null;

    var frequencies = {}, entropy = null, conservation = null;
    var distinct = Object.keys(counts).length;

    if (canonTotal > 0) {
      var h = 0;
      Object.keys(counts).forEach(function (aa) {
        var p = counts[aa] / canonTotal;
        frequencies[aa] = p;
        h -= p * Math.log(p) / Math.LN2;
      });
      /* floating point can leave H at -0 or a hair below zero for a pure
         column; clamp so the reported value is exactly 0 there. */
      entropy = h < 1e-12 ? 0 : h;
      conservation = 1 - entropy / (Math.log(canon.length) / Math.LN2);
      if (conservation < 0) conservation = 0;
      if (conservation > 1) conservation = 1;
    }

    /* A column is reportable only if enough of it is real data. Everything
       else is N/A, never zero: an all-gap column is not a conserved one. */
    var minCanonical = opts && opts.minCanonical ? opts.minCanonical : 1;
    var enough = canonTotal >= minCanonical && canonTotal >= 1;
    var maxGap = opts && typeof opts.maxGapFraction === "number" ? opts.maxGapFraction : 1;
    var belowGapThreshold = gapFraction !== null && gapFraction <= maxGap + 1e-12;

    var consensus = consensusOf(counts, canonTotal, canon);

    return {
      column: index + 1,
      depth: depth,
      gaps: gaps,
      gapFraction: gapFraction,
      coverage: coverage,
      canonicalCount: canonTotal,
      otherCount: other,
      otherCounts: otherCounts,
      counts: counts,
      frequencies: frequencies,
      distinct: distinct,
      entropy: enough ? entropy : null,
      conservation: enough ? conservation : null,
      consensus: consensus.residue,
      consensusFraction: consensus.fraction,
      consensusTied: consensus.tied,
      reportable: enough,
      passesGapFilter: belowGapThreshold,
      included: enough && belowGapThreshold
    };
  }

  /* Consensus tie rule, stated so the output is reproducible: the most
     frequent canonical residue wins; on an exact tie the alphabetically
     first of the tied residues is taken, and the column is marked tied so
     the arbitrariness is visible rather than hidden. */
  function consensusOf(counts, total, canon) {
    if (!total) return { residue: null, fraction: null, tied: false };
    var best = -1, winners = [];
    canon.split("").forEach(function (aa) {
      var n = counts[aa] || 0;
      if (n > best) { best = n; winners = [aa]; }
      else if (n === best && n > 0) winners.push(aa);
    });
    if (best <= 0) return { residue: null, fraction: null, tied: false };
    return { residue: winners[0], fraction: best / total, tied: winners.length > 1 };
  }

  function analyse(rows, options) {
    var opts = options || {};
    var type = opts.type === "protein" ? "protein" : "nucleotide";
    var canon = canonicalFor(type);
    var width = rows[0].seq.length;
    var columns = [];
    for (var i = 0; i < width; i++) columns.push(analyseColumn(rows, i, canon, opts));

    var included = columns.filter(function (c) { return c.included; });
    var meanEntropy = included.length
      ? included.reduce(function (s, c) { return s + c.entropy; }, 0) / included.length : null;
    var meanConservation = included.length
      ? included.reduce(function (s, c) { return s + c.conservation; }, 0) / included.length : null;

    return {
      type: type,
      canonical: canon,
      maxEntropy: Math.log(canon.length) / Math.LN2,
      width: width,
      depth: rows.length,
      columns: columns,
      includedCount: included.length,
      excludedByGap: columns.filter(function (c) {
        return c.reportable && !c.passesGapFilter; }).length,
      unreportable: columns.filter(function (c) { return !c.reportable; }).length,
      meanEntropy: meanEntropy,
      meanConservation: meanConservation,
      consensus: columns.map(function (c) {
        return c.included && c.consensus ? c.consensus : "-"; }).join("")
    };
  }

  /* ------------------------------------------------- reference mapping */

  /* Alignment column number and reference residue number are different
     things and are never conflated. A reference row containing gaps has
     fewer residues than the alignment has columns, so a column where the
     reference is gapped maps to no reference position at all: null, not
     the previous residue's number. */
  function referenceMap(rows, referenceIndex) {
    var ref = rows[referenceIndex];
    if (!ref) return [];
    var pos = 0, out = [];
    for (var i = 0; i < ref.seq.length; i++) {
      var c = ref.seq.charAt(i);
      var gapped = isGap(c);
      if (!gapped) pos++;
      out.push({
        column: i + 1,
        referencePosition: gapped ? null : pos,
        referenceResidue: gapped ? null : c
      });
    }
    return out;
  }

  function referenceLength(rows, referenceIndex) {
    var ref = rows[referenceIndex];
    if (!ref) return 0;
    var n = 0;
    for (var i = 0; i < ref.seq.length; i++) if (!isGap(ref.seq.charAt(i))) n++;
    return n;
  }

  /* ------------------------------------------------------------ window */

  /* A centred moving average over included columns only. Excluded columns
     break the series rather than contributing a zero, because a run of
     all-gap columns is missing data, not a stretch of zero entropy. */
  function smooth(columns, key, size) {
    var w = Math.max(1, Math.floor(size || 1));
    if (w <= 1) {
      return columns.map(function (c) {
        return { column: c.column, value: c.included ? c[key] : null };
      });
    }
    var half = Math.floor(w / 2);
    return columns.map(function (c, i) {
      var sum = 0, n = 0;
      for (var j = i - half; j <= i + half; j++) {
        if (j < 0 || j >= columns.length) continue;
        var d = columns[j];
        if (!d.included || d[key] === null) continue;
        sum += d[key]; n++;
      }
      return { column: c.column, value: n ? sum / n : null, contributing: n };
    });
  }

  return {
    NT_CANON: NT_CANON,
    AA_CANON: AA_CANON,
    GAPS: GAPS,
    MAX_CELLS: MAX_CELLS,
    isGap: isGap,
    parseAlignment: parseAlignment,
    detectAlphabet: detectAlphabet,
    canonicalFor: canonicalFor,
    analyseColumn: analyseColumn,
    analyse: analyse,
    consensusOf: consensusOf,
    referenceMap: referenceMap,
    referenceLength: referenceLength,
    smooth: smooth
  };
});
