/* ==========================================================================
   SeqBench — page wiring
   Walks a sequence along DNA -> RNA -> protein, rendering whichever stages
   the input can reach. No network calls: the sequence never leaves the tab.
   ========================================================================== */

(function () {
  "use strict";

  var N = window.DNATools;
  var P = window.ProteinTools;
  if (!N || !P) return;

  var $ = function (id) { return document.getElementById(id); };
  var input = $("cdInput");
  var messages = $("cdMessages");
  var results = $("cdResults");
  var flow = $("cdFlow");
  var typeSel = $("cdType");

  /* Synthetic demo: a 133-codon ORF at 38-439 inside untranslated flanks,
     written with a GC-rich middle so the sliding window has something to
     show. Not a real gene. */
  var EXAMPLE_DNA = ">synthetic_demo | 483 bp | not a real gene\n" + [
    "GCATGGATATTTAAAGACTAATTGATCGGGATTGGCTATGTATGAAACTATCGTTAACAG",
    "ATTCACTATGAATGATCATGTATTTTTTATGTCTATGACAAAAAAGATAGATCTTTATTA",
    "CACTTTGAAATCAACACTATGTACTCTTACTATGATTTTGCGGGCTCCTCGAGCGGGAAG",
    "GGTGCGCTCCGGCGGTCACCAGGGTTGCCTGTCGACCCCGCTGAGGACCAGGGACCGGCG",
    "AAGCCTCGCTGAGCGAGTGAGCGGACAGCCACCCGACGAGCGTGTGAGGGCCTCGAGGTC",
    "CGCACCCCCGGTGGAGGCGGGACACACTTTCTACTCTAACATATTGCATAACCAAAGTAC",
    "TATACAAATGAGATCATGTATAAATTCTGTTTTAAAGTTTTGTAGATGTCTTACATATAG",
    "AAATTTGGAATTCTACTAACATAGTCACATTGGCAACTCTATGTTCTCGGCGGACTAACT",
    "AAC"
  ].join("\n");

  /* The same synthetic gene as mRNA, so the RNA entry point can be tried
     without hand-editing T to U. */
  var EXAMPLE_RNA = ">synthetic_demo_mRNA | transcribed from the example gene\n" +
    EXAMPLE_DNA.split("\n").slice(1).join("\n").replace(/T/g, "U");

  /* Four short records, deliberately mixed, to show that records are kept
     apart and that type detection is per record. */
  var EXAMPLE_MULTI = [
    ">rec1_gene | synthetic, 60 bp, contains a short ORF",
    "ATGAAACCCGGGTTTACTAGCCATCATTGGAAACGCTAACTGATTACCGGTTAATAGCCA",
    ">rec2_gene | synthetic, 48 bp, GC-rich",
    "ATGGCCGGCGCCGGCCTGCTGGCCGGCGCCTGCGGCCTGTGGTGCTAA",
    ">rec3_gene | synthetic, 45 bp, AT-rich",
    "ATGAAATTTAAATTTAAATTTAAAATTATTTAAATTTAAATTTTAA",
    ">rec4_gene | synthetic, 36 bp, no stop in frame 1",
    "ATGCATCATCATCATCATCATCATCATCATCATCAT"
  ].join("\n");

  /* Human ubiquitin, UniProt P0CG48 residues 1-76: a short, very well
     characterised protein, useful because its published figures are easy to
     look up and check this page against. */
  var EXAMPLE_PROTEIN = ">ubiquitin | human, UniProt P0CG48 residues 1-76\n" +
    "MQIFVKTLTGKTITLEVEPSDTIENVKAKIQDKEGIPPDQQRLIFAGKQLEDGRTLSDYN\nIQKESTLHLVLRLRGG";

  /* ---------------------------------------------------------- utilities */

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function num(n, dp) {
    if (n === null || n === undefined || !isFinite(n)) return "\u2014";
    return Number(n).toFixed(dp === undefined ? 1 : dp);
  }
  function int(n) {
    if (n === null || n === undefined || !isFinite(n)) return "\u2014";
    return Math.round(n).toLocaleString("en-US");
  }
  function notice(kind, html) {
    return '<p class="dna-notice' + (kind ? " dna-notice--" + kind : "") + '">' + html + "</p>";
  }
  function stat(value, unit, label, title) {
    return '<div class="dna-stat"' + (title ? ' title="' + esc(title) + '"' : "") +
      '><span class="dna-stat-value">' + esc(value) +
      (unit ? ' <span class="dna-stat-unit">' + esc(unit) + "</span>" : "") +
      '</span><span class="dna-stat-label">' + esc(label) + "</span></div>";
  }
  function panel(title, note, bodyHtml, copyTarget) {
    return '<div class="dna-panel"><div class="dna-panel-head"><h3>' + esc(title) + "</h3>" +
      (note ? '<span class="dna-panel-note">' + esc(note) + "</span>" : "") +
      (copyTarget ? '<button type="button" class="dna-copy" data-copy="' + esc(copyTarget) + '">Copy</button>' : "") +
      "</div>" + bodyHtml + "</div>";
  }
  function bar(label, count, total, cls) {
    var pct = total ? count / total * 100 : 0;
    return '<div class="dna-bar-row"><span class="dna-bar-base">' + esc(label) + "</span>" +
      '<span class="dna-bar-track"><span class="dna-bar-fill' + (cls ? " " + cls : "") +
      '" style="width:' + pct.toFixed(2) + '%"></span></span>' +
      '<span class="dna-bar-num">' + int(count) + "  " + num(pct, 1) + "%</span></div>";
  }
  function markProtein(protein) {
    var out = "";
    for (var i = 0; i < protein.length; i++) {
      var aa = protein.charAt(i);
      if (aa === "*") out += '<span class="aa-stop">*</span>';
      else if (aa === "M") out += '<span class="aa-start">M</span>';
      else if (aa === "X") out += '<span class="aa-x">X</span>';
      else out += aa;
    }
    return out;
  }

  /* Shared line-plot builder for the GC, hydropathy and charge traces.
     Hand-rolled SVG: three small line charts do not justify shipping a
     charting library to every visitor. */
  function linePlot(opts) {
    var pts = opts.points;
    if (!pts || pts.length < 2) return "";
    var W = 900, H = opts.height || 170, padL = 46, padR = 12, padT = 14, padB = 26;
    var xs = pts.map(function (p) { return p.x; });
    var ys = pts.map(function (p) { return p.y; });
    var xMin = Math.min.apply(null, xs), xMax = Math.max.apply(null, xs);
    var yMin = opts.yMin !== undefined ? opts.yMin : Math.min.apply(null, ys);
    var yMax = opts.yMax !== undefined ? opts.yMax : Math.max.apply(null, ys);
    if (yMax === yMin) { yMax += 1; yMin -= 1; }
    var X = function (v) { return padL + (v - xMin) / (xMax - xMin || 1) * (W - padL - padR); };
    var Y = function (v) { return padT + (yMax - v) / (yMax - yMin) * (H - padT - padB); };

    var grid = "";
    (opts.yTicks || []).forEach(function (v) {
      if (v < yMin || v > yMax) return;
      grid += '<line class="dna-plot-grid" x1="' + padL + '" y1="' + Y(v).toFixed(1) +
        '" x2="' + (W - padR) + '" y2="' + Y(v).toFixed(1) + '"/>' +
        '<text class="dna-plot-text" x="' + (padL - 7) + '" y="' + (Y(v) + 3).toFixed(1) +
        '" text-anchor="end">' + esc(opts.yFormat ? opts.yFormat(v) : v) + "</text>";
    });

    var ticks = "";
    [0, 0.25, 0.5, 0.75, 1].forEach(function (f) {
      var v = xMin + f * (xMax - xMin);
      ticks += '<text class="dna-plot-text" x="' + X(v).toFixed(1) + '" y="' + (H - 8) +
        '" text-anchor="' + (f === 0 ? "start" : f === 1 ? "end" : "middle") + '">' +
        esc(opts.xFormat ? opts.xFormat(v) : int(v)) + "</text>";
    });

    var zero = "";
    if (opts.zeroLine !== undefined && opts.zeroLine >= yMin && opts.zeroLine <= yMax) {
      zero = '<line class="dna-plot-mean" x1="' + padL + '" y1="' + Y(opts.zeroLine).toFixed(1) +
        '" x2="' + (W - padR) + '" y2="' + Y(opts.zeroLine).toFixed(1) + '"/>';
    }
    var marker = "";
    if (opts.marker !== undefined) {
      marker = '<line class="dna-plot-marker" x1="' + X(opts.marker).toFixed(1) + '" y1="' + padT +
        '" x2="' + X(opts.marker).toFixed(1) + '" y2="' + (H - padB) + '"/>' +
        '<text class="dna-plot-text" x="' + (X(opts.marker) + 4).toFixed(1) + '" y="' + (padT + 9) +
        '">' + esc(opts.markerLabel || "") + "</text>";
    }

    var d = pts.map(function (p, i) {
      return (i ? "L" : "M") + X(p.x).toFixed(1) + " " + Y(p.y).toFixed(1);
    }).join(" ");

    return '<svg class="dna-plot" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' +
      esc(opts.label || "plot") + '">' + grid + zero + marker +
      '<path class="dna-plot-line" d="' + d + '"/>' + ticks +
      '<text class="dna-plot-text" x="' + padL + '" y="' + (padT - 3) + '">' +
      esc(opts.yLabel || "") + "</text></svg>";
  }

  /* ------------------------------------------------------- stage: DNA/RNA */

  function nucleotideStage(dna, parsed, isRNA) {
    var comp = N.composition(dna);
    var gc = N.gcContent(dna);
    var tm = N.meltingTemp(dna);
    var mw = N.molecularWeightDNA(dna);
    var body = "";

    body += '<div class="dna-stats">' +
      stat(int(dna.length), isRNA ? "nt" : "bp", "Length") +
      stat(num(gc, 1), "%", "GC content") +
      stat(num(N.gcSkew(dna), 3), "", "GC skew") +
      stat(tm ? num(tm.celsius, 1) : "\u2014", "\u00b0C", "Tm, estimated", tm ? tm.method : "") +
      stat(mw ? num(mw / 1000, 1) : "\u2014", "kDa", "ssDNA mass") +
      "</div>";

    var bars = "";
    ["A", "C", "G", "T"].forEach(function (b) {
      bars += bar(isRNA && b === "T" ? "U" : b, comp[b], dna.length, "");
    });
    if (comp.ambiguous) bars += bar("other", comp.ambiguous, dna.length, "dna-bar-fill--muted");
    body += panel("Base composition", dna.length + " bases",
      '<div class="dna-bars">' + bars + "</div>");

    var w = N.gcWindow(dna, windowState.size || undefined, windowState.step || undefined);
    if (w.points.length > 1) {
      body += panel("GC content along the sequence",
        w.window + " bp window, " + w.step + " bp step",
        linePlot({
          points: w.points.map(function (p) { return { x: p.position, y: p.gc }; }),
          yMin: 0, yMax: 100, yTicks: [0, 25, 50, 75, 100], yLabel: "% GC",
          zeroLine: gc, label: "GC content along the sequence"
        }) +
        '<p class="dna-hint">The dashed line is the whole-sequence GC of ' + num(gc, 1) +
        "%. Each point is the GC of one window, plotted at its midpoint. " +
        "Window and step are set in the controls above; a window longer than the sequence " +
        "yields no points and the plot is omitted.</p>" +
        '<details class="dna-details"><summary>Plotted values as a table</summary>' +
        '<div class="dna-table-wrap"><table class="dna-table"><thead><tr><th>Position (bp)</th>' +
        "<th>GC (%)</th></tr></thead><tbody>" +
        w.points.map(function (q) {
          return "<tr><td>" + int(q.position) + "</td><td>" + num(q.gc, 2) + "</td></tr>";
        }).join("") + "</tbody></table></div></details>");
    } else {
      body += panel("GC content along the sequence", "",
        '<p class="dna-empty">The sliding window (' +
        (windowState.size || "auto") + " bp) is longer than this sequence, so there is " +
        "nothing to plot. Reduce the window size in the controls above.</p>");
    }

    body += panel("Reverse complement", "5\u2032\u21923\u2032 on the other strand",
      '<pre class="dna-seq" id="cdSeqRc">' + esc(N.reverseComplement(dna)) + "</pre>", "cdSeqRc");

    return body;
  }

  /* ----------------------------------------------------------- stage: RNA */

  function rnaStage(dna, orf, cfg) {
    var rna = N.transcribe(dna);
    var body = "";
    body += '<div class="dna-stats">' +
      stat(int(rna.length), "nt", "Transcript length") +
      stat(num(N.gcContent(dna), 1), "%", "GC content") +
      stat(int(Math.floor(rna.length / 3)), "", "Codons, frame 1") +
      "</div>";
    body += panel("mRNA", "T replaced by U; the coding strand transcribed as written",
      '<pre class="dna-seq" id="cdSeqMrna">' + esc(rna) + "</pre>", "cdSeqMrna");

    if (orf) {
      var usage = N.codonUsage(orf.nt, { code: cfg ? cfg.code : undefined });
      var coding = usage.rows.filter(function (r) { return !r.isStop; });
      var stops = usage.rows.filter(function (r) { return r.isStop; });

      var cells = coding.map(function (r) {
        var hot = r.rscu !== null && r.rscu > 1 ? " dna-codon--preferred" : "";
        return '<div class="dna-codon' + hot + '" title="' + esc(
            r.codon + " = " + r.aa + "; " + r.count + " of " + r.familyTotal +
            " in a family of " + r.familySize + "; RSCU " + (r.rscu === null ? "n/a" : r.rscu.toFixed(2))
          ) + '"><b>' + esc(r.codon.replace(/T/g, "U")) + " " + esc(r.aa) +
          "</b><span>" + r.count + " \u00b7 " + num(r.percent, 1) + "%</span>" +
          '<span class="dna-codon-rscu">RSCU ' + (r.rscu === null ? "\u2014" : num(r.rscu, 2)) + "</span></div>";
      }).join("");

      var note = usage.total + " codons, " + orf.frame + " " + int(orf.start) + "\u2013" + int(orf.end);
      body += panel("Codon usage of the selected ORF", note,
        '<p class="dna-hint">RSCU is the observed count divided by what equal use of that amino ' +
        "acid's synonymous codons would give, so 1 means no preference and above 1 means " +
        "preferred. It is a within-family measure and needs no reference organism. This is " +
        "<b>not</b> a codon adaptation index, which would require a reference usage table." +
        (stops.length ? " Stop codons are listed separately below." : "") +
        (usage.incompleteBases ? " The last " + usage.incompleteBases +
          " base(s) do not complete a codon and were not counted." : "") +
        (usage.unresolvedCodons ? " " + usage.unresolvedCodons +
          " codon(s) contain ambiguity that no single residue resolves." : "") +
        "</p>" +
        '<div class="dna-codon-grid">' + cells + "</div>" +
        (stops.length
          ? '<p class="dna-hint" style="margin-top:12px">Stop codons: ' +
            stops.map(function (r) {
              return "<b>" + esc(r.codon.replace(/T/g, "U")) + "</b> \u00d7" + r.count;
            }).join(", ") + "</p>"
          : ""));
    }
    return body;
  }

  /* ------------------------------------------------------- stage: protein */

  function proteinStage(protein, sourceNote, parsed) {
    var defined = protein.replace(/[^ACDEFGHIKLMNPQRSTVWY]/g, "");
    if (!defined.length) {
      return '<p class="dna-empty">No defined residues to analyse.</p>';
    }
    var c = P.composition(protein);
    var mw = P.molecularWeight(protein);
    var pi = P.isoelectricPoint(protein);
    var ec = P.extinctionCoefficient(protein);
    var ii = P.instabilityIndex(protein);
    var ai = P.aliphaticIndex(protein);
    var gv = P.gravy(protein);
    var ss = P.secondaryStructureFraction(protein);
    var formula = P.molecularFormula(protein);
    var body = "";

    if (sourceNote) body += notice("", sourceNote);

    /* Every figure below is computed from residues with a defined side
       chain. When some of the chain is X/B/Z/J/U/O those residues are not
       in the sum, so the weight is the weight of a shorter molecule than
       the one pasted. Saying "619.78 Da" without saying that would be a
       precise answer to a question nobody asked. */
    var partial = parsed && parsed.coverage !== null && parsed.coverage < 1;
    if (partial) {
      var missing = parsed.parsedLength - defined.length;
      body += notice("warn",
        "<b>Partial estimate.</b> " + missing + " of " + parsed.parsedLength +
        " residues have no defined side chain, so they are excluded from every figure below. " +
        "The values describe the remaining " + defined.length + " residues (" +
        num(parsed.coverage * 100, 1) + "% coverage), not the molecule as pasted \u2014 the " +
        "molecular weight in particular is lower than the real one by however much the " +
        "missing residues weigh.");
    }

    body += '<div class="dna-stats">' +
      stat(int(defined.length), "aa", partial ? "Defined length" : "Length",
        partial ? parsed.parsedLength + " residues parsed, " + defined.length + " with a defined side chain" : "") +
      stat((partial ? "~" : "") + num(mw / 1000, 2), "kDa",
        partial ? "Weight, partial" : "Molecular weight",
        (mw ? mw.toFixed(2) + " Da" : "") + (partial ? " \u2014 defined residues only" : "")) +
      stat(num(pi, 2), "", "Theoretical pI") +
      stat(num(gv, 3), "", "GRAVY") +
      stat(num(ii, 2), "", "Instability index",
        ii === null ? "" : (ii > 40 ? "above 40: predicted unstable" : "40 or below: predicted stable")) +
      stat(num(ai, 1), "", "Aliphatic index") +
      "</div>";

    if (ii !== null) {
      body += notice(ii > 40 ? "warn" : "",
        "Instability index " + num(ii, 2) + " \u2014 " +
        (ii > 40 ? "above 40, so this sequence is <b>predicted unstable</b> in a test tube."
                 : "40 or below, so this sequence is <b>predicted stable</b>.") +
        " Guruprasad et al. 1990; a prediction from dipeptide composition, not a measurement.");
    }

    /* -- composition -- */
    var classOrder = ["hydrophobic", "aromatic", "polar", "acidic", "basic", "special"];
    var classBars = classOrder.map(function (k) {
      return bar(k, c.byClass[k] || 0, c.defined, "dna-bar-fill--" + k);
    }).join("");
    var cells = c.rows.map(function (r) {
      return '<div class="dna-codon" title="' + esc(r.name) + '"><b>' + esc(r.aa) + " " + esc(r.name) +
        "</b><span>" + r.count + " \u00b7 " + num(r.percent, 1) + "%</span></div>";
    }).join("");
    body += panel("Amino acid composition",
      c.defined + " defined residues" + (c.other ? ", " + c.other + " unknown" : ""),
      '<div class="dna-bars dna-bars--labelled">' + classBars + "</div>" +
      '<div class="dna-codon-grid" style="margin-top:14px">' + cells + "</div>");

    /* -- physical properties -- */
    body += panel("Physical properties", "",
      '<div class="dna-table-wrap"><table class="dna-table"><tbody>' +
      row("Molecular weight", num(mw, 2) + " Da") +
      row("Molecular formula", formula
        ? formula.text + " (" + int(formula.total) + " atoms)" +
          (partial ? ' <span class="dna-partial">defined residues only</span>' : "")
        : "\u2014") +
      row("Theoretical pI", num(pi, 2)) +
      row("Net charge at pH 7.0", num(P.chargeAtPH(protein, 7), 2)) +
      row("Net charge at pH 7.4", num(P.chargeAtPH(protein, 7.4), 2)) +
      row("Extinction coefficient, reduced Cys", int(ec.reduced) + " M\u207b\u00b9 cm\u207b\u00b9" +
        (ec.a280Reduced ? " \u00b7 A280 " + num(ec.a280Reduced, 3) + " for 1 g/L" : "")) +
      row("Extinction coefficient, all Cys paired", int(ec.cystines) + " M\u207b\u00b9 cm\u207b\u00b9" +
        (ec.a280Cystines ? " \u00b7 A280 " + num(ec.a280Cystines, 3) + " for 1 g/L" : "")) +
      row("Aromaticity", num(P.aromaticity(protein), 3)) +
      row("GRAVY", num(gv, 3) + (gv > 0 ? " (hydrophobic overall)" : " (hydrophilic overall)")) +
      row("Aliphatic index", num(ai, 2)) +
      row("Helix-forming residues", num(ss.helix * 100, 1) + "%  (E, M, A, L, K)") +
      row("Turn-forming residues", num(ss.turn * 100, 1) + "%  (N, P, G, S, D)") +
      row("Sheet-forming residues", num(ss.sheet * 100, 1) + "%  (V, I, Y, F, W, L, T)") +
      "</tbody></table></div>");

    /* -- hydropathy -- */
    var hw = P.hydropathyWindow(protein);
    if (hw.points.length > 1) {
      body += panel("Hydropathy", "Kyte \u0026 Doolittle, " + hw.window + "-residue window",
        linePlot({
          points: hw.points.map(function (p) { return { x: p.position, y: p.value }; }),
          yMin: -4.5, yMax: 4.5, yTicks: [-4, -2, 0, 2, 4], yLabel: "hydropathy",
          zeroLine: 0, label: "Kyte and Doolittle hydropathy along the sequence"
        }) +
        '<p class="dna-hint">Above the dashed line is hydrophobic. A run above about 1.6 over 19 residues is the usual rough signal for a membrane-spanning helix.</p>');
    }

    /* -- charge curve -- */
    var curve = P.chargeCurve(protein, 0, 14, 0.2);
    body += panel("Net charge against pH", "pI " + num(pi, 2),
      linePlot({
        points: curve.map(function (p) { return { x: p.pH, y: p.charge }; }),
        yTicks: [-40, -20, -10, 0, 10, 20, 40], yLabel: "net charge",
        zeroLine: 0, marker: pi, markerLabel: "pI " + num(pi, 2),
        xFormat: function (v) { return "pH " + v.toFixed(1); },
        label: "Net charge of the protein across pH"
      }));

    /* -- sequence -- */
    body += panel("Protein sequence", defined.length + " aa",
      '<pre class="dna-seq" id="cdSeqProtein">' + markProtein(protein) + "</pre>", "cdSeqProtein");

    /* -- digest -- */
    var enzOptions = P.ENZYMES.map(function (e) {
      return '<option value="' + esc(e.id) + '"' + (e.id === digestState.enzyme ? " selected" : "") +
        ">" + esc(e.name) + "</option>";
    }).join("");
    body += panel("In-silico digest", "",
      '<div class="dna-controls">' +
      '<label class="dna-opt" for="cdEnzyme" style="margin-left:0">Enzyme ' +
      '<select id="cdEnzyme" class="dna-select">' + enzOptions + "</select></label>" +
      '<label class="dna-opt" for="cdMissed">Missed cleavages ' +
      '<input type="number" id="cdMissed" min="0" max="3" step="1" value="' + digestState.missed + '"></label>' +
      '<label class="dna-opt" for="cdPepMin">Peptide length ' +
      '<input type="number" id="cdPepMin" min="0" max="500" step="1" value="' + digestState.minLength + '" title="minimum, 0 for no limit"> to ' +
      '<input type="number" id="cdPepMax" min="0" max="500" step="1" value="' + digestState.maxLength + '" title="maximum, 0 for no limit"> aa</label>' +
      '<label class="dna-opt dna-opt--check" for="cdMono">' +
      '<input type="checkbox" id="cdMono"' + (digestState.monoisotopic ? " checked" : "") + '>' +
      "Monoisotopic mass</label>" +
      "</div><div id=\"cdDigestOut\"></div>");

    return body;

    function row(k, v) {
      return "<tr><th>" + esc(k) + "</th><td>" + v + "</td></tr>";
    }
  }

  var digestState = { enzyme: "trypsin", missed: 0, monoisotopic: false,
                      minLength: 0, maxLength: 0 };

  /* Every analysis setting in one place, so the report and the exports can
     state exactly what produced the numbers. */
  function settings() {
    return {
      code: parseInt(($("cdCode") || {}).value, 10) || N.DEFAULT_CODE,
      mode: ($("cdOrfMode") || {}).value === "stop-stop" ? "stop-stop" : "start-stop",
      altStarts: !!(($("cdAltStarts") || {}).checked),
      minAa: Math.max(1, parseInt($("cdMinOrf").value, 10) || 30)
    };
  }

  function renderDigest(protein) {
    var out = $("cdDigestOut");
    if (!out) return;
    var d = P.digest(protein, digestState.enzyme, {
      missed: digestState.missed,
      monoisotopic: digestState.monoisotopic,
      minLength: digestState.minLength || 0,
      maxLength: digestState.maxLength || Infinity
    });
    if (!d.peptides.length) {
      out.innerHTML = '<p class="dna-empty">No peptides match these settings.</p>';
      return;
    }
    var sorted = d.peptides.slice().sort(function (a, b) { return a.start - b.start || a.end - b.end; });
    var rows = sorted.slice(0, 200).map(function (q) {
      return "<tr><td>" + int(q.start) + "\u2013" + int(q.end) + "</td><td>" + q.length +
        "</td><td>" + num(q.mass, d.monoisotopic ? 4 : 2) + "</td><td>" + num(q.pi, 2) +
        "</td><td>" + q.missed + '</td><td class="dna-td-seq">' + esc(q.sequence) + "</td></tr>";
    }).join("");
    var lengths = sorted.map(function (q) { return q.length; });

    /* The reconstruction identity holds only for the zero-missed set, which
       tiles the protein. Peptides with missed cleavages overlap it, so
       mixing the two and summing masses is meaningless. */
    var rule = d.enzyme.before
      ? "cuts before " + d.enzyme.before.split("").join(", ")
      : "cuts after " + d.enzyme.after.split("").join(", ") +
        (d.enzyme.notBefore ? ", but not before " + d.enzyme.notBefore.split("").join(" or ") : "");

    out.innerHTML =
      '<p class="dna-hint"><b>' + esc(d.enzyme.name) + "</b> \u2014 " + esc(rule) + ". " +
      d.sites + " cleavage site" + (d.sites === 1 ? "" : "s") + " in " + int(d.length) +
      " residues, giving " + d.fullDigest.length + " peptide" +
      (d.fullDigest.length === 1 ? "" : "s") + " at zero missed cleavages. Showing " +
      d.peptides.length + " at up to " + d.missed + " missed cleavage" +
      (d.missed === 1 ? "" : "s") +
      (d.filtered ? ", with " + d.filtered + " outside the length filter" : "") +
      ". Shortest " + Math.min.apply(null, lengths) + " aa, longest " +
      Math.max.apply(null, lengths) + " aa. Sequence coverage " +
      num(d.coverage * 100, 1) + "%." +
      (sorted.length > 200 ? " The table shows the first 200." : "") + "</p>" +
      '<p class="dna-hint">Masses are <b>' +
      (d.monoisotopic ? "monoisotopic" : "average") + "</b> " +
      (d.monoisotopic
        ? "(lightest stable isotope of each element), which is what a high-resolution instrument reports for a peptide."
        : "(weighted by isotopic abundance), which is what the intact protein weighs.") +
      " Each peptide is neutral and carries one water; no ion or adduct is assumed, so these are " +
      "not <i>m/z</i> values. The zero-missed peptides tile the protein exactly and their masses " +
      "sum to the protein plus one water per bond broken; peptides with missed cleavages overlap " +
      "them, so the two sets must not be mixed when checking that.</p>" +
      '<div class="dna-table-wrap"><table class="dna-table"><thead><tr>' +
      "<th>Position</th><th>aa</th><th>Mass (Da)</th><th>pI</th><th>Missed</th><th>Peptide</th>" +
      "</tr></thead><tbody>" + rows + "</tbody></table></div>";
  }


  /* ------------------------------------------------------------ assembly */

  var VERSION = "1.1.0";
  var windowState = { size: 0, step: 0 };   // 0 means "choose from the length"
  var state = { protein: "", name: "sequence", report: "", record: 0, last: null };

  /* ---- CSV safety -------------------------------------------------------
     A cell beginning =, +, -, @, tab or CR is executed as a formula when the
     file is opened in Excel, Numbers or Sheets. A FASTA header is attacker-
     supplied text, so every cell is prefixed with an apostrophe in that case
     and quoted. This is the standard mitigation, applied on the way out. */
  function csvCell(v) {
    if (v === null || v === undefined) return "";
    var s = String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }
  function csvRows(rows) {
    return rows.map(function (r) { return r.map(csvCell).join(","); }).join("\r\n") + "\r\n";
  }

  function stageBlock(id, step, title, subtitle, bodyHtml) {
    return '<div class="card dna-stage" id="' + id + '">' +
      '<div class="dna-stage-head"><span class="dna-stage-step">' + esc(step) + "</span>" +
      "<h2>" + esc(title) + "</h2>" +
      '<span class="dna-stage-sub">' + esc(subtitle) + "</span></div>" +
      bodyHtml + "</div>";
  }

  function setFlow(active) {
    flow.querySelectorAll(".dogma-step").forEach(function (li) {
      var on = active.indexOf(li.getAttribute("data-stage")) !== -1;
      li.classList.toggle("is-active", on);
      li.setAttribute("aria-disabled", on ? "false" : "true");
    });
    flow.hidden = false;
  }

  /* When several FASTA records are pasted, one is analysed and the rest are
     offered. They are never concatenated: the join would invent codons and
     report a molecule nobody has. */
  function recordBanner(recs, active) {
    if (recs.length < 2) return "";
    var opts = recs.map(function (r) {
      return '<option value="' + r.index + '"' + (r.index === active ? " selected" : "") +
        ">" + esc((r.index + 1) + ". " + r.header) + "</option>";
    }).join("");
    return '<div class="dna-records">' +
      "<p>" + recs.length + " sequences pasted. They are analysed one at a time \u2014 joining them " +
      "would invent codons across the seam and report a molecule that is in none of them." +
      "</p><label class=\"dna-opt\" for=\"cdRecord\">Analysing " +
      '<select id="cdRecord" class="dna-select">' + opts + "</select></label></div>";
  }

  function analyze() {
    var raw = input.value;
    var choice = typeSel.value;
    state.record = Math.max(0, state.record || 0);
    var detected = P.detectType(N.parseInput(raw, state.record).sequence || raw);
    var kind = choice === "auto" ? detected.type : choice;
    var msgs = "";

    if (detected.type === "empty") {
      messages.innerHTML = notice("error", "Paste a sequence first, or load one of the examples.");
      results.hidden = true; flow.hidden = true;
      return;
    }

    if (choice === "auto" && kind === "nucleotide" && detected.confidence < 1) {
      msgs += notice("", "Read as a nucleotide sequence (" + num(detected.confidence * 100, 0) +
        "% A/C/G/T/U/N). Use <b>Read as</b> above to force a different reading.");
    }

    /* The other direction, which used to pass without comment: a sequence
       that is mostly A/C/G/T/U/N but carries a few other letters falls
       below the nucleotide threshold and is read as protein. That is often
       a nucleotide sequence with typos in it, so it is worth saying. */
    if (choice === "auto" && kind === "protein" && detected.confidence < 0.5) {
      var ntPct = (1 - detected.confidence) * 100;
      msgs += notice("warn", "Read as a <b>protein</b>, but " + num(ntPct, 0) +
        "% of these characters are nucleotide codes. If this is meant to be DNA or RNA, the " +
        "remaining characters are stray and the reading frame will be wrong \u2014 check them, " +
        "or force the reading with <b>Read as</b> above.");
    }

    /* A, C, G and T are all amino acid codes too, so an ACGT-only string is
       a valid peptide as well as valid DNA. The DNA reading is almost always
       the intended one, which is why this is a note and not a prompt \u2014 but
       the reader is told, because the page cannot know. */
    if (choice === "auto" &&
        P.readingIsAmbiguous(N.parseInput(raw, state.record).sequence)) {
      msgs += notice("", "This sequence contains only A, C, G and T, which also spell a valid " +
        "peptide (Ala-Cys-Gly-Thr). It has been read as <b>" + kind +
        "</b>; switch with <b>Read as</b> if that is wrong.");
    }

    var html = "";

    if (kind === "protein") {
      var pp = P.parseProtein(raw, state.record);
      state.record = pp.recordIndex;
      if (!pp.defined.length) {
        messages.innerHTML = notice("error", "No amino acid letters found in that input.");
        results.hidden = true; flow.hidden = true;
        return;
      }
      if (pp.invalidCount) {
        msgs += notice("warn", "Ignored " + pp.invalidCount + " character" +
          (pp.invalidCount === 1 ? "" : "s") + " that are not amino acid codes: " +
          Object.keys(pp.invalid).sort().map(function (ch) {
            return "<code>" + esc(ch) + "</code>\u00d7" + pp.invalid[ch];
          }).join(", ") + ".");
      }
      if (pp.gapsRemoved) {
        msgs += notice("", "Removed " + pp.gapsRemoved + " alignment gap" +
          (pp.gapsRemoved === 1 ? "" : "s") + " (<code>-</code> or <code>.</code>). " +
          "Positions below are numbered on the ungapped sequence, not on the alignment column.");
      }
      if (pp.stopsRemoved) {
        msgs += notice(pp.internalStops ? "warn" : "",
          "Removed " + pp.stopsRemoved + " stop character" + (pp.stopsRemoved === 1 ? "" : "s") +
          " (<code>*</code>)." +
          (pp.internalStops
            ? " <b>" + pp.internalStops + " of them sit inside the sequence</b>, not at the end, " +
              "which usually means the reading frame is wrong or the record holds more than one " +
              "product. The residues on both sides are being analysed as a single chain."
            : " A terminal stop is expected and has no effect on the figures."));
      }
      if (pp.unknownCount) {
        msgs += notice("", pp.unknownCount + " residue" + (pp.unknownCount === 1 ? "" : "s") +
          " with no defined side chain (X, B, Z, J, U, O). They are excluded from every figure rather than guessed at.");
      }
      state.protein = pp.defined;
      state.name = pp.header || "protein";
      state.last = {
        kind: "protein", cfg: settings(),
        rawLength: pp.rawLength, parsedLength: pp.parsedLength,
        coverage: pp.coverage, orfs: [], usage: null, gcPoints: [],
        warnings: collectWarnings(msgs)
      };
      setFlow(["protein"]);
      html += recordBanner(pp.records, pp.recordIndex);
      html += notice("", "The arrow in the central dogma runs one way. From a protein sequence " +
        "there is no single nucleotide sequence to go back to \u2014 the code is degenerate, so most " +
        "residues have several codons. Only the protein stage is shown.");
      html += stageBlock("cdStageProtein", "III", "Protein", "the gene product", proteinStage(pp.defined, "", pp));
    } else {
      var np = N.parseInput(raw, state.record);
      state.record = np.recordIndex;
      var dna = np.dna;
      if (np.invalidCount) {
        msgs += notice("warn", "Ignored " + np.invalidCount + " character" +
          (np.invalidCount === 1 ? "" : "s") + " that are not nucleotide codes: " +
          Object.keys(np.invalid).sort().map(function (ch) {
            return "<code>" + esc(ch) + "</code>\u00d7" + np.invalid[ch];
          }).join(", ") + ". Check the reading frame before trusting the translation.");
      }
      if (np.mixedTU) msgs += notice("warn", "This sequence contains both T and U. Read as DNA, with U treated as T.");
      if (np.rawLength !== np.parsedLength) {
        msgs += notice("", "Pasted " + int(np.rawLength) + " non-space characters, parsed " +
          int(np.parsedLength) + " bases. The difference is line numbers, digits and any " +
          "character listed above.");
      }
      var comp = N.composition(dna);
      if (comp.ambiguous) {
        msgs += notice("", comp.ambiguous + " ambiguous base" + (comp.ambiguous === 1 ? "" : "s") +
          ". GC is computed over the " + int(comp.unambiguous) +
          " unambiguous bases, and molecular weight is not reported.");
      }

      var cfg = settings();
      var orfs = N.findORFs(dna, cfg);
      var chosen = pickProduct(orfs, dna, cfg);

      state.protein = chosen.protein;
      state.name = np.header || "sequence";
      state.last = {
        kind: np.isRNA ? "rna" : "dna", cfg: cfg,
        rawLength: np.rawLength, parsedLength: np.parsedLength,
        coverage: P.parseProtein(chosen.protein).coverage,
        orfs: orfs,
        usage: chosen.orf ? N.codonUsage(chosen.orf.nt, { code: cfg.code }) : null,
        gcPoints: N.gcWindow(dna, windowState.size || undefined,
                             windowState.step || undefined).points,
        warnings: collectWarnings(msgs)
      };
      setFlow(["dna", "rna", "protein"]);
      html += recordBanner(np.records, np.recordIndex);

      html += stageBlock("cdStageDna", "I", np.isRNA ? "RNA, as given" : "DNA",
        np.isRNA ? "the template you pasted" : "the template",
        nucleotideStage(dna, np, np.isRNA) + orfPanel(orfs, cfg, dna, chosen.orf));
      html += stageBlock("cdStageRna", "II", "RNA", "transcription", rnaStage(dna, chosen.orf, cfg));
      html += stageBlock("cdStageProtein", "III", "Protein", "translation",
        proteinStage(chosen.protein, chosen.note, P.parseProtein(chosen.protein)));
    }

    messages.innerHTML = msgs;
    html += '<div class="card"><div class="dna-panel-head"><h3>Take it with you</h3></div>' +
      '<div class="dna-controls">' +
      '<button type="button" class="dna-btn dna-btn--ghost" id="cdDownloadReport">Report (.txt)</button>' +
      '<button type="button" class="dna-btn dna-btn--ghost" id="cdDownloadCsv">Data (.csv)</button>' +
      '<button type="button" class="dna-btn dna-btn--ghost" id="cdDownloadJson">Results (.json)</button>' +
      '<button type="button" class="dna-btn dna-btn--ghost" id="cdDownloadFasta">Protein (.fasta)</button>' +
      "</div>" +
      '<p class="dna-hint">The CSV and JSON carry the settings, reference-table versions, ' +
      "coordinate conventions and warnings alongside the numbers, so a file can be read months " +
      "later without guessing how it was made. Values that are unavailable are null in JSON and " +
      "empty in CSV, never zero.</p></div>";

    results.innerHTML = html;
    results.hidden = false;
    renderDigest(state.protein);
    wire();
  }

  /* Which protein the third stage analyses: the longest ORF when there is
     one, otherwise the longest frame, said plainly so the reader knows. */
  function pickProduct(orfs, dna, cfg) {
    var sel = $("cdProduct");
    var wanted = sel ? sel.value : "";
    var orf = null;
    if (orfs.length) {
      orf = orfs[0];
      if (wanted) {
        for (var i = 0; i < orfs.length; i++) {
          if (orfs[i].frame + ":" + orfs[i].start === wanted) { orf = orfs[i]; break; }
        }
      }
      return {
        orf: orf, protein: orf.protein,
        note: "Analysing the " + (orf === orfs[0] ? "longest " : "") + "open reading frame: frame " +
          orf.frame + ", positions " + int(orf.start) + "\u2013" + int(orf.end) +
          " on the strand you pasted, " + orf.aaLength + " residues, start codon " +
          orf.startCodon + (orf.hasStop ? "" : ", running off the end without a stop") +
          ". An ORF is a candidate, not an annotated coding sequence."
      };
    }
    var frames = N.sixFrames(dna, cfg ? cfg.code : undefined);
    var best = frames[0];
    frames.forEach(function (f) { if (f.protein.length > best.protein.length) best = f; });
    var clean = best.protein.replace(/\*/g, "");
    return {
      orf: null, protein: clean,
      note: "No open reading frame met the threshold, so the longest raw frame (" + best.name +
        ") is analysed instead, with stop codons removed. This is a frame, not a gene product \u2014 treat it as such."
    };
  }

  /* The sequence with the selected ORF marked in place. Built by slicing
     rather than by regex: an ORF can appear more than once as a string, and
     only the span at these coordinates is the one being analysed. */
  function highlightOrf(dna, orf) {
    if (!orf) return esc(dna);
    var a = orf.start - 1, b = orf.end;
    var inner = dna.slice(a, b);

    /* On the forward strand the ORF reads left to right, so the start codon
       is the first three bases and the stop the last three. On the reverse
       strand it reads right to left along this display, so the two swap
       ends: the start codon sits at the right of the marked span. */
    var fwd = orf.strand === "+";
    var leftLen = fwd ? 3 : (orf.hasStop ? 3 : 0);
    var rightLen = fwd ? (orf.hasStop ? 3 : 0) : 3;
    var leftCls = fwd ? "orf-start" : "orf-stop";
    var rightCls = fwd ? "orf-stop" : "orf-start";

    var left = inner.slice(0, leftLen);
    var right = rightLen ? inner.slice(inner.length - rightLen) : "";
    var mid = inner.slice(leftLen, inner.length - rightLen);

    return esc(dna.slice(0, a)) +
      "<mark>" +
      (left ? '<span class="' + leftCls + '">' + esc(left) + "</span>" : "") +
      esc(mid) +
      (right ? '<span class="' + rightCls + '">' + esc(right) + "</span>" : "") +
      "</mark>" +
      esc(dna.slice(b));
  }

  function orfPanel(orfs, cfg, dna, chosenOrf) {
    var codeName = N.codeTable(cfg.code).name;
    var modeLabel = cfg.mode === "stop-stop" ? "stop to stop" : "start to stop";
    var starts = cfg.altStarts
      ? N.codeTable(cfg.code).starts.join(", ")
      : "ATG only";
    var conventions =
      '<p class="dna-hint">Code: <b>' + esc(codeName) + "</b> (NCBI table " + cfg.code +
      "). Mode: <b>" + modeLabel + "</b>. Start codons accepted: <b>" + esc(starts) +
      "</b>. Coordinates are 1-based and inclusive on the strand you pasted; the stop codon " +
      "is inside the nucleotide span and excluded from the amino acid length. An ORF here is " +
      "a <b>candidate</b>, not an annotated coding sequence.</p>";

    if (!orfs.length) {
      return panel("Open reading frames", "",
        conventions +
        '<p class="dna-empty">No ORF of at least ' + cfg.minAa +
        " amino acids in any of the six frames under these settings. Lower the threshold, " +
        "allow alternative starts, or switch to stop-to-stop to see more.</p>");
    }

    var options = orfs.slice(0, 50).map(function (o) {
      return '<option value="' + esc(o.frame + ":" + o.start) + '"' +
        (chosenOrf && o.frame === chosenOrf.frame && o.start === chosenOrf.start ? " selected" : "") +
        ">" + esc(o.frame) + "  " + int(o.start) + "\u2013" + int(o.end) + "  " + o.aaLength + " aa</option>";
    }).join("");

    var rows = orfs.slice(0, 50).map(function (o) {
      return "<tr><td>" + esc(o.frame) + "</td><td>" + (o.strand === "+" ? "forward" : "reverse") +
        "</td><td>" + int(o.start) + "\u2013" + int(o.end) +
        "</td><td>" + int(o.ntLength) + "</td><td>" + int(o.aaLength) +
        "</td><td>" + esc(o.startCodon || "\u2014") +
        (o.startCodon && !o.canonicalStart ? ' <span class="dna-partial">alt</span>' : "") +
        "</td><td>" + (o.hasStop ? "yes" : '<span class="dna-partial">runs to end</span>') +
        '</td><td class="dna-td-seq">' + markProtein(o.protein) + "</td></tr>";
    }).join("");

    var marked = chosenOrf
      ? panel("Selected ORF in the sequence",
          chosenOrf.frame + " " + int(chosenOrf.start) + "\u2013" + int(chosenOrf.end) +
            (chosenOrf.strand === "-" ? " (reverse strand: the mark shows the span, the coding sequence is its reverse complement)" : ""),
          '<pre class="dna-seq" id="cdSeqOrf">' + highlightOrf(dna, chosenOrf) + "</pre>")
      : "";

    return panel("Open reading frames",
      orfs.length + " found at \u2265 " + cfg.minAa + " aa",
      conventions +
      '<div class="dna-controls"><label class="dna-opt" for="cdProduct" style="margin-left:0">' +
      'Carry forward to the protein stage <select id="cdProduct" class="dna-select">' + options +
      "</select></label></div>" +
      '<div class="dna-table-wrap"><table class="dna-table"><thead><tr>' +
      "<th>Frame</th><th>Strand</th><th>Position</th><th>nt</th><th>aa</th>" +
      "<th>Start</th><th>Stop</th><th>Protein</th>" +
      "</tr></thead><tbody>" + rows + "</tbody></table></div>") + marked;
  }


  /* ---------------------------------------------------------------- export */

  function buildReport() {
    var p = state.protein;
    var L = [];
    L.push("SeqBench \u2014 https://danmuzata.github.io/tools/seqbench.html");
    L.push("Generated " + new Date().toISOString());
    L.push("Sequence: " + state.name);
    L.push("");
    L.push("PROTEIN");
    L.push("  Length             " + p.length + " aa");
    L.push("  Molecular weight   " + num(P.molecularWeight(p), 2) + " Da");
    var f = P.molecularFormula(p);
    L.push("  Molecular formula  " + (f ? f.text : "\u2014"));
    L.push("  Theoretical pI     " + num(P.isoelectricPoint(p), 2));
    L.push("  Charge at pH 7.0   " + num(P.chargeAtPH(p, 7), 2));
    var ec = P.extinctionCoefficient(p);
    L.push("  Extinction (red.)  " + ec.reduced + " M-1 cm-1");
    L.push("  Extinction (cyst.) " + ec.cystines + " M-1 cm-1");
    L.push("  Instability index  " + num(P.instabilityIndex(p), 2));
    L.push("  Aliphatic index    " + num(P.aliphaticIndex(p), 2));
    L.push("  GRAVY              " + num(P.gravy(p), 3));
    L.push("  Aromaticity        " + num(P.aromaticity(p), 3));
    var ss = P.secondaryStructureFraction(p);
    if (ss) L.push("  Helix/turn/sheet   " + num(ss.helix * 100, 1) + "% / " +
      num(ss.turn * 100, 1) + "% / " + num(ss.sheet * 100, 1) + "%");
    L.push("");
    L.push("  Composition");
    P.composition(p).rows.forEach(function (r) {
      L.push("    " + r.aa + " " + r.name + "  " + r.count + "  (" + num(r.percent, 2) + "%)");
    });
    L.push("");
    L.push(P.toFasta(state.name + " protein", p).trim());
    L.push("");
    var d = P.digest(p, digestState.enzyme, digestState.missed);
    L.push("DIGEST \u2014 " + d.enzyme.name + ", " + digestState.missed + " missed cleavages");
    d.peptides.slice().sort(function (a, b) { return a.start - b.start; }).forEach(function (pep) {
      L.push("  " + pep.start + "-" + pep.end + "  " + pep.length + " aa  " +
        num(pep.mass, 2) + " Da  pI " + num(pep.pi, 2) + "  " + pep.sequence);
    });
    L.push("");
    L.push("Methods: standard genetic code (NCBI table 1). pI and charge by Henderson-Hasselbalch");
    L.push("with the Bjellqvist pKa set. Instability index: Guruprasad et al. 1990. Aliphatic index:");
    L.push("Ikai 1980. GRAVY and hydropathy: Kyte & Doolittle 1982. Extinction: Gill & von Hippel 1989.");
    L.push("All figures are predictions from sequence, not measurements.");
    return L.join("\n");
  }

  /* The shared result shape from the brief: what was run, on what, with
     which settings and reference-table versions, and what came out. Null
     means unavailable; it is never stood in for by zero. */
  /* The notices shown to the reader, as plain strings, so an export says
     the same things the page does. */
  function collectWarnings(html) {
    var box = document.createElement("div");
    box.innerHTML = html || "";
    return [].map.call(box.querySelectorAll(".dna-notice"), function (el) {
      return el.textContent.replace(/\s+/g, " ").trim();
    });
  }

  function resultObject() {
    var L = state.last || {};
    var p = state.protein || "";
    var cfg = L.cfg || settings();
    var d = p ? P.digest(p, digestState.enzyme, {
      missed: digestState.missed, monoisotopic: digestState.monoisotopic,
      minLength: digestState.minLength || 0,
      maxLength: digestState.maxLength || Infinity
    }) : null;
    var pi = p ? P.isoelectricPoint(p) : null;
    var ec = p ? P.extinctionCoefficient(p) : null;
    var ss = p ? P.secondaryStructureFraction(p) : null;
    var f = p ? P.molecularFormula(p) : null;

    return {
      tool: "seqbench",
      version: VERSION,
      generated: new Date().toISOString(),
      settings: {
        readAs: L.kind || null,
        geneticCode: cfg.code,
        geneticCodeName: N.codeTable(cfg.code).name,
        orfMode: cfg.mode,
        orfMinAa: cfg.minAa,
        alternativeStarts: cfg.altStarts,
        digestEnzyme: d ? d.enzyme.id : null,
        digestMissedCleavages: digestState.missed,
        massType: digestState.monoisotopic ? "monoisotopic" : "average",
        peptideMinLength: digestState.minLength || null,
        peptideMaxLength: digestState.maxLength || null,
        gcWindow: windowState.size,
        gcStep: windowState.step
      },
      conventions: {
        coordinates: "1-based inclusive, on the strand supplied",
        orfStopCodon: "inside the nucleotide span, excluded from the amino acid length",
        reverseStrand: "coding sequence is the reverse complement of the reported span",
        gcDenominator: "unambiguous bases only",
        proteinProperties: "defined side chains only; see counts.coverage"
      },
      provenance: {
        input_labels: [state.name],
        method: "in-browser computation; no data is transmitted",
        dependencies: {
          geneticCodeTables: "NCBI via Biopython 1.86",
          residueMasses: "Biopython 1.86",
          pKaSet: "Bjellqvist",
          hydropathy: "Kyte & Doolittle 1982",
          instability: "Guruprasad et al. 1990",
          extinction: "Gill & von Hippel 1989"
        }
      },
      counts: {
        received: L.rawLength || null,
        accepted: L.parsedLength || null,
        excluded: (L.rawLength && L.parsedLength) ? L.rawLength - L.parsedLength : null,
        coverage: L.coverage === undefined ? null : L.coverage
      },
      warnings: L.warnings || [],
      errors: [],
      summary: p ? {
        proteinLength: p.length,
        molecularWeightAverage: P.molecularWeight(p),
        molecularWeightMonoisotopic: P.molecularWeightMono(p),
        molecularFormula: f ? f.text : null,
        isoelectricPoint: pi,
        chargeAtPH7: P.chargeAtPH(p, 7),
        extinctionReduced: ec ? ec.reduced : null,
        extinctionCystines: ec ? ec.cystines : null,
        instabilityIndex: P.instabilityIndex(p),
        aliphaticIndex: P.aliphaticIndex(p),
        gravy: P.gravy(p),
        aromaticity: P.aromaticity(p),
        helixFraction: ss ? ss.helix : null,
        turnFraction: ss ? ss.turn : null,
        sheetFraction: ss ? ss.sheet : null
      } : {},
      tables: {
        orfs: (L.orfs || []).map(function (o) {
          return { frame: o.frame, strand: o.strand, start: o.start, end: o.end,
                   ntLength: o.ntLength, aaLength: o.aaLength, startCodon: o.startCodon,
                   hasStop: o.hasStop, protein: o.protein };
        }),
        aminoAcidComposition: p ? P.composition(p).rows.map(function (r) {
          return { residue: r.aa, name: r.name, count: r.count, percent: r.percent };
        }) : [],
        codonUsage: L.usage ? L.usage.rows.map(function (r) {
          return { codon: r.codon, aminoAcid: r.aa, isStop: r.isStop, count: r.count,
                   percent: r.percent, rscu: r.rscu };
        }) : [],
        peptides: d ? d.peptides.map(function (q) {
          return { start: q.start, end: q.end, length: q.length, missedCleavages: q.missed,
                   mass: q.mass, massType: d.monoisotopic ? "monoisotopic" : "average",
                   isoelectricPoint: q.pi, sequence: q.sequence };
        }) : [],
        gcWindow: L.gcPoints || [],
        hydropathyWindow: p ? P.hydropathyWindow(p).points : [],
        chargeCurve: p ? P.chargeCurve(p, 0, 14, 0.2) : []
      }
    };
  }

  /* One CSV holding every table, each under its own header block. A single
     file keeps the settings and the data together, which a reader needs to
     interpret either. */
  function buildCsv() {
    var o = resultObject();
    var rows = [["# seqbench", o.version, o.generated]];
    rows.push(["# sequence", state.name]);
    Object.keys(o.settings).forEach(function (k) { rows.push(["# setting", k, o.settings[k]]); });
    Object.keys(o.conventions).forEach(function (k) { rows.push(["# convention", k, o.conventions[k]]); });
    (o.warnings || []).forEach(function (w) { rows.push(["# warning", w]); });
    rows.push([]);

    function block(title, header, data) {
      if (!data || !data.length) return;
      rows.push(["## " + title]);
      rows.push(header);
      data.forEach(function (r) { rows.push(r); });
      rows.push([]);
    }
    rows.push(["## summary"]);
    rows.push(["property", "value"]);
    Object.keys(o.summary).forEach(function (k) { rows.push([k, o.summary[k]]); });
    rows.push([]);

    block("open_reading_frames",
      ["frame", "strand", "start", "end", "nt_length", "aa_length", "start_codon", "has_stop", "protein"],
      o.tables.orfs.map(function (r) {
        return [r.frame, r.strand, r.start, r.end, r.ntLength, r.aaLength, r.startCodon, r.hasStop, r.protein];
      }));
    block("amino_acid_composition", ["residue", "name", "count", "percent"],
      o.tables.aminoAcidComposition.map(function (r) { return [r.residue, r.name, r.count, r.percent]; }));
    block("codon_usage", ["codon", "amino_acid", "is_stop", "count", "percent", "rscu"],
      o.tables.codonUsage.map(function (r) {
        return [r.codon, r.aminoAcid, r.isStop, r.count, r.percent, r.rscu];
      }));
    block("peptides", ["start", "end", "length", "missed_cleavages", "mass_da", "mass_type", "pi", "sequence"],
      o.tables.peptides.map(function (r) {
        return [r.start, r.end, r.length, r.missedCleavages, r.mass, r.massType, r.isoelectricPoint, r.sequence];
      }));
    block("gc_window", ["position_bp", "gc_percent"],
      (o.tables.gcWindow || []).map(function (r) { return [r.position, r.gc]; }));
    block("hydropathy_window", ["position_aa", "kyte_doolittle"],
      (o.tables.hydropathyWindow || []).map(function (r) { return [r.position, r.value]; }));
    block("charge_curve", ["ph", "net_charge"],
      (o.tables.chargeCurve || []).map(function (r) { return [r.pH, r.charge]; }));
    return csvRows(rows);
  }

  function download(filename, text, mime) {
    var blob = new Blob([text], { type: (mime || "text/plain") + ";charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  function safeName(n) {
    return (n || "sequence").replace(/[^A-Za-z0-9._-]+/g, "_").slice(0, 40) || "sequence";
  }

  function fallbackCopy(text, done) {
    var ta = document.createElement("textarea");
    ta.value = text; ta.setAttribute("readonly", "");
    ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); done(); } catch (e) { /* nothing to do */ }
    document.body.removeChild(ta);
  }

  function wire() {
    results.querySelectorAll(".dna-copy").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var el = document.getElementById(btn.getAttribute("data-copy"));
        if (!el) return;
        var done = function () {
          var old = btn.textContent;
          btn.textContent = "Copied";
          setTimeout(function () { btn.textContent = old; }, 1400);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(el.textContent).then(done, function () { fallbackCopy(el.textContent, done); });
        } else fallbackCopy(el.textContent, done);
      });
    });

    var enz = $("cdEnzyme");
    if (enz) enz.addEventListener("change", function () {
      digestState.enzyme = enz.value;
      renderDigest(state.protein);
    });
    var missed = $("cdMissed");
    if (missed) missed.addEventListener("change", function () {
      digestState.missed = Math.max(0, Math.min(3, parseInt(missed.value, 10) || 0));
      missed.value = digestState.missed;
      renderDigest(state.protein);
    });
    var rec = $("cdRecord");
    if (rec) rec.addEventListener("change", function () {
      state.record = parseInt(rec.value, 10) || 0;
      analyze();
    });

    var mono = $("cdMono");
    if (mono) mono.addEventListener("change", function () {
      digestState.monoisotopic = mono.checked;
      renderDigest(state.protein);
    });
    ["cdPepMin", "cdPepMax"].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.addEventListener("change", function () {
        var v = Math.max(0, parseInt(el.value, 10) || 0);
        el.value = v;
        digestState[id === "cdPepMin" ? "minLength" : "maxLength"] = v;
        renderDigest(state.protein);
      });
    });

    var product = $("cdProduct");
    if (product) product.addEventListener("change", analyze);

    var csvBtn = $("cdDownloadCsv");
    if (csvBtn) csvBtn.addEventListener("click", function () {
      download(safeName(state.name) + "-seqbench.csv", buildCsv(), "text/csv");
    });
    var jsonBtn = $("cdDownloadJson");
    if (jsonBtn) jsonBtn.addEventListener("click", function () {
      download(safeName(state.name) + "-seqbench.json",
        JSON.stringify(resultObject(), null, 2), "application/json");
    });

    var rep = $("cdDownloadReport");
    if (rep) rep.addEventListener("click", function () {
      download(safeName(state.name) + "-seqbench.txt", buildReport());
    });
    var fa = $("cdDownloadFasta");
    if (fa) fa.addEventListener("click", function () {
      download(safeName(state.name) + "-protein.fasta", P.toFasta(state.name + " protein", state.protein));
    });
  }

  /* ---------------------------------------------------------------- setup */

  // fill the genetic-code selector from the pinned tables
  (function () {
    var sel = $("cdCode");
    if (!sel) return;
    sel.innerHTML = N.codeList().map(function (c) {
      return '<option value="' + c.id + '"' + (c.id === N.DEFAULT_CODE ? " selected" : "") +
        ">" + esc(c.id + ". " + c.name) + "</option>";
    }).join("");
  })();

  $("cdAnalyze").addEventListener("click", analyze);
  $("cdExampleDna").addEventListener("click", function () {
    input.value = EXAMPLE_DNA; typeSel.value = "auto"; state.record = 0; analyze(); input.focus();
  });
  var exRna = $("cdExampleRna");
  if (exRna) exRna.addEventListener("click", function () {
    input.value = EXAMPLE_RNA; typeSel.value = "auto"; state.record = 0; analyze(); input.focus();
  });
  var exMulti = $("cdExampleMulti");
  if (exMulti) exMulti.addEventListener("click", function () {
    input.value = EXAMPLE_MULTI; typeSel.value = "auto"; state.record = 0; analyze(); input.focus();
  });

  $("cdExampleProtein").addEventListener("click", function () {
    input.value = EXAMPLE_PROTEIN; typeSel.value = "auto"; state.record = 0; analyze(); input.focus();
  });
  $("cdClear").addEventListener("click", function () {
    input.value = ""; messages.innerHTML = ""; state.record = 0;
    results.hidden = true; results.innerHTML = "";
    flow.hidden = true; input.focus();
  });
  typeSel.addEventListener("change", function () { if (!results.hidden) analyze(); });
  input.addEventListener("input", function () { state.record = 0; });
  ["cdWinSize", "cdWinStep"].forEach(function (id) {
    var el = $(id);
    if (!el) return;
    el.addEventListener("change", function () {
      var v = Math.max(0, parseInt(el.value, 10) || 0);
      el.value = v;
      windowState[id === "cdWinSize" ? "size" : "step"] = v;
      if (!results.hidden) analyze();
    });
  });

  ["cdMinOrf", "cdCode", "cdOrfMode", "cdAltStarts"].forEach(function (id) {
    var el = $(id);
    if (el) el.addEventListener("change", function () { if (!results.hidden) analyze(); });
  });
  input.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); analyze(); }
  });

  flow.querySelectorAll(".dogma-step").forEach(function (li) {
    li.addEventListener("click", function () {
      var target = document.getElementById(li.getAttribute("data-target"));
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
})();
