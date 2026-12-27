/* ==========================================================================
   MutCheck — observed protein variant comparator, core
   Danny Muzata · https://danmuzata.github.io/tools/mutcheck.html

   Validates supplied variant annotations against a reference and describes
   how already-observed sequences differ from it. No DOM, no network.

   The point of this file is the validation. An annotation like A3V asserts
   three things at once: that position 3 exists, that the reference residue
   there is alanine, and that the variant carries valine. Each is checked
   separately and each failure is reported with its own reason, because
   "A3V is wrong" is not useful to anyone trying to fix a variant table.

   What this file will not do: turn any difference it finds into a claim
   about pathogenicity, function, stability or resistance. It reports what
   changed. Whether a change matters is not a question a comparator can
   answer, and a number that looks like an answer would be worse than none.
   ========================================================================== */

(function (root, factory) {
  var api = factory(
    typeof require === "function" ? require("./protein-analyzer.js") : root.ProteinTools,
    typeof require === "function" ? require("./align-core.js") : root.AlignTools
  );
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.VariantTools = api;
})(typeof self !== "undefined" ? self : this, function (P, A) {
  "use strict";

  /* The 20 standard residues, plus the ambiguity and gap codes that turn up
     in real files. X is "unknown", which is NOT the same as "unchanged" and
     is never silently treated as the reference residue. */
  var STANDARD = "ACDEFGHIKLMNPQRSTVWY";
  var AMBIGUOUS = "BZJX";
  var STOP = "*";

  function isStandard(c) { return STANDARD.indexOf(c) !== -1; }
  function isAmbiguous(c) { return AMBIGUOUS.indexOf(c) !== -1; }
  function isKnownResidue(c) { return isStandard(c) || isAmbiguous(c) || c === STOP; }

  function cleanSeq(s) {
    return String(s || "").toUpperCase().replace(/[^A-Z*]/g, "");
  }

  /* ------------------------------------------------------- substitutions */

  /* Conventional one-letter notation: reference residue, 1-based position,
     variant residue. A3V. Also accepts A3= and A3A for "no change", and
     p.Ala3Val style three-letter notation, since variant tables arrive in
     whatever the last tool emitted. */
  var THREE = {
    ALA: "A", ARG: "R", ASN: "N", ASP: "D", CYS: "C", GLN: "Q", GLU: "E",
    GLY: "G", HIS: "H", ILE: "I", LEU: "L", LYS: "K", MET: "M", PHE: "F",
    PRO: "P", SER: "S", THR: "T", TRP: "W", TYR: "Y", VAL: "V",
    ASX: "B", GLX: "Z", XLE: "J", XAA: "X", TER: "*", SEC: "U", PYL: "O"
  };

  function parseSubstitution(raw) {
    var text = String(raw || "").trim();
    if (!text) return null;
    var token = text.replace(/^p\./i, "").replace(/[()]/g, "").trim();

    // three-letter form first, so Ala3Val is not read as a one-letter "A"
    var m3 = /^([A-Za-z]{3})(\d+)([A-Za-z]{3}|=)$/.exec(token);
    if (m3) {
      var f3 = THREE[m3[1].toUpperCase()];
      var t3 = m3[3] === "=" ? f3 : THREE[m3[3].toUpperCase()];
      if (!f3 || !t3) {
        return { ok: false, raw: text, reason: "unknown-residue-name",
                 message: "\u201c" + text + "\u201d uses a three-letter residue name that is " +
                   "not recognised." };
      }
      return ok(f3, parseInt(m3[2], 10), t3, text);
    }

    var m1 = /^([A-Za-z*])(\d+)([A-Za-z*]|=)$/.exec(token);
    if (m1) {
      var f1 = m1[1].toUpperCase();
      var t1 = m1[3] === "=" ? f1 : m1[3].toUpperCase();
      if (!isKnownResidue(f1) || !isKnownResidue(t1)) {
        return { ok: false, raw: text, reason: "unknown-residue-code",
                 message: "\u201c" + text + "\u201d uses a residue letter that is not an amino " +
                   "acid code." };
      }
      return ok(f1, parseInt(m1[2], 10), t1, text);
    }

    if (/del|ins|dup|fs|ext/i.test(token)) {
      return { ok: false, raw: text, reason: "unsupported-notation",
               message: "\u201c" + text + "\u201d looks like an insertion, deletion or " +
                 "frameshift. This tool validates substitutions; supply the variant sequence " +
                 "itself and it will be aligned instead." };
    }
    return { ok: false, raw: text, reason: "malformed",
             message: "\u201c" + text + "\u201d is not a substitution. Expected a form like " +
               "A3V or p.Ala3Val." };

    function ok(from, pos, to, src) {
      if (pos < 1) {
        return { ok: false, raw: src, reason: "position-not-positive",
                 message: "\u201c" + src + "\u201d has position " + pos +
                   ". Positions are 1-based, so the first residue is 1." };
      }
      return { ok: true, raw: src, from: from, position: pos, to: to,
               silent: from === to, label: from + pos + to };
    }
  }

  function parseSubstitutionList(text) {
    var parts = String(text || "").split(/[;,|\s]+/).filter(function (s) { return s.length; });
    return parts.map(parseSubstitution).filter(Boolean);
  }

  /* ------------------------------------------------------------ validate */

  /* Every annotation is checked against the reference and each failure
     keeps its own reason. Nothing is dropped silently: a rejected
     annotation appears in `errors`, never just absent from `accepted`. */
  function validateAnnotations(reference, list) {
    var ref = cleanSeq(reference);
    var accepted = [], errors = [], seen = {};

    list.forEach(function (sub, i) {
      if (!sub.ok) {
        errors.push({ index: i, raw: sub.raw, reason: sub.reason, message: sub.message });
        return;
      }
      if (sub.position > ref.length) {
        errors.push({ index: i, raw: sub.raw, reason: "out-of-range",
          position: sub.position,
          message: "Position " + sub.position + " is past the end of the reference, which is " +
            ref.length + " residues long." });
        return;
      }
      var actual = ref.charAt(sub.position - 1);
      if (actual !== sub.from) {
        // An ambiguity code in the annotation that covers the reference
        // residue is a weaker claim, not a wrong one, so it is accepted
        // with a note rather than rejected.
        if (isAmbiguous(sub.from) && A.ambiguousMatch(sub.from, actual, "protein")) {
          sub = Object.assign({}, sub, { ambiguousReference: true, referenceResidue: actual });
        } else {
          errors.push({ index: i, raw: sub.raw, reason: "reference-mismatch",
            position: sub.position, expected: sub.from, found: actual,
            message: "\u201c" + sub.raw + "\u201d says position " + sub.position + " is " +
              sub.from + ", but the reference has " + actual + " there." });
          return;
        }
      }
      var key = String(sub.position);
      if (seen[key]) {
        var prev = seen[key];
        if (prev.to === sub.to) {
          errors.push({ index: i, raw: sub.raw, reason: "duplicate", position: sub.position,
            message: "\u201c" + sub.raw + "\u201d repeats an annotation already given." });
        } else {
          errors.push({ index: i, raw: sub.raw, reason: "conflict", position: sub.position,
            message: "\u201c" + sub.raw + "\u201d conflicts with \u201c" + prev.raw +
              "\u201d: position " + sub.position + " cannot be both " + prev.to + " and " +
              sub.to + "." });
        }
        return;
      }
      seen[key] = sub;
      accepted.push(sub);
    });

    accepted.sort(function (a, b) { return a.position - b.position; });
    return { accepted: accepted, errors: errors, referenceLength: ref.length };
  }

  /* Build the variant sequence the annotations describe. Only accepted
     substitutions are applied, so a variant built here always corresponds
     exactly to what the validation passed. */
  function applySubstitutions(reference, accepted) {
    var chars = cleanSeq(reference).split("");
    accepted.forEach(function (s) { chars[s.position - 1] = s.to; });
    return chars.join("");
  }

  /* ------------------------------------------------------------- compare */

  /* Equal lengths are compared position by position; unequal lengths are
     aligned. The distinction matters, because a Hamming distance between
     sequences of different length is not defined, and a direct comparison
     after an indel reports every downstream residue as substituted. */
  function compare(reference, variant, opts) {
    var options = opts || {};
    var ref = cleanSeq(reference), varSeq = cleanSeq(variant);
    var equalLength = ref.length === varSeq.length;

    if (equalLength) {
      var subs = [], unknown = 0, ambiguous = 0, identical = 0;
      for (var i = 0; i < ref.length; i++) {
        var r = ref.charAt(i), v = varSeq.charAt(i);
        if (r === v) { identical++; continue; }
        if (v === "X" || r === "X") {
          unknown++;
          subs.push({ position: i + 1, from: r, to: v, label: r + (i + 1) + v,
                      status: "unknown" });
          continue;
        }
        if (A.ambiguousMatch(r, v, "protein")) {
          ambiguous++;
          subs.push({ position: i + 1, from: r, to: v, label: r + (i + 1) + v,
                      status: "ambiguous" });
          continue;
        }
        subs.push({ position: i + 1, from: r, to: v, label: r + (i + 1) + v,
                    status: "substituted" });
      }
      var substituted = subs.filter(function (s) { return s.status === "substituted"; }).length;
      return {
        ok: true, method: "direct", equalLength: true,
        referenceLength: ref.length, variantLength: varSeq.length,
        substitutions: subs, substitutedCount: substituted,
        ambiguousCount: ambiguous, unknownCount: unknown, identicalCount: identical,
        /* Hamming distance counts only unambiguous, known differences, and
           is defined here precisely because the lengths match. */
        hammingDistance: substituted,
        hammingDefined: true,
        indels: [], unalignedRegions: [], alignment: null
      };
    }

    var aln = A.align(ref, varSeq, {
      type: "protein", mode: options.mode === "local" ? "local" : "global",
      matrix: options.matrix || "BLOSUM62", gap: typeof options.gap === "number" ? options.gap : -11
    });
    if (!aln.ok) return { ok: false, reason: aln.reason, message: aln.message };

    var map = A.coordinateMap(aln, true);
    var events = A.events(aln, true);
    var subsA = [], unk = 0, amb = 0, same = 0;
    map.forEach(function (row) {
      if (row.status === "identical") { same++; return; }
      if (row.queryResidue === null) return;      // deletion: an indel, not a substitution
      if (row.queryResidue === "X" || row.referenceResidue === "X") {
        unk++;
        subsA.push({ position: row.referencePosition, from: row.referenceResidue,
                     to: row.queryResidue, variantPosition: row.queryPosition,
                     label: row.referenceResidue + row.referencePosition + row.queryResidue,
                     status: "unknown" });
        return;
      }
      if (row.status === "ambiguous") {
        amb++;
        subsA.push({ position: row.referencePosition, from: row.referenceResidue,
                     to: row.queryResidue, variantPosition: row.queryPosition,
                     label: row.referenceResidue + row.referencePosition + row.queryResidue,
                     status: "ambiguous" });
        return;
      }
      subsA.push({ position: row.referencePosition, from: row.referenceResidue,
                   to: row.queryResidue, variantPosition: row.queryPosition,
                   label: row.referenceResidue + row.referencePosition + row.queryResidue,
                   status: "substituted" });
    });

    /* Reference stretches with no aligned partner. In local mode the
       unaligned flanks are reported too, so nothing is quietly dropped. */
    var unaligned = events.filter(function (e) { return e.type === "deletion"; })
      .map(function (e) {
        return { start: e.referenceStart, end: e.referenceEnd, length: e.length,
                 reference: e.reference, kind: "deleted-in-variant" };
      });
    if (aln.mode === "local") {
      if (aln.startA > 1) unaligned.unshift({ start: 1, end: aln.startA - 1,
        length: aln.startA - 1, reference: ref.slice(0, aln.startA - 1), kind: "outside-alignment" });
      if (aln.endA < ref.length) unaligned.push({ start: aln.endA + 1, end: ref.length,
        length: ref.length - aln.endA, reference: ref.slice(aln.endA), kind: "outside-alignment" });
    }

    return {
      ok: true, method: "aligned", equalLength: false,
      referenceLength: ref.length, variantLength: varSeq.length,
      substitutions: subsA,
      substitutedCount: subsA.filter(function (s) { return s.status === "substituted"; }).length,
      ambiguousCount: amb, unknownCount: unk, identicalCount: same,
      /* Not defined between sequences of different length. Reported as null
         rather than as the number of aligned mismatches, which is a
         different quantity that depends on the gap cost. */
      hammingDistance: null,
      hammingDefined: false,
      indels: events.filter(function (e) { return e.type !== "substitution"; }),
      unalignedRegions: unaligned,
      alignment: aln,
      coordinateMap: map
    };
  }

  /* --------------------------------------------------------- descriptors */

  /* Only descriptors that are defined for the sequence as supplied. A
     molecular weight computed over a sequence containing X is a weight for
     a different, shorter protein, so coverage is reported alongside and the
     value is marked partial rather than quoted as fact. */
  function describe(seq) {
    var s = cleanSeq(seq).replace(/\*/g, "");
    if (!s.length) return null;
    var defined = s.split("").filter(isStandard).join("");
    var coverage = s.length ? defined.length / s.length : 0;
    var pi = null;
    try { pi = P.isoelectricPoint(defined); } catch (e) { pi = null; }
    return {
      length: s.length,
      definedLength: defined.length,
      coverage: coverage,
      partial: coverage < 1,
      molecularWeight: defined.length ? P.molecularWeight(defined) : null,
      isoelectricPoint: pi,
      gravy: defined.length ? P.gravy(defined) : null,
      aromaticity: defined.length ? P.aromaticity(defined) : null,
      composition: P.composition(defined)
    };
  }

  function describeChange(refDesc, varDesc) {
    if (!refDesc || !varDesc) return null;
    function diff(a, b) {
      return (a === null || b === null || a === undefined || b === undefined) ? null : b - a;
    }
    return {
      molecularWeight: diff(refDesc.molecularWeight, varDesc.molecularWeight),
      isoelectricPoint: diff(refDesc.isoelectricPoint, varDesc.isoelectricPoint),
      gravy: diff(refDesc.gravy, varDesc.gravy),
      aromaticity: diff(refDesc.aromaticity, varDesc.aromaticity),
      /* Both descriptors must come from a fully defined sequence, or the
         difference is between two different things. */
      comparable: !refDesc.partial && !varDesc.partial
    };
  }

  /* ------------------------------------------------------------- regions */

  function parseRegions(text) {
    var out = [], errors = [];
    String(text || "").split(/\r?\n/).forEach(function (line, i) {
      var t = line.trim();
      if (!t || t.charAt(0) === "#") return;
      var parts = t.split(/\s*,\s*/);
      if (parts.length < 3) {
        errors.push({ line: i + 1, raw: t, message: "Expected label,start,end." });
        return;
      }
      var start = parseInt(parts[parts.length - 2], 10);
      var end = parseInt(parts[parts.length - 1], 10);
      var label = parts.slice(0, parts.length - 2).join(",").trim();
      if (!isFinite(start) || !isFinite(end)) {
        errors.push({ line: i + 1, raw: t, message: "Start and end must be whole numbers." });
        return;
      }
      if (start < 1 || end < start) {
        errors.push({ line: i + 1, raw: t,
          message: "Start must be 1 or more and end must not be before start." });
        return;
      }
      out.push({ label: label || "region " + (out.length + 1), start: start, end: end });
    });
    return { regions: out, errors: errors };
  }

  function regionsFor(position, regions) {
    return (regions || []).filter(function (r) {
      return position >= r.start && position <= r.end;
    });
  }

  /* --------------------------------------------------------- the matrix */

  /* Per-position counts across every variant, plus the variant-by-position
     matrix. A cell is one of three things and they are kept apart:
       "wt"      the variant carries the reference residue
       "sub"     the variant carries something else
       "missing" the variant has no determined residue there
     Collapsing missing into wt would turn absent data into evidence of no
     change, which is the single most common way a matrix like this lies. */
  function buildMatrix(reference, variants) {
    var ref = cleanSeq(reference);
    var positions = {};
    var rows = variants.map(function (v) {
      var cells = {};
      (v.comparison && v.comparison.substitutions || []).forEach(function (s) {
        cells[s.position] = { state: s.status === "unknown" ? "missing" : "sub",
                              to: s.to, status: s.status };
      });
      (v.comparison && v.comparison.unalignedRegions || []).forEach(function (u) {
        for (var p = u.start; p <= u.end; p++) {
          if (!cells[p]) cells[p] = { state: "missing", to: null, status: u.kind };
        }
      });
      return { id: v.id, cells: cells };
    });

    for (var p = 1; p <= ref.length; p++) {
      var counts = { wt: 0, substituted: 0, ambiguous: 0, missing: 0 };
      var observed = {};
      rows.forEach(function (r) {
        var c = r.cells[p];
        if (!c) { counts.wt++; return; }
        if (c.state === "missing") { counts.missing++; return; }
        if (c.status === "ambiguous") counts.ambiguous++; else counts.substituted++;
        if (c.to) observed[c.to] = (observed[c.to] || 0) + 1;
      });
      if (counts.substituted || counts.ambiguous || counts.missing) {
        positions[p] = { position: p, reference: ref.charAt(p - 1),
                         counts: counts, observed: observed };
      }
    }
    return { rows: rows, positions: positions, referenceLength: ref.length };
  }

  /* ---------------------------------------------------------------- CSV */

  /* A CSV of variant_id,substitutions. The header is optional and column
     order is taken from it when present. */
  function parseVariantCsv(text) {
    var lines = String(text || "").split(/\r?\n/).filter(function (l) { return /\S/.test(l); });
    if (!lines.length) return { rows: [], errors: [] };
    var rows = [], errors = [];
    var idCol = 0, subCol = 1, start = 0;
    var first = splitCsvLine(lines[0]).map(function (c) { return c.trim().toLowerCase(); });
    if (first.indexOf("variant_id") !== -1 || first.indexOf("substitutions") !== -1 ||
        first.indexOf("variant") !== -1 || first.indexOf("mutations") !== -1) {
      var i1 = first.indexOf("variant_id"); if (i1 === -1) i1 = first.indexOf("variant");
      var i2 = first.indexOf("substitutions"); if (i2 === -1) i2 = first.indexOf("mutations");
      if (i1 !== -1) idCol = i1;
      if (i2 !== -1) subCol = i2;
      start = 1;
    }
    for (var i = start; i < lines.length; i++) {
      var cells = splitCsvLine(lines[i]);
      if (cells.length === 1 && !cells[0].trim()) continue;
      var id = (cells[idCol] || "").trim() || "variant " + (rows.length + 1);
      var subs = (cells[subCol] || "").trim();
      if (!subs) {
        /* An empty cell is a variant with no substitutions, which is a
           legitimate thing to supply and must not be silently dropped. */
        rows.push({ id: id, substitutions: "", line: i + 1 });
        continue;
      }
      rows.push({ id: id, substitutions: subs, line: i + 1 });
    }
    return { rows: rows, errors: errors };
  }

  function splitCsvLine(line) {
    var out = [], cur = "", q = false;
    for (var i = 0; i < line.length; i++) {
      var ch = line.charAt(i);
      if (q) {
        if (ch === '"') { if (line.charAt(i + 1) === '"') { cur += '"'; i++; } else q = false; }
        else cur += ch;
      } else if (ch === '"') q = true;
      else if (ch === ",") { out.push(cur); cur = ""; }
      else cur += ch;
    }
    out.push(cur);
    return out;
  }

  return {
    STANDARD: STANDARD,
    AMBIGUOUS: AMBIGUOUS,
    isStandard: isStandard,
    isAmbiguous: isAmbiguous,
    cleanSeq: cleanSeq,
    parseSubstitution: parseSubstitution,
    parseSubstitutionList: parseSubstitutionList,
    validateAnnotations: validateAnnotations,
    applySubstitutions: applySubstitutions,
    compare: compare,
    describe: describe,
    describeChange: describeChange,
    parseRegions: parseRegions,
    regionsFor: regionsFor,
    buildMatrix: buildMatrix,
    parseVariantCsv: parseVariantCsv
  };
});
