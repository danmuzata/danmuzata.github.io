/* ==========================================================================
   SeqAlign — page wiring
   Renders what align-core.js computes. No science lives here.
   ========================================================================== */

(function () {
  "use strict";

  var A = window.AlignTools;
  if (!A) return;

  var VERSION = "1.0.0";
  var $ = function (id) { return document.getElementById(id); };
  var inA = $("alA"), inB = $("alB");
  var messages = $("alMessages"), results = $("alResults");
  var state = { last: null, nameA: "A", nameB: "B" };

  /* Two synthetic sequences with a designed difference: three substitutions
     and one three-base deletion, so every row of the event table has
     something in it. Not a real gene. */
  var EXAMPLE_A = ">variant_ref | synthetic, 90 bp\n" +
    "ATGAAACCCGGGTTTACTAGCCATCATTGGAAACGCTAACTGATTACCGGTTAATAGCCATTGCAGGCTTAACCGGATTACCGTAAGCT";
  var EXAMPLE_B = ">variant_alt | synthetic, 87 bp, 3 substitutions and a 3 bp deletion\n" +
    "ATGAAACCCGGGTTTACTAGCCATCATTGGAAACGCTAACTGATTACCGGTTAATAGCCATTGCAGGCTTAACCGGTTACCGTAAGCT";

  var EXAMPLE_PA = ">ubiquitin_human | UniProt P0CG48 residues 1-76\n" +
    "MQIFVKTLTGKTITLEVEPSDTIENVKAKIQDKEGIPPDQQRLIFAGKQLEDGRTLSDYNIQKESTLHLVLRLRGG";
  var EXAMPLE_PB = ">ubiquitin_variant | synthetic point mutant of the above\n" +
    "MQIFVKTLTGKTITLEVESSDTIENVKAKIQDKEGIPPDQQRLIFAGKQLEDGRTLSDYNIQKESTLHLVLALRGG";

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
  function csvCell(v) {
    if (v === null || v === undefined) return "";
    var s = String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }

  /* -------------------------------------------------------------- inputs */

  function readInputs() {
    var rawA = inA.value, rawB = inB.value;
    var recsA = A.parseTwo(rawA), recsB = A.parseTwo(rawB);

    // both records pasted into the first box
    if (recsA.length >= 2 && !/\S/.test(rawB)) {
      return { a: recsA[0].sequence, b: recsA[1].sequence,
               nameA: recsA[0].header || "A", nameB: recsA[1].header || "B",
               extra: recsA.length - 2 };
    }
    return {
      a: recsA.length ? recsA[0].sequence : "",
      b: recsB.length ? recsB[0].sequence : "",
      nameA: (recsA[0] && recsA[0].header) || "A",
      nameB: (recsB[0] && recsB[0].header) || "B",
      extra: Math.max(0, recsA.length - 1) + Math.max(0, recsB.length - 1)
    };
  }

  function detect(a, b) {
    var s = (a + b).toUpperCase().replace(/[^A-Z]/g, "");
    if (!s.length) return "nucleotide";
    var nt = 0;
    for (var i = 0; i < s.length; i++) if ("ACGTUN".indexOf(s.charAt(i)) !== -1) nt++;
    return (nt / s.length >= 0.9 && s.length >= 12) ? "nucleotide" : "protein";
  }

  function settings(type) {
    return {
      type: type,
      mode: $("alMode").value === "local" ? "local" : "global",
      match: parseInt($("alMatch").value, 10),
      mismatch: parseInt($("alMismatch").value, 10),
      gap: parseInt($("alGap").value, 10),
      matrix: type === "protein" && $("alMatrix").value !== "none" ? $("alMatrix").value : null
    };
  }

  function updateScoringNote() {
    var usingMatrix = $("alType").value === "protein" && $("alMatrix").value !== "none";
    var note = $("alScoringNote");
    if (!note) return;
    note.innerHTML = usingMatrix
      ? "Match and mismatch are ignored while a substitution matrix is selected; they apply to nucleotides and to protein scoring set to <b>none</b>."
      : "Match and mismatch apply. For proteins a substitution matrix is usually the better choice.";
  }

  /* -------------------------------------------------------------- render */

  /* The alignment in blocks, with a ruler for each sequence. Built by
     slicing the aligned strings so the running coordinates stay exact
     through gaps. */
  function alignmentBlock(res, width) {
    width = width || 60;
    var posA = res.startA - 1, posB = res.startB - 1;
    var out = "";
    for (var off = 0; off < res.length; off += width) {
      var segA = res.alignedA.substr(off, width);
      var segB = res.alignedB.substr(off, width);
      var kinds = res.columns.slice(off, off + width);
      var fromA = posA + 1, fromB = posB + 1;
      var rowA = "", rowB = "", mid = "";
      for (var i = 0; i < segA.length; i++) {
        var a = segA.charAt(i), b = segB.charAt(i), k = kinds[i];
        if (a !== "-") posA++;
        if (b !== "-") posB++;
        var cls = "aln-" + k;
        rowA += '<span class="' + cls + '">' + esc(a) + "</span>";
        rowB += '<span class="' + cls + '">' + esc(b) + "</span>";
        /* A gap column is blank, but it must be a NO-BREAK space: HTML
           collapses runs of ordinary whitespace across inline element
           boundaries, so two adjacent gaps would render as one space and
           knock the whole match row out of register with the sequences. */
        mid += '<span class="' + cls + '">' +
          (k === "match" ? "|" : k === "ambiguous" ? "?" : k === "mismatch" ? "." : "\u00a0") +
          "</span>";
      }
      var startedA = segA.replace(/-/g, "").length > 0;
      var startedB = segB.replace(/-/g, "").length > 0;
      out +=
        '<div class="aln-block">' +
        '<div class="aln-row"><span class="aln-label">A</span>' +
        '<span class="aln-pos">' + (startedA ? int(fromA) : "") + "</span>" +
        '<span class="aln-seq">' + rowA + "</span>" +
        '<span class="aln-pos aln-pos--end">' + (startedA ? int(posA) : "") + "</span></div>" +
        '<div class="aln-row aln-row--mid"><span class="aln-label"></span>' +
        '<span class="aln-pos"></span><span class="aln-seq">' + mid + "</span>" +
        '<span class="aln-pos"></span></div>' +
        '<div class="aln-row"><span class="aln-label">B</span>' +
        '<span class="aln-pos">' + (startedB ? int(fromB) : "") + "</span>" +
        '<span class="aln-seq">' + rowB + "</span>" +
        '<span class="aln-pos aln-pos--end">' + (startedB ? int(posB) : "") + "</span></div>" +
        "</div>";
    }
    return out;
  }

  var WHY_PAIRS = "identical positions divided by the positions where both sequences have a " +
    "residue; gaps excluded";
  var WHY_COLS = "identical positions divided by the full alignment length, gap columns included";

  function render(res, refIsA) {
    var html = "";
    var matrixLabel = res.settings.matrix || "match/mismatch";

    html += '<div class="card">' +
      '<div class="dna-stage-head"><span class="dna-stage-step">' +
      (res.mode === "global" ? "GLOBAL" : "LOCAL") + "</span><h2>Alignment</h2>" +
      '<span class="dna-stage-sub">' + esc(res.type) + " \u00b7 " + esc(matrixLabel) +
      " \u00b7 gap " + res.settings.gap + "</span></div>";

    html += '<div class="dna-stats">' +
      stat(int(res.score), "", "Score") +
      stat(num(res.identityOverPairs, 1), "%", "Identity, aligned pairs", WHY_PAIRS) +
      stat(num(res.identityOverColumns, 1), "%", "Identity, all columns", WHY_COLS) +
      stat(int(res.length), "cols", "Alignment length") +
      stat(int(res.gaps), "", "Gap positions") +
      "</div>";

    html += '<div class="dna-stats">' +
      stat(int(res.identical), "", "Identical") +
      stat(int(res.mismatches), "", "Mismatches") +
      stat(res.ambiguous ? int(res.ambiguous) : "0", "", "Ambiguous") +
      stat(num(res.coverageA, 1), "%", "Coverage of A") +
      stat(num(res.coverageB, 1), "%", "Coverage of B") +
      "</div>";

    if (res.mode === "local") {
      html += notice("", "Local alignment reports the single best-scoring segment pair: " +
        "A " + int(res.startA) + "\u2013" + int(res.endA) +
        " against B " + int(res.startB) + "\u2013" + int(res.endB) +
        ". Everything outside that is not shown, not because it failed to align but because " +
        "it was not part of the best-scoring segment.");
    }

    html += panel("Aligned sequences",
      "| identical \u00b7 . mismatch \u00b7 ? ambiguous \u00b7 blank gap",
      '<div class="aln-view" id="alnView">' + alignmentBlock(res, 60) + "</div>");
    html += "</div>";

    // ---- coordinate map ----
    var map = A.coordinateMap(res, refIsA);
    var refName = refIsA ? state.nameA : state.nameB;
    var qryName = refIsA ? state.nameB : state.nameA;
    var shown = map.slice(0, 300);
    html += '<div class="card">' +
      '<div class="dna-panel-head"><h3>Coordinate map</h3>' +
      '<span class="dna-panel-note">' + map.length + " reference residues" +
      (map.length > 300 ? ", showing the first 300" : "") + "</span></div>" +
      '<p class="dna-hint">One row per residue of the reference (<b>' + esc(refName) +
      "</b>). A residue with no partner in <b>" + esc(qryName) +
      "</b> shows a dash, rather than being left out, so positions are never silently " +
      "renumbered.</p>" +
      '<div class="dna-table-wrap" style="max-height:360px;overflow-y:auto">' +
      '<table class="dna-table"><thead><tr><th>Reference pos</th><th>Ref</th>' +
      "<th>Query pos</th><th>Query</th><th>Status</th></tr></thead><tbody>" +
      shown.map(function (r) {
        return '<tr class="aln-st-' + r.status + '"><td>' + int(r.referencePosition) + "</td><td>" +
          esc(r.referenceResidue) + "</td><td>" +
          (r.queryPosition === null ? "\u2014" : int(r.queryPosition)) + "</td><td>" +
          (r.queryResidue === null ? "\u2014" : esc(r.queryResidue)) + "</td><td>" +
          esc(r.status) + "</td></tr>";
      }).join("") +
      "</tbody></table></div></div>";

    // ---- events ----
    var evs = A.events(res, refIsA);
    html += '<div class="card">' +
      '<div class="dna-panel-head"><h3>Differences from the reference</h3>' +
      '<span class="dna-panel-note">' + evs.length + " event" + (evs.length === 1 ? "" : "s") +
      "</span></div>" +
      '<p class="dna-hint"><b>' + esc(refName) + "</b> is the reference and <b>" + esc(qryName) +
      "</b> is the query. A gap is only an insertion or a deletion once a reference is " +
      "declared: swap the reference above and every insertion here becomes a deletion. " +
      "These are differences between two sequences, not annotated variants, and nothing " +
      "here says whether any of them matters.</p>" +
      (evs.length
        ? '<div class="dna-table-wrap"><table class="dna-table"><thead><tr><th>Type</th>' +
          "<th>Reference</th><th>Query</th><th>Change</th><th>Length</th></tr></thead><tbody>" +
          evs.slice(0, 300).map(function (e) {
            return '<tr class="aln-ev-' + e.type + '"><td>' + esc(e.type) + "</td><td>" +
              int(e.referenceStart) + (e.referenceEnd !== e.referenceStart ? "\u2013" + int(e.referenceEnd) : "") +
              "</td><td>" +
              (e.type === "deletion" ? "\u2014" : int(e.queryStart) +
                (e.queryEnd !== e.queryStart ? "\u2013" + int(e.queryEnd) : "")) +
              '</td><td class="dna-td-seq">' + esc(e.label) + "</td><td>" + e.length + "</td></tr>";
          }).join("") + "</tbody></table></div>"
        : '<p class="dna-empty">The two sequences are identical over the aligned region.</p>') +
      "</div>";

    // ---- exports ----
    html += '<div class="card"><div class="dna-panel-head"><h3>Take it with you</h3></div>' +
      '<div class="dna-controls">' +
      '<button type="button" class="dna-btn dna-btn--ghost" id="alDlFasta">Aligned FASTA</button>' +
      '<button type="button" class="dna-btn dna-btn--ghost" id="alDlMap">Coordinate map (.tsv)</button>' +
      '<button type="button" class="dna-btn dna-btn--ghost" id="alDlEvents">Differences (.csv)</button>' +
      '<button type="button" class="dna-btn dna-btn--ghost" id="alDlJson">Results (.json)</button>' +
      "</div>" +
      '<p class="dna-hint">Each file carries the settings, the scoring scheme and which sequence ' +
      "was the reference, so it can be read later without guessing. Unavailable values are null " +
      "in JSON and empty elsewhere, never zero.</p></div>";

    return html;
  }

  /* -------------------------------------------------------------- export */

  function resultObject() {
    var res = state.last;
    if (!res) return null;
    var refIsA = $("alReference").value === "a";
    return {
      tool: "seqalign",
      version: VERSION,
      generated: new Date().toISOString(),
      settings: {
        type: res.type,
        mode: res.mode,
        matrix: res.settings.matrix,
        match: res.settings.matrix ? null : res.settings.match,
        mismatch: res.settings.matrix ? null : res.settings.mismatch,
        gap: res.settings.gap,
        gapModel: "linear",
        reference: refIsA ? "A" : "B",
        tieBreaking: "diagonal, then gap in B, then gap in A"
      },
      conventions: {
        coordinates: "1-based inclusive",
        identityOverPairs: "identical / positions where both sequences have a residue",
        identityOverColumns: "identical / full alignment length",
        indelDirection: "insertion and deletion are relative to the declared reference",
        ambiguous: "labelled, never scored as a match"
      },
      provenance: {
        input_labels: [state.nameA, state.nameB],
        method: "in-browser " + (res.mode === "global"
          ? "Needleman-Wunsch global" : "Smith-Waterman local") + " alignment, linear gap cost",
        dependencies: { substitutionMatrices: "Biopython 1.86" }
      },
      counts: {
        lengthA: res.a.length, lengthB: res.b.length,
        alignmentLength: res.length, identical: res.identical,
        mismatches: res.mismatches, ambiguous: res.ambiguous,
        gapsInA: res.gapsInA, gapsInB: res.gapsInB, dpCells: res.cells
      },
      warnings: [],
      errors: [],
      summary: {
        score: res.score,
        identityOverPairs: res.identityOverPairs,
        identityOverColumns: res.identityOverColumns,
        coverageA: res.coverageA, coverageB: res.coverageB,
        alignedStartA: res.startA, alignedEndA: res.endA,
        alignedStartB: res.startB, alignedEndB: res.endB
      },
      tables: {
        alignment: { a: res.alignedA, b: res.alignedB, columns: res.columns },
        coordinateMap: A.coordinateMap(res, refIsA),
        events: A.events(res, refIsA)
      }
    };
  }

  function mapTsv() {
    var res = state.last, refIsA = $("alReference").value === "a";
    var rows = A.coordinateMap(res, refIsA);
    var head = "# seqalign " + VERSION + "\t" + new Date().toISOString() + "\n" +
      "# reference\t" + (refIsA ? state.nameA : state.nameB) + "\n" +
      "# query\t" + (refIsA ? state.nameB : state.nameA) + "\n" +
      "# mode\t" + res.mode + "\tmatrix\t" + (res.settings.matrix || "match/mismatch") +
      "\tgap\t" + res.settings.gap + "\n" +
      "# coordinates are 1-based; an empty query position means no aligned partner\n" +
      "reference_position\treference_residue\tquery_position\tquery_residue\tstatus\n";
    return head + rows.map(function (r) {
      return [r.referencePosition, r.referenceResidue,
              r.queryPosition === null ? "" : r.queryPosition,
              r.queryResidue === null ? "" : r.queryResidue, r.status].join("\t");
    }).join("\n") + "\n";
  }

  function eventsCsv() {
    var res = state.last, refIsA = $("alReference").value === "a";
    var rows = [["# seqalign", VERSION, new Date().toISOString()],
                ["# reference", refIsA ? state.nameA : state.nameB],
                ["# query", refIsA ? state.nameB : state.nameA],
                ["# mode", res.mode],
                ["# matrix", res.settings.matrix || "match/mismatch"],
                ["# gap", res.settings.gap],
                ["# note", "insertion and deletion are relative to the reference"],
                [],
                ["type", "reference_start", "reference_end", "query_start", "query_end",
                 "reference", "query", "label", "length"]];
    A.events(res, refIsA).forEach(function (e) {
      rows.push([e.type, e.referenceStart, e.referenceEnd,
                 e.type === "deletion" ? "" : e.queryStart,
                 e.type === "deletion" ? "" : e.queryEnd,
                 e.reference, e.query, e.label, e.length]);
    });
    return rows.map(function (r) { return r.map(csvCell).join(","); }).join("\r\n") + "\r\n";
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

  /* ----------------------------------------------------------------- run */

  function run() {
    var got = readInputs();
    var msgs = "";

    if (!got.a || !got.b) {
      messages.innerHTML = notice("error",
        "Two sequences are needed. Paste one in each box, or both into the first box as a " +
        "two-record FASTA.");
      results.hidden = true;
      return;
    }
    if (got.extra) {
      msgs += notice("", got.extra + " further record" + (got.extra === 1 ? "" : "s") +
        " ignored. SeqAlign compares exactly two sequences; multiple alignment is a different " +
        "problem and is not what this page does.");
    }

    var chosen = $("alType").value;
    var type = chosen === "auto" ? detect(got.a, got.b) : chosen;
    if (chosen === "auto") {
      msgs += notice("", "Read as <b>" + type + "</b>. Set the type explicitly above if that " +
        "is wrong \u2014 a sequence of only A, C, G and T is also a valid peptide.");
    }

    var cfg = settings(type);
    var res = A.align(got.a, got.b, cfg);

    if (!res.ok) {
      messages.innerHTML = msgs + notice("error", esc(res.message));
      results.hidden = true;
      return;
    }

    state.last = res;
    state.nameA = got.nameA;
    state.nameB = got.nameB;

    if (res.mode === "local" && res.score <= 0) {
      msgs += notice("warn", "No segment scores above zero under these settings, so there is " +
        "no local alignment to report. That is a result, not an error: try a lower gap penalty " +
        "or a different scoring scheme if you expect a shared region.");
    }
    if (res.type === "protein" && !cfg.matrix) {
      msgs += notice("", "Scoring proteins with flat match and mismatch values treats every " +
        "substitution alike. A substitution matrix is usually a better model.");
    }

    messages.innerHTML = msgs;
    results.innerHTML = render(res, $("alReference").value === "a");
    results.hidden = false;
    wire();
  }

  function wire() {
    var f = $("alDlFasta");
    if (f) f.addEventListener("click", function () {
      var r = state.last;
      download(safeName(state.nameA) + "-vs-" + safeName(state.nameB) + "-aligned.fasta",
        A.toFasta(state.nameA + " | aligned", r.alignedA) +
        A.toFasta(state.nameB + " | aligned", r.alignedB));
    });
    var m = $("alDlMap");
    if (m) m.addEventListener("click", function () {
      download(safeName(state.nameA) + "-coordinate-map.tsv", mapTsv(), "text/tab-separated-values");
    });
    var e = $("alDlEvents");
    if (e) e.addEventListener("click", function () {
      download(safeName(state.nameA) + "-differences.csv", eventsCsv(), "text/csv");
    });
    var j = $("alDlJson");
    if (j) j.addEventListener("click", function () {
      download(safeName(state.nameA) + "-seqalign.json",
        JSON.stringify(resultObject(), null, 2), "application/json");
    });
  }

  /* --------------------------------------------------------------- setup */

  (function () {
    var sel = $("alMatrix");
    if (!sel) return;
    sel.innerHTML = '<option value="BLOSUM62" selected>BLOSUM62</option>' +
      A.matrixList().filter(function (x) { return x.id !== "BLOSUM62"; })
        .map(function (x) { return '<option value="' + x.id + '">' + esc(x.name) + "</option>"; }).join("") +
      '<option value="none">None (match / mismatch)</option>';
  })();

  function applyTypeDefaults() {
    var t = $("alType").value;
    if (t === "protein") { $("alMatch").value = 1; $("alMismatch").value = -1; $("alGap").value = -11; }
    else if (t === "nucleotide") { $("alMatch").value = 2; $("alMismatch").value = -3; $("alGap").value = -5; }
    updateScoringNote();
  }

  $("alRun").addEventListener("click", run);
  $("alSwap").addEventListener("click", function () {
    var t = inA.value; inA.value = inB.value; inB.value = t;
    if (!results.hidden) run();
  });
  $("alClear").addEventListener("click", function () {
    inA.value = ""; inB.value = ""; messages.innerHTML = "";
    results.hidden = true; results.innerHTML = ""; inA.focus();
  });
  $("alExampleDna").addEventListener("click", function () {
    inA.value = EXAMPLE_A; inB.value = EXAMPLE_B;
    $("alType").value = "nucleotide"; applyTypeDefaults(); run();
  });
  $("alExampleProtein").addEventListener("click", function () {
    inA.value = EXAMPLE_PA; inB.value = EXAMPLE_PB;
    $("alType").value = "protein"; applyTypeDefaults(); run();
  });
  $("alType").addEventListener("change", function () {
    applyTypeDefaults();
    if (!results.hidden) run();
  });
  ["alMode", "alMatrix", "alReference", "alMatch", "alMismatch", "alGap"].forEach(function (id) {
    var el = $(id);
    if (el) el.addEventListener("change", function () {
      updateScoringNote();
      if (!results.hidden) run();
    });
  });
  [inA, inB].forEach(function (el) {
    el.addEventListener("keydown", function (ev) {
      if ((ev.ctrlKey || ev.metaKey) && ev.key === "Enter") { ev.preventDefault(); run(); }
    });
  });
  updateScoringNote();
})();
