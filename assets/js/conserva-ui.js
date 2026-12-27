/* ==========================================================================
   Conserva — page wiring
   Renders what conserva-core.js computes. No science lives here.
   ========================================================================== */

(function () {
  "use strict";

  var C = window.ConservaTools;
  if (!C) return;

  var VERSION = "1.0.0";
  var $ = function (id) { return document.getElementById(id); };
  var input = $("cvInput"), messages = $("cvMessages"), results = $("cvResults");
  var state = { last: null, rows: null, refIndex: 0, signature: null };

  /* Synthetic alignments: a conserved core with a variable loop, so the
     entropy track has something to show. Not real sequence families. */
  var EXAMPLE_DNA =
    ">allele_1 | synthetic\nATGAAACCCGGGTTTACTAGCCATCATTGG\n" +
    ">allele_2 | synthetic\nATGAAACCCGGGTTCACTAGCCATCATTGG\n" +
    ">allele_3 | synthetic\nATGAAACCCGGGTTAACGAGCCATCATTGG\n" +
    ">allele_4 | synthetic\nATGAAACCCGGG---ACTCGCCATCATTGG\n" +
    ">allele_5 | synthetic\nATGAAACCCGGGTTGACTTGCCATCATTGG";

  var EXAMPLE_PROTEIN =
    ">homolog_1 | synthetic\nMQIFVKTLTGKTITLEVEPSDTIENVKAKI\n" +
    ">homolog_2 | synthetic\nMQIFVKTLTGKTITLEVESSDTIENVKAKI\n" +
    ">homolog_3 | synthetic\nMQIFVKTLTGKTVTLEVAPSDTIENVKAKI\n" +
    ">homolog_4 | synthetic\nMQIFVKTLTGKT-TLEVQPSDTIENVKAKI\n" +
    ">homolog_5 | synthetic\nMQIFVKTLTGKTLTLEVXPSDTIENVKAKI\n" +
    ">homolog_6 | synthetic\nMQIFVKTLTGKTITLEVRPSDTIENVKAKI";

  /* ---------------------------------------------------------- utilities */

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function num(n, dp) {
    if (n === null || n === undefined || !isFinite(n)) return "\u2014";
    return Number(n).toFixed(dp === undefined ? 2 : dp);
  }
  function pct(n, dp) {
    if (n === null || n === undefined || !isFinite(n)) return "\u2014";
    return (Number(n) * 100).toFixed(dp === undefined ? 1 : dp) + " %";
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
  function csvCell(v) {
    if (v === null || v === undefined) return "";
    var s = String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }

  function settings() {
    var gm = parseFloat($("cvGapMax").value);
    if (!isFinite(gm) || gm < 0) gm = 0;
    if (gm > 1) gm = 1;
    var w = parseInt($("cvWindow").value, 10);
    if (!isFinite(w) || w < 1) w = 1;
    return { maxGapFraction: gm, window: w };
  }

  /* ------------------------------------------------------------- tracks */

  /* An inline SVG track. A null value breaks the path rather than dropping
     it to zero, because missing data is not a measurement of nothing. */
  function track(points, max, colour, label, unit) {
    var w = 860, h = 92, pad = 4;
    var n = points.length;
    if (!n) return "";
    var step = n > 1 ? (w - pad * 2) / (n - 1) : 0;
    var segs = [], cur = [];
    points.forEach(function (p, i) {
      if (p.value === null || p.value === undefined) {
        if (cur.length) { segs.push(cur); cur = []; }
        return;
      }
      var x = pad + i * step;
      var y = h - pad - (p.value / max) * (h - pad * 2);
      cur.push(x.toFixed(2) + "," + y.toFixed(2));
    });
    if (cur.length) segs.push(cur);

    var paths = segs.map(function (s) {
      return s.length === 1
        ? '<circle cx="' + s[0].split(",")[0] + '" cy="' + s[0].split(",")[1] +
          '" r="1.6" fill="' + colour + '"/>'
        : '<polyline points="' + s.join(" ") + '" fill="none" stroke="' + colour +
          '" stroke-width="1.6" stroke-linejoin="round"/>';
    }).join("");

    var gaps = points.filter(function (p) { return p.value === null; }).length;
    return '<div class="cv-track">' +
      '<div class="cv-track-head"><span>' + esc(label) + "</span>" +
      '<span class="cv-track-scale">0 \u2013 ' + num(max, 2) + " " + esc(unit || "") +
      (gaps ? ' \u00b7 <span class="cv-track-gapnote">' + gaps +
        " column" + (gaps === 1 ? "" : "s") + " not reportable</span>" : "") + "</span></div>" +
      '<svg viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none" role="img" ' +
      'aria-label="' + esc(label) + ' across ' + n + ' alignment columns">' +
      '<line x1="' + pad + '" y1="' + (h - pad) + '" x2="' + (w - pad) + '" y2="' + (h - pad) +
      '" stroke="currentColor" stroke-opacity="0.18" stroke-width="1"/>' +
      paths + "</svg></div>";
  }

  /* -------------------------------------------------------------- render */

  function render(parsed, analysis, map, cfg) {
    var rows = parsed.rows;
    var html = "";
    var refRow = rows[state.refIndex];
    var refLen = C.referenceLength(rows, state.refIndex);

    html += '<div class="card">' +
      '<div class="dna-stage-head"><span class="dna-stage-step">' +
      (analysis.type === "protein" ? "AA" : "NT") + "</span><h2>Alignment</h2>" +
      '<span class="dna-stage-sub">' + int(analysis.depth) + " sequences \u00b7 " +
      int(analysis.width) + " columns</span></div>";

    html += '<div class="dna-stats">' +
      stat(int(analysis.depth), "", "Sequences") +
      stat(int(analysis.width), "", "Alignment columns") +
      stat(int(refLen), "", "Reference residues",
        "the chosen reference row has " + refLen + " residues in " + analysis.width +
        " columns; the difference is gaps") +
      stat(int(analysis.includedCount), "", "Columns included") +
      stat(num(analysis.meanEntropy, 3), "bits", "Mean entropy",
        "averaged over included columns only") +
      stat(num(analysis.meanConservation, 3), "", "Mean conservation",
        "1 - H/log2(" + analysis.canonical.length + "), averaged over included columns") +
      "</div>";

    if (analysis.unreportable) {
      html += notice("", int(analysis.unreportable) + " column" +
        (analysis.unreportable === 1 ? " has" : "s have") + " no canonical residue at all " +
        "(all gaps, or nothing but ambiguity codes). Those are reported as <b>not " +
        "available</b>, not as conserved: a column of gaps is missing data, not agreement.");
    }
    if (analysis.excludedByGap) {
      html += notice("", int(analysis.excludedByGap) + " further column" +
        (analysis.excludedByGap === 1 ? "" : "s") + " excluded by the gap threshold of " +
        pct(cfg.maxGapFraction, 0) + ". The same exclusion is applied to the tracks, the " +
        "consensus, the summary figures and the exports.");
    }
    html += notice("warn", "Entropy here is an <b>unweighted</b> description of the alignment " +
      "you supplied. Every sequence counts once, so a redundant sample makes a column look " +
      "conserved. It is not an evolutionary rate, and a conserved column is not by itself a " +
      "functional site.");
    html += "</div>";

    /* ---- tracks ---- */
    var eSeries = C.smooth(analysis.columns, "entropy", cfg.window);
    var cSeries = C.smooth(analysis.columns, "conservation", cfg.window);
    var gSeries = analysis.columns.map(function (c) {
      return { column: c.column, value: c.gapFraction }; });

    html += '<div class="card"><div class="dna-stage-head">' +
      '<span class="dna-stage-step">\u25a4</span><h2>Along the alignment</h2>' +
      '<span class="dna-stage-sub">' +
      (cfg.window > 1 ? int(cfg.window) + "-column smoothing" : "per column, unsmoothed") +
      "</span></div>" +
      track(eSeries, analysis.maxEntropy, "#026fc2", "Shannon entropy", "bits") +
      track(cSeries, 1, "#2e7d32", "Normalised conservation", "") +
      track(gSeries, 1, "#b58900", "Gap fraction", "") +
      '<p class="dna-hint">A break in a line is a column with nothing to report, not a value ' +
      "of zero. Entropy and conservation are mirror images by construction; both are drawn " +
      "because readers reach for different ones. Exports always carry the raw per-column " +
      "values, never the smoothed series.</p></div>";

    /* ---- consensus ---- */
    html += '<div class="card"><div class="dna-panel-head"><h3>Consensus</h3>' +
      '<span class="dna-panel-note">excluded columns shown as \u2013</span></div>' +
      '<div class="dna-seq">' + esc(analysis.consensus) + "</div>" +
      '<p class="dna-hint">The most frequent canonical residue per column. On an exact tie the ' +
      "alphabetically first is taken and the column is flagged in the table below, so the " +
      "arbitrary choice stays visible.</p></div>";

    /* ---- per-column table ---- */
    var shown = analysis.columns.slice(0, 600);
    html += '<div class="card"><div class="dna-panel-head"><h3>Per-column detail</h3>' +
      '<span class="dna-panel-note">' + analysis.width + " columns" +
      (analysis.width > 600 ? ", showing the first 600" : "") + "</span></div>" +
      '<p class="dna-hint">Reference positions are the residue numbers of <b>' +
      esc(refRow.id) + "</b>. A dash means that column is a gap in the reference, so it " +
      "matches no residue of that sequence.</p>" +
      '<div class="dna-table-wrap" style="max-height:420px;overflow-y:auto">' +
      '<table class="dna-table"><thead><tr><th>Column</th><th>Ref pos</th><th>Ref</th>' +
      "<th>Consensus</th><th>Entropy</th><th>Conservation</th><th>Gap</th>" +
      "<th>Distinct</th><th>Residues</th></tr></thead><tbody>" +
      shown.map(function (c) {
        var m = map[c.column - 1];
        var cls = !c.reportable ? "cv-na" : !c.passesGapFilter ? "cv-filtered" : "";
        var residues = Object.keys(c.counts).sort(function (a, b) {
          return c.counts[b] - c.counts[a] || (a < b ? -1 : 1); })
          .map(function (aa) { return aa + "\u00d7" + c.counts[aa]; });
        Object.keys(c.otherCounts).sort().forEach(function (o) {
          residues.push('<span class="cv-other">' + esc(o) + "\u00d7" + c.otherCounts[o] +
            "</span>"); });
        return '<tr class="' + cls + '"><td>' + int(c.column) + "</td><td>" +
          (m.referencePosition === null ? '<span class="dna-faint">\u2014</span>'
            : int(m.referencePosition)) + "</td><td>" +
          (m.referenceResidue === null ? '<span class="dna-faint">\u2014</span>'
            : esc(m.referenceResidue)) + '</td><td class="dna-td-seq">' +
          (c.included && c.consensus ? esc(c.consensus) +
            (c.consensusTied ? '<span class="cv-tie" title="tied with another residue">' +
              "\u2248</span>" : "") : '<span class="dna-faint">\u2014</span>') +
          "</td><td>" + (c.entropy === null ? '<span class="cv-naval">n/a</span>'
            : num(c.entropy, 3)) + "</td><td>" +
          (c.conservation === null ? '<span class="cv-naval">n/a</span>'
            : num(c.conservation, 3)) + "</td><td>" + pct(c.gapFraction, 0) + "</td><td>" +
          int(c.distinct) + '</td><td class="dna-td-seq">' + residues.join(" ") + "</td></tr>";
      }).join("") + "</tbody></table></div></div>";

    /* ---- exports ---- */
    html += '<div class="card"><div class="dna-panel-head"><h3>Take it with you</h3></div>' +
      '<div class="dna-controls">' +
      '<button type="button" class="dna-btn dna-btn--ghost" id="cvDlColumns">Per-column (.csv)</button>' +
      '<button type="button" class="dna-btn dna-btn--ghost" id="cvDlFreq">Frequencies (.csv)</button>' +
      '<button type="button" class="dna-btn dna-btn--ghost" id="cvDlConsensus">Consensus (.fasta)</button>' +
      '<button type="button" class="dna-btn dna-btn--ghost" id="cvDlJson">Results (.json)</button>' +
      "</div>" +
      '<p class="dna-hint">Exports carry the alphabet, the gap threshold, which row was the ' +
      "reference, and the column-inclusion flags, so the same filtering can be reproduced. " +
      "Column numbers and reference residue numbers are separate fields. Unavailable values " +
      "are null in JSON and empty in CSV, never zero.</p></div>";

    return html;
  }

  /* -------------------------------------------------------------- export */

  function resultObject() {
    var s = state.last;
    if (!s) return null;
    var a = s.analysis;
    return {
      tool: "conserva",
      version: VERSION,
      generated: new Date().toISOString(),
      settings: {
        alphabet: a.type,
        canonicalAlphabet: a.canonical,
        canonicalSize: a.canonical.length,
        maxGapFraction: s.cfg.maxGapFraction,
        smoothingWindow: s.cfg.window,
        referenceRow: s.rows[state.refIndex].id,
        referenceRowIndex: state.refIndex + 1
      },
      conventions: {
        entropy: "Shannon entropy in bits over canonical non-gap characters only",
        conservation: "1 - H/log2(K) with K the canonical alphabet size",
        weighting: "unweighted: every sequence counts once; this is not an evolutionary rate",
        missing: "a column with no canonical character reports null, never zero",
        coordinates: "alignment column numbers and reference residue numbers are separate " +
          "fields; a column gapped in the reference has a null reference position",
        consensusTie: "most frequent canonical residue; on an exact tie the alphabetically " +
          "first is taken and the column is flagged tied",
        smoothing: "exported values are raw per-column, never smoothed"
      },
      provenance: {
        method: "in-browser per-column analysis of a supplied alignment; no alignment is built",
        validation: "column entropy cross-checked against scipy.stats.entropy"
      },
      counts: {
        sequences: a.depth,
        columns: a.width,
        referenceResidues: C.referenceLength(s.rows, state.refIndex),
        columnsIncluded: a.includedCount,
        columnsExcludedByGapThreshold: a.excludedByGap,
        columnsWithoutCanonicalCharacters: a.unreportable
      },
      warnings: [],
      errors: [],
      summary: {
        meanEntropy: a.meanEntropy,
        meanConservation: a.meanConservation,
        maxEntropyPossible: a.maxEntropy,
        consensus: a.consensus
      },
      sequences: s.rows.map(function (r) { return { id: r.id, length: r.seq.length }; }),
      columns: a.columns.map(function (c, i) {
        var m = s.map[i];
        return {
          column: c.column,
          referencePosition: m.referencePosition,
          referenceResidue: m.referenceResidue,
          consensus: c.included ? c.consensus : null,
          consensusFraction: c.included ? c.consensusFraction : null,
          consensusTied: c.consensusTied,
          entropy: c.entropy,
          conservation: c.conservation,
          gapFraction: c.gapFraction,
          gaps: c.gaps,
          canonicalCount: c.canonicalCount,
          otherCount: c.otherCount,
          distinct: c.distinct,
          counts: c.counts,
          frequencies: c.frequencies,
          included: c.included
        };
      })
    };
  }

  function header(extra) {
    var s = state.last;
    return [["# conserva", VERSION, new Date().toISOString()],
            ["# alphabet", s.analysis.type, "canonical", s.analysis.canonical],
            ["# sequences", s.analysis.depth, "columns", s.analysis.width],
            ["# reference_row", s.rows[state.refIndex].id],
            ["# max_gap_fraction", s.cfg.maxGapFraction],
            ["# note", "entropy is unweighted and is not an evolutionary rate"],
            ["# note", "empty entropy means no canonical character in that column, not zero"]]
           .concat(extra || []).concat([[]]);
  }

  function columnsCsv() {
    var s = state.last;
    var rows = header([]);
    rows.push(["column", "reference_position", "reference_residue", "consensus",
               "consensus_fraction", "consensus_tied", "entropy_bits", "conservation",
               "gap_fraction", "gaps", "canonical_count", "other_count", "distinct",
               "included"]);
    s.analysis.columns.forEach(function (c, i) {
      var m = s.map[i];
      rows.push([c.column, m.referencePosition, m.referenceResidue,
                 c.included ? c.consensus : null,
                 c.included && c.consensusFraction !== null ? c.consensusFraction.toFixed(6) : null,
                 c.consensusTied ? "yes" : "no",
                 c.entropy === null ? null : c.entropy.toFixed(6),
                 c.conservation === null ? null : c.conservation.toFixed(6),
                 c.gapFraction === null ? null : c.gapFraction.toFixed(6),
                 c.gaps, c.canonicalCount, c.otherCount, c.distinct,
                 c.included ? "yes" : "no"]);
    });
    return rows.map(function (r) { return r.map(csvCell).join(","); }).join("\r\n") + "\r\n";
  }

  function frequencyCsv() {
    var s = state.last;
    var canon = s.analysis.canonical.split("");
    var rows = header([["# note", "frequencies are over canonical characters and sum to 1"]]);
    rows.push(["column", "reference_position", "canonical_count"].concat(canon));
    s.analysis.columns.forEach(function (c, i) {
      rows.push([c.column, s.map[i].referencePosition, c.canonicalCount]
        .concat(canon.map(function (aa) {
          return c.canonicalCount ? (c.frequencies[aa] || 0).toFixed(6) : null; })));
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

  /* ----------------------------------------------------------------- run */

  function populateReference(rows) {
    var sel = $("cvReference");
    var signature = rows.map(function (r) { return r.id; }).join("\u0000");
    if (signature !== state.signature) {
      state.refIndex = 0;          // a different alignment: row 3 of it is not row 3 of the last
      state.signature = signature;
    }
    var keep = state.refIndex;
    sel.innerHTML = rows.map(function (r, i) {
      return '<option value="' + i + '"' + (i === keep ? " selected" : "") + ">" +
        esc(r.id.length > 48 ? r.id.slice(0, 45) + "\u2026" : r.id) + "</option>";
    }).join("");
    if (keep >= rows.length) { state.refIndex = 0; sel.value = "0"; }
  }

  function run() {
    var parsed = C.parseAlignment(input.value);
    var msgs = "";

    if (!parsed.ok) {
      var extra = "";
      if (parsed.reason === "ragged" && parsed.raggedIds) {
        extra = " Rows of a different length include: " +
          parsed.raggedIds.map(esc).join(", ") + ".";
      }
      messages.innerHTML = notice("error", esc(parsed.message) + extra);
      results.hidden = true;
      return;
    }

    populateReference(parsed.rows);
    state.rows = parsed.rows;

    var chosen = $("cvType").value;
    var detected = C.detectAlphabet(parsed.rows);
    var type = chosen === "auto" ? detected.type : chosen;
    if (chosen === "auto") {
      msgs += notice("", "Read as <b>" + type + "</b> (" +
        (detected.confidence * 100).toFixed(0) + "% consistent). Set the alphabet explicitly " +
        "above if that is wrong.");
    }

    var cfg = settings();
    if (cfg.window % 2 === 0 && cfg.window > 1) {
      msgs += notice("", "A centred window works best with an odd width; " + cfg.window +
        " is used as given, centred on the lower index.");
    }

    var analysis = C.analyse(parsed.rows, {
      type: type, maxGapFraction: cfg.maxGapFraction });
    var map = C.referenceMap(parsed.rows, state.refIndex);

    if (!analysis.includedCount) {
      msgs += notice("warn", "No column passes the current filters, so there is nothing to " +
        "summarise. Raise the maximum gap fraction, or check that the alphabet is right.");
    }

    state.last = { rows: parsed.rows, analysis: analysis, map: map, cfg: cfg, type: type };
    messages.innerHTML = msgs;
    results.innerHTML = render(parsed, analysis, map, cfg);
    results.hidden = false;
    wire();
  }

  function wire() {
    var s = function () { return state.last; };
    var map = {
      cvDlColumns: function () {
        download("conserva-columns.csv", columnsCsv(), "text/csv"); },
      cvDlFreq: function () {
        download("conserva-frequencies.csv", frequencyCsv(), "text/csv"); },
      cvDlConsensus: function () {
        download("conserva-consensus.fasta",
          ">consensus | conserva " + VERSION + " | " + s().analysis.type +
          " | max_gap_fraction " + s().cfg.maxGapFraction + "\n" +
          (s().analysis.consensus.match(/.{1,60}/g) || []).join("\n") + "\n"); },
      cvDlJson: function () {
        download("conserva-results.json", JSON.stringify(resultObject(), null, 2),
          "application/json"); }
    };
    Object.keys(map).forEach(function (id) {
      var el = $(id);
      if (el) el.addEventListener("click", map[id]);
    });
  }

  /* --------------------------------------------------------------- setup */

  $("cvRun").addEventListener("click", run);
  $("cvClear").addEventListener("click", function () {
    input.value = ""; messages.innerHTML = "";
    results.hidden = true; results.innerHTML = "";
    $("cvReference").innerHTML = ""; state.refIndex = 0; state.signature = null;
    input.focus();
  });
  $("cvExampleDna").addEventListener("click", function () {
    input.value = EXAMPLE_DNA; $("cvType").value = "nucleotide";
    state.refIndex = 0; state.signature = null; run();
  });
  $("cvExampleProtein").addEventListener("click", function () {
    input.value = EXAMPLE_PROTEIN; $("cvType").value = "protein";
    state.refIndex = 0; state.signature = null; run();
  });
  $("cvReference").addEventListener("change", function () {
    state.refIndex = parseInt($("cvReference").value, 10) || 0;
    if (!results.hidden) run();
  });
  ["cvType", "cvGapMax", "cvWindow"].forEach(function (id) {
    var el = $(id);
    if (el) el.addEventListener("change", function () { if (!results.hidden) run(); });
  });
  input.addEventListener("keydown", function (ev) {
    if ((ev.ctrlKey || ev.metaKey) && ev.key === "Enter") { ev.preventDefault(); run(); }
  });
})();
