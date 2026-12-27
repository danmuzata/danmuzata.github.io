/* ==========================================================================
   MutCheck — page wiring
   Renders what variant-core.js computes. No science lives here.
   ========================================================================== */

(function () {
  "use strict";

  var V = window.VariantTools, P = window.ProteinTools, A = window.AlignTools;
  if (!V || !P || !A) return;

  var VERSION = "1.0.0";
  var $ = function (id) { return document.getElementById(id); };
  var messages = $("mmMessages"), results = $("mmResults");
  var state = { last: null };

  var EXAMPLE_REF = ">ubiquitin_human | UniProt P0CG48 residues 1-76\n" +
    "MQIFVKTLTGKTITLEVEPSDTIENVKAKIQDKEGIPPDQQRLIFAGKQLEDGRTLSDYNIQKESTLHLVLRLRGG";

  /* Deliberately includes entries that must fail, so the validation is the
     first thing a visitor sees working. Synthetic, not observed variants. */
  var EXAMPLE_CSV =
    "variant_id,substitutions\n" +
    "v1_single,Q2A\n" +
    "v2_double,Q2A;L8V\n" +
    "v3_three_letter,p.Thr9Ser\n" +
    "v4_silent,Q2=\n" +
    "v5_unchanged,\n" +
    "v6_ambiguous_ref,B21A\n" +
    "bad_mismatch,A3V\n" +
    "bad_range,Q999A\n" +
    "bad_conflict,Q2A;Q2V\n" +
    "bad_duplicate,L8V;L8V\n" +
    "bad_notation,M1del";

  var EXAMPLE_FASTA =
    ">v1_substitution | synthetic\n" +
    "MAIFVKTLTGKTITLEVEPSDTIENVKAKIQDKEGIPPDQQRLIFAGKQLEDGRTLSDYNIQKESTLHLVLRLRGG\n" +
    ">v2_deletion | synthetic, 3 residues removed\n" +
    "MQIFVKTLTGKTITLEVEPSENVKAKIQDKEGIPPDQQRLIFAGKQLEDGRTLSDYNIQKESTLHLVLRLRGG\n" +
    ">v3_unknown_residue | synthetic, one position undetermined\n" +
    "MQIFVXTLTGKTITLEVEPSDTIENVKAKIQDKEGIPPDQQRLIFAGKQLEDGRTLSDYNIQKESTLHLVLRLRGG\n" +
    ">v4_identical | synthetic, same as the reference\n" +
    "MQIFVKTLTGKTITLEVEPSDTIENVKAKIQDKEGIPPDQQRLIFAGKQLEDGRTLSDYNIQKESTLHLVLRLRGG";

  var EXAMPLE_REGIONS = "beta grasp fold,1,45\nhydrophobic patch,8,10\nC-terminal tail,72,76";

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
  function signed(n, dp) {
    if (n === null || n === undefined || !isFinite(n)) return "\u2014";
    var v = Number(n).toFixed(dp === undefined ? 1 : dp);
    return (Number(n) > 0 ? "+" : "") + v;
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

  /* -------------------------------------------------------------- inputs */

  function readReference() {
    var recs = A.parseTwo($("mmRef").value);
    if (!recs.length) return { sequence: "", header: "" };
    return { sequence: V.cleanSeq(recs[0].sequence), header: recs[0].header || "reference" };
  }

  /* CSV or FASTA. A line beginning ">" anywhere makes it FASTA; otherwise a
     comma with substitution-shaped text makes it CSV. */
  function detectFormat(text) {
    if (/^\s*>/m.test(text)) return "fasta";
    if (/,/.test(text)) return "csv";
    if (/^[A-Za-z*]\d+[A-Za-z*=]/m.test(text.trim())) return "csv";
    return "fasta";
  }

  function readVariants(ref) {
    var raw = $("mmVariants").value;
    var chosen = $("mmFormat").value;
    var format = chosen === "auto" ? detectFormat(raw) : chosen;
    var out = [];

    if (format === "fasta") {
      A.parseTwo(raw).forEach(function (r, i) {
        out.push({ id: r.header || "variant " + (i + 1), source: "sequence",
                   sequence: V.cleanSeq(r.sequence), annotations: null });
      });
    } else {
      V.parseVariantCsv(raw).rows.forEach(function (r) {
        var parsed = V.parseSubstitutionList(r.substitutions);
        var val = V.validateAnnotations(ref, parsed);
        out.push({ id: r.id, source: "annotation", line: r.line,
                   raw: r.substitutions,
                   sequence: V.applySubstitutions(ref, val.accepted),
                   annotations: val });
      });
    }
    return { format: format, variants: out };
  }

  /* -------------------------------------------------------------- render */

  function errorRows(variants) {
    var rows = [];
    variants.forEach(function (v) {
      if (!v.annotations) return;
      v.annotations.errors.forEach(function (e) {
        rows.push({ id: v.id, raw: e.raw, reason: e.reason, message: e.message });
      });
    });
    return rows;
  }

  var REASON_LABEL = {
    "out-of-range": "Position past the end",
    "reference-mismatch": "Reference residue differs",
    "duplicate": "Repeated annotation",
    "conflict": "Conflicting annotation",
    "malformed": "Not a substitution",
    "unsupported-notation": "Indel notation",
    "unknown-residue-code": "Unknown residue letter",
    "unknown-residue-name": "Unknown residue name",
    "position-not-positive": "Position below 1"
  };

  function render(ref, refHeader, parsed, regions) {
    var variants = parsed.variants;
    var html = "";
    var errs = errorRows(variants);
    var accepted = variants.reduce(function (n, v) {
      return n + (v.annotations ? v.annotations.accepted.length : 0); }, 0);
    var refDesc = V.describe(ref);

    /* ---- validation first: it is the point of the tool ---- */
    html += '<div class="card">' +
      '<div class="dna-stage-head"><span class="dna-stage-step">1</span>' +
      "<h2>Validation</h2>" +
      '<span class="dna-stage-sub">' + esc(refHeader) + " \u00b7 " + ref.length +
      " residues</span></div>";

    html += '<div class="dna-stats">' +
      stat(int(variants.length), "", "Variants read") +
      (parsed.format === "csv"
        ? stat(int(accepted), "", "Annotations accepted") +
          stat(int(errs.length), "", "Annotations rejected")
        : stat("\u2014", "", "Annotations", "sequences were supplied, so there is nothing to validate")) +
      stat(int(ref.length), "aa", "Reference length") +
      "</div>";

    if (parsed.format === "fasta") {
      html += notice("", "Variant <b>sequences</b> were supplied, so there are no annotations " +
        "to validate. Differences below are read directly from the sequences.");
    } else if (!errs.length) {
      html += notice("ok", "Every annotation is consistent with the reference.");
    } else {
      html += notice("warn", int(errs.length) + " annotation" + (errs.length === 1 ? "" : "s") +
        " rejected and <b>not applied</b>. Each is listed below with its reason.");
      html += '<div class="dna-table-wrap"><table class="dna-table"><thead><tr>' +
        "<th>Variant</th><th>Entry</th><th>Reason</th><th>What is wrong</th>" +
        "</tr></thead><tbody>" +
        errs.map(function (e) {
          return '<tr class="mm-err"><td>' + esc(e.id) + '</td><td class="dna-td-seq">' +
            esc(e.raw) + "</td><td>" + esc(REASON_LABEL[e.reason] || e.reason) + "</td><td>" +
            esc(e.message) + "</td></tr>";
        }).join("") + "</tbody></table></div>";
    }
    html += "</div>";

    /* ---- per-variant summary ---- */
    var compared = variants.map(function (v) {
      var c = V.compare(ref, v.sequence, {
        matrix: $("mmMatrix").value, gap: parseInt($("mmGap").value, 10), mode: "global" });
      var d = V.describe(v.sequence);
      return { id: v.id, source: v.source, sequence: v.sequence, annotations: v.annotations,
               comparison: c, descriptors: d, change: V.describeChange(refDesc, d) };
    });
    state.last = { ref: ref, refHeader: refHeader, refDesc: refDesc,
                   format: parsed.format, variants: compared, regions: regions };

    html += '<div class="card">' +
      '<div class="dna-stage-head"><span class="dna-stage-step">2</span>' +
      "<h2>Per-variant summary</h2></div>" +
      '<div class="dna-table-wrap"><table class="dna-table"><thead><tr>' +
      "<th>Variant</th><th>Length</th><th>Compared</th><th>Substitutions</th>" +
      "<th>Ambiguous</th><th>Unknown</th><th>Indels</th><th>Hamming</th>" +
      "</tr></thead><tbody>" +
      compared.map(function (v) {
        var c = v.comparison;
        if (!c.ok) {
          return "<tr><td>" + esc(v.id) + '</td><td colspan="7">' + esc(c.message) + "</td></tr>";
        }
        return "<tr><td>" + esc(v.id) + "</td><td>" + int(c.variantLength) + "</td><td>" +
          (c.method === "direct" ? "directly" : "aligned") + "</td><td>" +
          int(c.substitutedCount) + "</td><td>" +
          (c.ambiguousCount ? int(c.ambiguousCount) : "0") + "</td><td>" +
          (c.unknownCount ? '<span class="mm-missing">' + int(c.unknownCount) + "</span>" : "0") +
          "</td><td>" + int(c.indels.length) + "</td><td>" +
          (c.hammingDefined ? int(c.hammingDistance)
            : '<span class="mm-na" title="not defined between sequences of different length">' +
              "n/a</span>") +
          "</td></tr>";
      }).join("") + "</tbody></table></div>" +
      '<p class="dna-hint">Hamming distance counts differing positions between sequences of the ' +
      "same length. For a variant of a different length there is no such quantity, so it is " +
      "shown as <b>n/a</b> rather than replaced by the number of aligned mismatches, which is " +
      "a different number that moves with the gap cost.</p>" +
      "</div>";

    /* ---- observed mutation table ---- */
    var muts = [];
    compared.forEach(function (v) {
      if (!v.comparison.ok) return;
      v.comparison.substitutions.forEach(function (s) {
        muts.push({ id: v.id, position: s.position, from: s.from, to: s.to,
                    label: s.label, status: s.status,
                    regions: V.regionsFor(s.position, regions) });
      });
    });
    muts.sort(function (a, b) { return a.position - b.position || (a.id < b.id ? -1 : 1); });

    html += '<div class="card">' +
      '<div class="dna-stage-head"><span class="dna-stage-step">3</span>' +
      "<h2>Observed changes</h2>" +
      '<span class="dna-stage-sub">' + muts.length + " across " + compared.length +
      " variant" + (compared.length === 1 ? "" : "s") + "</span></div>" +
      (muts.length
        ? '<div class="dna-table-wrap" style="max-height:420px;overflow-y:auto">' +
          '<table class="dna-table"><thead><tr><th>Position</th><th>Change</th>' +
          "<th>Variant</th><th>Status</th>" + (regions.length ? "<th>Regions</th>" : "") +
          "</tr></thead><tbody>" +
          muts.map(function (m) {
            return '<tr class="mm-st-' + m.status + '"><td>' + int(m.position) +
              '</td><td class="dna-td-seq">' + esc(m.label) + "</td><td>" + esc(m.id) +
              "</td><td>" + esc(m.status) + "</td>" +
              (regions.length ? "<td>" + (m.regions.length
                ? m.regions.map(function (r) {
                    return '<span class="mm-region">' + esc(r.label) + "</span>"; }).join(" ")
                : '<span class="dna-faint">\u2014</span>') + "</td>" : "") +
              "</tr>";
          }).join("") + "</tbody></table></div>"
        : '<p class="dna-empty">No differences from the reference in any variant.</p>') +
      "</div>";

    /* ---- per-position counts and the matrix ---- */
    var matrix = V.buildMatrix(ref, compared);
    var posKeys = Object.keys(matrix.positions).map(Number).sort(function (a, b) { return a - b; });

    html += '<div class="card">' +
      '<div class="dna-stage-head"><span class="dna-stage-step">4</span>' +
      "<h2>Positions that vary</h2>" +
      '<span class="dna-stage-sub">' + posKeys.length + " of " + ref.length + "</span></div>" +
      (posKeys.length
        ? '<div class="dna-table-wrap" style="max-height:360px;overflow-y:auto">' +
          '<table class="dna-table"><thead><tr><th>Position</th><th>Reference</th>' +
          "<th>Wild type</th><th>Substituted</th><th>Ambiguous</th><th>Missing</th>" +
          "<th>Observed residues</th></tr></thead><tbody>" +
          posKeys.map(function (p) {
            var row = matrix.positions[p], c = row.counts;
            return "<tr><td>" + int(p) + '</td><td class="dna-td-seq">' + esc(row.reference) +
              "</td><td>" + int(c.wt) + "</td><td>" + int(c.substituted) + "</td><td>" +
              (c.ambiguous ? int(c.ambiguous) : "0") + "</td><td>" +
              (c.missing ? '<span class="mm-missing">' + int(c.missing) + "</span>" : "0") +
              '</td><td class="dna-td-seq">' +
              Object.keys(row.observed).sort().map(function (aa) {
                return esc(aa) + "\u00d7" + row.observed[aa]; }).join(" ") +
              "</td></tr>";
          }).join("") + "</tbody></table></div>" +
          '<p class="dna-hint"><b>Wild type</b>, <b>missing</b> and <b>substituted</b> are ' +
          "counted apart and never merged. A variant with no determined residue at a position " +
          "is missing there, not wild type: treating absent data as evidence of no change is " +
          "the commonest way a table like this misleads.</p>"
        : '<p class="dna-empty">No position varies across the supplied variants.</p>');

    /* variant-by-position matrix, only where it stays readable */
    if (posKeys.length && posKeys.length <= 60 && compared.length <= 40) {
      html += '<div class="mm-matrix-wrap"><table class="mm-matrix"><thead><tr><th>Variant</th>' +
        posKeys.map(function (p) {
          return '<th><span class="mm-pos">' + p + "</span><br>" +
            esc(matrix.positions[p].reference) + "</th>"; }).join("") +
        "</tr></thead><tbody>" +
        matrix.rows.map(function (r) {
          return "<tr><th>" + esc(r.id) + "</th>" + posKeys.map(function (p) {
            var c = r.cells[p];
            if (!c) return '<td class="mm-c-wt" title="wild type">\u00b7</td>';
            if (c.state === "missing")
              return '<td class="mm-c-missing" title="no determined residue">?</td>';
            return '<td class="mm-c-' + (c.status === "ambiguous" ? "amb" : "sub") +
              '" title="' + esc(matrix.positions[p].reference + p + c.to) + '">' +
              esc(c.to) + "</td>";
          }).join("") + "</tr>";
        }).join("") + "</tbody></table></div>" +
        '<p class="dna-legend"><span class="mm-key mm-c-wt">\u00b7</span> wild type ' +
        '<span class="mm-key mm-c-sub">A</span> substituted ' +
        '<span class="mm-key mm-c-amb">B</span> ambiguous ' +
        '<span class="mm-key mm-c-missing">?</span> missing</p>';
    } else if (posKeys.length) {
      html += notice("", "The variant-by-position matrix is drawn for up to 60 varying " +
        "positions and 40 variants. This set has " + posKeys.length + " and " +
        compared.length + ", so the table above and the CSV export carry the same information.");
    }
    html += "</div>";

    /* ---- indels and unaligned regions ---- */
    var hasIndels = compared.some(function (v) {
      return v.comparison.ok && (v.comparison.indels.length || v.comparison.unalignedRegions.length);
    });
    if (hasIndels) {
      html += '<div class="card">' +
        '<div class="dna-stage-head"><span class="dna-stage-step">5</span>' +
        "<h2>Indels and unaligned regions</h2></div>" +
        '<p class="dna-hint">Reported separately from substitutions, because they are a ' +
        "different kind of difference and a direct position-by-position comparison would " +
        "misreport every residue after them.</p>" +
        '<div class="dna-table-wrap"><table class="dna-table"><thead><tr><th>Variant</th>' +
        "<th>Type</th><th>Reference span</th><th>Length</th><th>Sequence</th>" +
        "</tr></thead><tbody>" +
        compared.map(function (v) {
          if (!v.comparison.ok) return "";
          var rows = v.comparison.indels.map(function (e) {
            return "<tr><td>" + esc(v.id) + "</td><td>" + esc(e.type) + "</td><td>" +
              int(e.referenceStart) + (e.referenceEnd !== e.referenceStart
                ? "\u2013" + int(e.referenceEnd) : "") +
              "</td><td>" + e.length + '</td><td class="dna-td-seq">' +
              esc(e.reference || e.query) + "</td></tr>";
          });
          v.comparison.unalignedRegions.filter(function (u) {
            return u.kind === "outside-alignment"; }).forEach(function (u) {
            rows.push("<tr><td>" + esc(v.id) + "</td><td>outside alignment</td><td>" +
              int(u.start) + "\u2013" + int(u.end) + "</td><td>" + u.length +
              '</td><td class="dna-td-seq">' + esc(u.reference) + "</td></tr>");
          });
          return rows.join("");
        }).join("") + "</tbody></table></div></div>";
    }

    /* ---- descriptors ---- */
    html += '<div class="card">' +
      '<div class="dna-stage-head"><span class="dna-stage-step">' + (hasIndels ? "6" : "5") +
      '</span><h2>Observed descriptor changes</h2></div>' +
      '<div class="dna-table-wrap"><table class="dna-table"><thead><tr><th>Variant</th>' +
      "<th>Weight (Da)</th><th>&Delta; weight</th><th>pI</th><th>&Delta; pI</th>" +
      "<th>GRAVY</th><th>&Delta; GRAVY</th></tr></thead><tbody>" +
      '<tr class="mm-refrow"><td>' + esc(refHeader) + " <i>(reference)</i></td><td>" +
      num(refDesc.molecularWeight, 2) + "</td><td>\u2014</td><td>" +
      num(refDesc.isoelectricPoint, 2) + "</td><td>\u2014</td><td>" +
      num(refDesc.gravy, 3) + "</td><td>\u2014</td></tr>" +
      compared.map(function (v) {
        var d = v.descriptors, ch = v.change;
        var mark = d && d.partial ? '<span class="dna-partial" title="unknown residues present; ' +
          'computed over defined residues only">partial</span> ' : "";
        return "<tr><td>" + esc(v.id) + "</td><td>" + mark + num(d && d.molecularWeight, 2) +
          "</td><td>" + (ch && ch.comparable ? signed(ch.molecularWeight, 2) :
            '<span class="mm-na" title="a descriptor is only differenced when both sequences ' +
            'are fully defined">\u2014</span>') +
          "</td><td>" + num(d && d.isoelectricPoint, 2) + "</td><td>" +
          (ch && ch.comparable ? signed(ch.isoelectricPoint, 2) : "\u2014") +
          "</td><td>" + num(d && d.gravy, 3) + "</td><td>" +
          (ch && ch.comparable ? signed(ch.gravy, 3) : "\u2014") + "</td></tr>";
      }).join("") + "</tbody></table></div>" +
      notice("warn", "These are <b>descriptions, not consequences</b>. A change of 30 daltons " +
        "and 0.1 GRAVY is a change of 30 daltons and 0.1 GRAVY. Nothing here predicts " +
        "pathogenicity, function, stability or resistance, and no number on this page should " +
        "be read as doing so.") +
      "</div>";

    /* ---- exports ---- */
    html += '<div class="card"><div class="dna-panel-head"><h3>Take it with you</h3></div>' +
      '<div class="dna-controls">' +
      '<button type="button" class="dna-btn dna-btn--ghost" id="mmDlNorm">Normalised annotations (.csv)</button>' +
      '<button type="button" class="dna-btn dna-btn--ghost" id="mmDlErr">Validation errors (.csv)</button>' +
      '<button type="button" class="dna-btn dna-btn--ghost" id="mmDlMatrix">Position matrix (.csv)</button>' +
      '<button type="button" class="dna-btn dna-btn--ghost" id="mmDlJson">Results (.json)</button>' +
      "</div>" +
      '<p class="dna-hint">Exports carry the reference, the comparison method used for each ' +
      "variant, the alignment settings where one was needed, and the validation errors \u2014 " +
      "so a rejected annotation stays visible in the record rather than vanishing. Unavailable " +
      "values are null in JSON and empty in CSV, never zero.</p></div>";

    return html;
  }

  /* -------------------------------------------------------------- export */

  function resultObject() {
    var s = state.last;
    if (!s) return null;
    return {
      tool: "mutcheck",
      version: VERSION,
      generated: new Date().toISOString(),
      settings: {
        variantFormat: s.format,
        alignmentMatrix: $("mmMatrix").value,
        alignmentGap: parseInt($("mmGap").value, 10),
        gapModel: "linear"
      },
      conventions: {
        coordinates: "1-based inclusive, against the reference",
        hammingDistance: "reported only for variants of the same length as the reference",
        unknownResidues: "X is unknown, counted apart from wild type and from substituted",
        descriptorChanges: "differenced only when both sequences are fully defined",
        interpretation: "descriptive only; no pathogenicity, functional, stability or " +
          "resistance inference is made or implied"
      },
      provenance: {
        reference: s.refHeader,
        referenceLength: s.ref.length,
        method: "in-browser annotation validation and comparison; unequal lengths aligned " +
          "with Needleman-Wunsch, linear gap cost",
        dependencies: { substitutionMatrices: "Biopython 1.86", descriptors: "SeqBench cores" }
      },
      counts: {
        variants: s.variants.length,
        annotationsAccepted: s.variants.reduce(function (n, v) {
          return n + (v.annotations ? v.annotations.accepted.length : 0); }, 0),
        annotationsRejected: s.variants.reduce(function (n, v) {
          return n + (v.annotations ? v.annotations.errors.length : 0); }, 0)
      },
      warnings: [],
      errors: s.variants.reduce(function (acc, v) {
        if (v.annotations) v.annotations.errors.forEach(function (e) {
          acc.push({ variant: v.id, entry: e.raw, reason: e.reason, message: e.message }); });
        return acc;
      }, []),
      reference: {
        header: s.refHeader, sequence: s.ref,
        molecularWeight: s.refDesc.molecularWeight,
        isoelectricPoint: s.refDesc.isoelectricPoint,
        gravy: s.refDesc.gravy
      },
      regions: s.regions,
      variants: s.variants.map(function (v) {
        var c = v.comparison;
        return {
          id: v.id, source: v.source, sequence: v.sequence,
          comparisonMethod: c.ok ? c.method : null,
          length: c.ok ? c.variantLength : null,
          substitutions: c.ok ? c.substitutions : [],
          substitutedCount: c.ok ? c.substitutedCount : null,
          ambiguousCount: c.ok ? c.ambiguousCount : null,
          unknownCount: c.ok ? c.unknownCount : null,
          indels: c.ok ? c.indels : [],
          unalignedRegions: c.ok ? c.unalignedRegions : [],
          hammingDistance: c.ok && c.hammingDefined ? c.hammingDistance : null,
          coordinateMap: c.ok && c.method === "aligned" ? c.coordinateMap : null,
          descriptors: v.descriptors,
          descriptorChange: v.change && v.change.comparable ? v.change : null,
          acceptedAnnotations: v.annotations ? v.annotations.accepted : null,
          rejectedAnnotations: v.annotations ? v.annotations.errors : null
        };
      })
    };
  }

  function normalisedCsv() {
    var s = state.last;
    var rows = [["# mutcheck", VERSION, new Date().toISOString()],
                ["# reference", s.refHeader],
                ["# reference_length", s.ref.length],
                ["# coordinates", "1-based against the reference"],
                ["# note", "only accepted annotations appear here; rejected entries are in " +
                           "the validation errors export"],
                [],
                ["variant_id", "position", "reference_residue", "variant_residue",
                 "label", "status", "comparison_method", "regions"]];
    s.variants.forEach(function (v) {
      if (!v.comparison.ok) return;
      v.comparison.substitutions.forEach(function (sub) {
        rows.push([v.id, sub.position, sub.from, sub.to, sub.label, sub.status,
                   v.comparison.method,
                   V.regionsFor(sub.position, s.regions).map(function (r) {
                     return r.label; }).join("; ")]);
      });
    });
    return rows.map(function (r) { return r.map(csvCell).join(","); }).join("\r\n") + "\r\n";
  }

  function errorsCsv() {
    var s = state.last;
    var rows = [["# mutcheck", VERSION, new Date().toISOString()],
                ["# reference", s.refHeader],
                ["# note", "these entries were rejected and NOT applied"],
                [],
                ["variant_id", "entry", "reason", "message"]];
    s.variants.forEach(function (v) {
      if (!v.annotations) return;
      v.annotations.errors.forEach(function (e) {
        rows.push([v.id, e.raw, e.reason, e.message]);
      });
    });
    return rows.map(function (r) { return r.map(csvCell).join(","); }).join("\r\n") + "\r\n";
  }

  function matrixCsv() {
    var s = state.last;
    var m = V.buildMatrix(s.ref, s.variants);
    var keys = Object.keys(m.positions).map(Number).sort(function (a, b) { return a - b; });
    var rows = [["# mutcheck", VERSION, new Date().toISOString()],
                ["# reference", s.refHeader],
                ["# cells", "wt = reference residue, a letter = substituted residue, " +
                            "? = no determined residue"],
                [],
                ["variant_id"].concat(keys.map(function (p) {
                  return m.positions[p].reference + String(p); }))];
    m.rows.forEach(function (r) {
      rows.push([r.id].concat(keys.map(function (p) {
        var c = r.cells[p];
        if (!c) return "wt";
        if (c.state === "missing") return "?";
        return c.to;
      })));
    });
    rows.push([]);
    rows.push(["position", "reference", "wild_type", "substituted", "ambiguous", "missing"]);
    keys.forEach(function (p) {
      var c = m.positions[p].counts;
      rows.push([p, m.positions[p].reference, c.wt, c.substituted, c.ambiguous, c.missing]);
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

  function run() {
    var ref = readReference();
    var msgs = "";

    if (!ref.sequence) {
      messages.innerHTML = notice("error", "A reference protein sequence is needed.");
      results.hidden = true;
      return;
    }
    var nonStandard = ref.sequence.split("").filter(function (c) {
      return !V.isStandard(c) && c !== "*"; });
    if (nonStandard.length) {
      msgs += notice("warn", "The reference contains " + nonStandard.length +
        " residue" + (nonStandard.length === 1 ? "" : "s") +
        " that are not one of the 20 standard amino acids. Annotations against those " +
        "positions can only be checked loosely, and descriptors are computed over the " +
        "defined residues only.");
    }
    if (!$("mmVariants").value.trim()) {
      messages.innerHTML = msgs + notice("error",
        "Supply variants: either FASTA records, or a CSV of variant_id and substitutions.");
      results.hidden = true;
      return;
    }

    var parsed = readVariants(ref.sequence);
    if (!parsed.variants.length) {
      messages.innerHTML = msgs + notice("error", "No variants could be read from that input. " +
        "Expected FASTA records, or rows of variant_id,substitutions.");
      results.hidden = true;
      return;
    }
    if ($("mmFormat").value === "auto") {
      msgs += notice("", "Variants read as <b>" +
        (parsed.format === "csv" ? "substitution annotations" : "sequences") +
        "</b>. Set the format explicitly above if that is wrong.");
    }

    var reg = V.parseRegions($("mmRegions").value);
    reg.errors.forEach(function (e) {
      msgs += notice("warn", "Region line " + e.line + " ignored: " + esc(e.message) +
        " \u2014 \u201c" + esc(e.raw) + "\u201d");
    });
    var outOfRange = reg.regions.filter(function (r) { return r.start > ref.sequence.length; });
    if (outOfRange.length) {
      msgs += notice("warn", outOfRange.length + " region" + (outOfRange.length === 1 ? "" : "s") +
        " start past the end of the reference and will never match.");
    }

    messages.innerHTML = msgs;
    results.innerHTML = render(ref.sequence, ref.header, parsed, reg.regions);
    results.hidden = false;
    wire();
  }

  function wire() {
    var map = {
      mmDlNorm: function () { download("mutcheck-annotations.csv", normalisedCsv(), "text/csv"); },
      mmDlErr: function () { download("mutcheck-validation-errors.csv", errorsCsv(), "text/csv"); },
      mmDlMatrix: function () { download("mutcheck-position-matrix.csv", matrixCsv(), "text/csv"); },
      mmDlJson: function () {
        download("mutcheck-results.json", JSON.stringify(resultObject(), null, 2),
          "application/json"); }
    };
    Object.keys(map).forEach(function (id) {
      var el = $(id);
      if (el) el.addEventListener("click", map[id]);
    });
  }

  /* --------------------------------------------------------------- setup */

  $("mmRun").addEventListener("click", run);
  $("mmClear").addEventListener("click", function () {
    $("mmRef").value = ""; $("mmVariants").value = ""; $("mmRegions").value = "";
    messages.innerHTML = ""; results.hidden = true; results.innerHTML = "";
    $("mmRef").focus();
  });
  $("mmExampleCsv").addEventListener("click", function () {
    $("mmRef").value = EXAMPLE_REF; $("mmVariants").value = EXAMPLE_CSV;
    $("mmRegions").value = EXAMPLE_REGIONS; $("mmFormat").value = "csv"; run();
  });
  $("mmExampleFasta").addEventListener("click", function () {
    $("mmRef").value = EXAMPLE_REF; $("mmVariants").value = EXAMPLE_FASTA;
    $("mmRegions").value = EXAMPLE_REGIONS; $("mmFormat").value = "fasta"; run();
  });
  ["mmFormat", "mmMatrix", "mmGap"].forEach(function (id) {
    var el = $(id);
    if (el) el.addEventListener("change", function () { if (!results.hidden) run(); });
  });
  [$("mmRef"), $("mmVariants"), $("mmRegions")].forEach(function (el) {
    el.addEventListener("keydown", function (ev) {
      if ((ev.ctrlKey || ev.metaKey) && ev.key === "Enter") { ev.preventDefault(); run(); }
    });
  });
})();
