/* ==========================================================================
   MDPlot — XVG and tabular series core
   Danny Muzata · https://danmuzata.github.io/tools/mdplot.html

   Reads GROMACS .xvg files and plain CSV/TSV, and describes the series in
   them. No DOM, no network, no trajectories: this reads analysis output
   that another program has already produced.

   Two statistical points govern the whole file.

   1. The standard deviation reported here is a SAMPLE standard deviation
      (n-1) describing the spread of the values you supplied. It is NOT a
      standard error of the mean. Successive frames of a trajectory are
      strongly correlated, so dividing by sqrt(n) with n = frame count
      would understate the uncertainty by a large and unknown factor. A
      defensible error bar needs block averaging or an autocorrelation
      time, neither of which this file computes, and neither of which can
      be faked from the series alone.

   2. Frames are not replicates. When several replicas are supplied, the
      across-replica figures are computed from the REPLICA MEANS, with n
      equal to the number of replicas. Pooling every frame of every replica
      and calling the result n would treat one long trajectory as thousands
      of independent measurements.
   ========================================================================== */

(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.XvgTools = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var MAX_POINTS = 2000000;      /* across all series in one load */
  var RENDER_POINTS = 4000;      /* per series, for drawing only */

  /* ------------------------------------------------------------- units */

  /* Every conversion is an exact factor, applied once, and recorded in the
     output so a plot can always say what its axis means. */
  var UNITS = {
    time: {
      ps: { label: "ps", factor: 1 },
      ns: { label: "ns", factor: 0.001 },
      us: { label: "\u00b5s", factor: 1e-6 },
      fs: { label: "fs", factor: 1000 }
    },
    length: {
      nm: { label: "nm", factor: 1 },
      angstrom: { label: "\u00c5", factor: 10 },
      pm: { label: "pm", factor: 1000 }
    },
    energy: {
      "kJ/mol": { label: "kJ/mol", factor: 1 },
      "kcal/mol": { label: "kcal/mol", factor: 1 / 4.184 }
    },
    area: {
      "nm^2": { label: "nm\u00b2", factor: 1 },
      "A^2": { label: "\u00c5\u00b2", factor: 100 }
    },
    none: { none: { label: "", factor: 1 } }
  };

  function convert(value, dimension, from, to) {
    if (value === null || !isFinite(value)) return null;
    var dim = UNITS[dimension];
    if (!dim || !dim[from] || !dim[to]) return value;
    /* go through the base unit (factor 1) so the arithmetic is one
       multiply and one divide, never a chain of roundings */
    return value / dim[from].factor * dim[to].factor;
  }

  function unitLabel(dimension, key) {
    var dim = UNITS[dimension];
    return dim && dim[key] ? dim[key].label : "";
  }

  /* --------------------------------------------------------- xvg parse */

  /* GROMACS writes metadata as `@` grace directives and `#` comments, and
     separates datasets with a lone `&`. Each dataset block becomes its own
     series set rather than being silently concatenated onto the previous
     one, because joining two blocks fabricates a jump between them. */
  function parseXvg(text, sourceName) {
    var lines = String(text || "").split(/\r?\n/);
    var meta = { title: "", subtitle: "", xaxis: "", yaxis: "", legends: {}, type: "xy" };
    var comments = [];
    var blocks = [[]];
    var badRows = [];
    var rowNumber = 0;

    lines.forEach(function (raw) {
      rowNumber++;
      var line = raw.trim();
      if (!line) return;

      if (line.charAt(0) === "#") { comments.push(line.slice(1).trim()); return; }

      if (line.charAt(0) === "@") {
        readDirective(line.slice(1).trim(), meta);
        return;
      }
      if (line.charAt(0) === "&") {            // dataset separator
        if (blocks[blocks.length - 1].length) blocks.push([]);
        return;
      }

      var parts = line.split(/[\s,;]+/).filter(function (s) { return s.length; });
      var nums = parts.map(function (p) {
        var v = Number(p);
        return (p === "" || !isFinite(v)) ? NaN : v;
      });
      if (!nums.length) return;
      if (nums.some(function (v) { return !isFinite(v); })) {
        /* a row carrying nan or inf is recorded and dropped, never coerced
           to zero and never interpolated across */
        badRows.push({ line: rowNumber, text: line.slice(0, 80) });
        return;
      }
      blocks[blocks.length - 1].push(nums);
    });

    blocks = blocks.filter(function (b) { return b.length; });
    if (!blocks.length) {
      return { ok: false, reason: "no-data",
               message: "No numeric rows found in " + (sourceName || "the file") +
                 ". An XVG file has rows of whitespace-separated numbers; lines beginning " +
                 "# or @ are metadata." };
    }

    /* Column count must be consistent inside a block. A ragged block is
       ambiguous and is refused rather than truncated to the narrowest row. */
    for (var b = 0; b < blocks.length; b++) {
      var widths = {};
      blocks[b].forEach(function (r) { widths[r.length] = (widths[r.length] || 0) + 1; });
      var keys = Object.keys(widths);
      if (keys.length > 1) {
        return { ok: false, reason: "ragged",
                 message: "Dataset " + (b + 1) + " of " + (sourceName || "the file") +
                   " has rows with different numbers of columns (" + keys.join(", ") +
                   "). Truncating them would silently drop data, so the file is refused. " +
                   "Check for a stray separator or a partially written file." };
      }
    }

    return { ok: true, meta: meta, comments: comments, blocks: blocks,
             badRows: badRows, source: sourceName || "pasted data" };
  }

  function readDirective(d, meta) {
    var m;
    if ((m = /^title\s+"(.*)"$/i.exec(d))) { meta.title = m[1]; return; }
    if ((m = /^subtitle\s+"(.*)"$/i.exec(d))) { meta.subtitle = m[1]; return; }
    if ((m = /^xaxis\s+label\s+"(.*)"$/i.exec(d))) { meta.xaxis = m[1]; return; }
    if ((m = /^yaxis\s+label\s+"(.*)"$/i.exec(d))) { meta.yaxis = m[1]; return; }
    if ((m = /^s(\d+)\s+legend\s+"(.*)"$/i.exec(d))) { meta.legends[Number(m[1])] = m[2]; return; }
    if ((m = /^TYPE\s+(\S+)/i.exec(d))) { meta.type = m[1].toLowerCase(); return; }
  }

  /* Guess the dimension of an axis from its GROMACS label, so the unit
     menus start somewhere sensible. Always overridable: a guess that
     cannot be corrected is worse than no guess. */
  function guessDimension(label) {
    var s = String(label || "").toLowerCase();
    if (/\(ps\)|\(ns\)|\btime\b|\(fs\)|\(us\)/.test(s)) return { dimension: "time", unit: unitFrom(s, "time") };
    if (/\(nm\^?2\)|\(nm2\)|sas|area/.test(s)) return { dimension: "area", unit: unitFrom(s, "area") };
    if (/\(nm\)|rmsd|rmsf|gyrat|distance|\(a\)/.test(s)) return { dimension: "length", unit: unitFrom(s, "length") };
    if (/kj\/mol|kcal|energy|enthalpy|potential/.test(s)) return { dimension: "energy", unit: unitFrom(s, "energy") };
    return { dimension: "none", unit: "none" };
  }
  function unitFrom(s, dim) {
    if (dim === "time") return /\(ns\)/.test(s) ? "ns" : /\(fs\)/.test(s) ? "fs" :
      /\(us\)/.test(s) ? "us" : "ps";
    if (dim === "length") return /\(a\)|angstrom|\u00c5/.test(s) ? "angstrom" : "nm";
    if (dim === "area") return /a\^?2|\u00c5/.test(s) ? "A^2" : "nm^2";
    if (dim === "energy") return /kcal/.test(s) ? "kcal/mol" : "kJ/mol";
    return "none";
  }

  /* ---------------------------------------------------- tabular parse */

  /* CSV or TSV with a header row. Every numeric column after the first is
     kept as its own series: discarding extra y columns would throw away
     the user's data without telling them. */
  function parseTable(text, sourceName) {
    var lines = String(text || "").split(/\r?\n/).filter(function (l) { return /\S/.test(l); });
    if (!lines.length) {
      return { ok: false, reason: "no-data", message: "No rows found in " +
               (sourceName || "the file") + "." };
    }
    var delim = pickDelimiter(lines[0]);
    var cells = lines.map(function (l) { return splitLine(l, delim); });
    var headerRow = cells[0].some(function (c) { return c !== "" && !isFinite(Number(c)); });
    var headers = headerRow ? cells[0].map(function (c, i) {
      return c.trim() || "column " + (i + 1); }) : null;
    var start = headerRow ? 1 : 0;
    if (!headers) {
      headers = cells[0].map(function (_, i) { return "column " + (i + 1); });
    }

    var rows = [], badRows = [];
    for (var i = start; i < cells.length; i++) {
      var nums = cells[i].map(function (c) {
        var t = c.trim();
        if (t === "" || /^(na|nan|null|-|inf|-inf|\+inf)$/i.test(t)) return NaN;
        var v = Number(t);
        return isFinite(v) ? v : NaN;
      });
      if (nums.every(function (v) { return !isFinite(v); })) continue;
      if (nums.some(function (v) { return !isFinite(v); })) {
        badRows.push({ line: i + 1, text: lines[i].slice(0, 80) });
        continue;
      }
      rows.push(nums);
    }
    if (!rows.length) {
      return { ok: false, reason: "no-data",
               message: "No fully numeric rows found in " + (sourceName || "the file") + "." };
    }
    return { ok: true,
             meta: { title: "", subtitle: "", xaxis: headers[0] || "x", yaxis: "",
                     legends: headers.slice(1).reduce(function (o, h, i) {
                       o[i] = h; return o; }, {}), type: "xy" },
             comments: [], blocks: [rows], badRows: badRows,
             headers: headers, delimiter: delim, source: sourceName || "pasted data" };
  }

  function pickDelimiter(line) {
    var counts = { "\t": 0, ",": 0, ";": 0 };
    for (var i = 0; i < line.length; i++) if (counts[line.charAt(i)] !== undefined) counts[line.charAt(i)]++;
    if (counts["\t"] >= counts[","] && counts["\t"] >= counts[";"] && counts["\t"] > 0) return "\t";
    if (counts[","] >= counts[";"] && counts[","] > 0) return ",";
    if (counts[";"] > 0) return ";";
    return /\s{1,}/.test(line) ? " " : ",";
  }
  function splitLine(line, delim) {
    if (delim === " ") return line.trim().split(/\s+/);
    var out = [], cur = "", q = false;
    for (var i = 0; i < line.length; i++) {
      var ch = line.charAt(i);
      if (q) {
        if (ch === '"') { if (line.charAt(i + 1) === '"') { cur += '"'; i++; } else q = false; }
        else cur += ch;
      } else if (ch === '"') q = true;
      else if (ch === delim) { out.push(cur); cur = ""; }
      else cur += ch;
    }
    out.push(cur);
    return out;
  }

  /* Decide which parser a pasted blob needs. */
  function parseAny(text, sourceName) {
    var head = String(text || "").split(/\r?\n/).slice(0, 40).join("\n");
    var looksXvg = /^\s*[@#]/m.test(head) || /\.xvg$/i.test(sourceName || "");
    return looksXvg ? parseXvg(text, sourceName) : parseTable(text, sourceName);
  }

  /* ------------------------------------------------------------ series */

  /* One parsed file becomes one series per y column per dataset block, so
     a four-column XVG gives three series and none is thrown away. */
  function toSeries(parsed, options) {
    var opts = options || {};
    var out = [];
    parsed.blocks.forEach(function (rows, bi) {
      var ncol = rows[0].length;
      if (ncol < 2) {
        /* a single column is an implicit index series: x is the row number,
           which is stated rather than assumed silently */
        out.push(makeSeries(
          rows.map(function (r, i) { return i + 1; }),
          rows.map(function (r) { return r[0]; }),
          { name: labelFor(parsed, 0, bi, opts.name), block: bi, column: 1,
            implicitX: true, source: parsed.source }));
        return;
      }
      for (var c = 1; c < ncol; c++) {
        out.push(makeSeries(
          rows.map(function (r) { return r[0]; }),
          rows.map(function (r) { return r[c]; }),
          { name: labelFor(parsed, c - 1, bi, opts.name), block: bi, column: c,
            implicitX: false, source: parsed.source }));
      }
    });
    return out;
  }

  function labelFor(parsed, legendIndex, block, base) {
    var legend = parsed.meta.legends[legendIndex];
    var stem = base || parsed.source || "series";
    var parts = [stem];
    if (parsed.blocks.length > 1) parts.push("set " + (block + 1));
    if (legend) parts.push(legend);
    else if (Object.keys(parsed.meta.legends).length || legendIndex > 0)
      parts.push("y" + (legendIndex + 1));
    return parts.join(" \u00b7 ");
  }

  function makeSeries(x, y, info) {
    var n = Math.min(x.length, y.length);
    var xs = x.slice(0, n), ys = y.slice(0, n);
    return {
      name: info.name,
      source: info.source,
      block: info.block,
      column: info.column,
      implicitX: !!info.implicitX,
      x: xs,
      y: ys,
      n: n
    };
  }

  /* --------------------------------------------------------- diagnostics */

  /* Properties of the x axis that change what a plot means, reported
     rather than silently repaired. */
  function inspectX(x) {
    var unsorted = 0, duplicates = 0, minGap = Infinity, maxGap = -Infinity;
    var gaps = [];
    for (var i = 1; i < x.length; i++) {
      var d = x[i] - x[i - 1];
      if (d < 0) unsorted++;
      else if (d === 0) duplicates++;
      else { gaps.push(d); if (d < minGap) minGap = d; if (d > maxGap) maxGap = d; }
    }
    var uniform = null;
    if (gaps.length) {
      /* uniform to within a relative tolerance; floating point output from
         a simulation is never bit-identical spacing */
      uniform = (maxGap - minGap) <= 1e-9 * Math.max(Math.abs(maxGap), Math.abs(minGap), 1e-30)
        || (maxGap - minGap) / (maxGap || 1) < 1e-6;
    }
    return {
      unsorted: unsorted, duplicates: duplicates,
      minGap: gaps.length ? minGap : null,
      maxGap: gaps.length ? maxGap : null,
      uniform: uniform,
      span: x.length ? x[x.length - 1] - x[0] : null
    };
  }

  /* ------------------------------------------------------------- stats */

  function quantile(sorted, q) {
    if (!sorted.length) return null;
    if (sorted.length === 1) return sorted[0];
    var pos = (sorted.length - 1) * q;
    var lo = Math.floor(pos), hi = Math.ceil(pos);
    if (lo === hi) return sorted[lo];
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
  }

  /* Descriptive statistics over the y values in a range. The standard
     deviation is the sample (n-1) one; with n < 2 it is null, not zero,
     because one value has no spread to report. */
  function describe(y) {
    var vals = y.filter(function (v) { return v !== null && isFinite(v); });
    var n = vals.length;
    if (!n) {
      return { n: 0, mean: null, sd: null, variance: null, median: null,
               min: null, max: null, q1: null, q3: null, range: null, sem: null };
    }
    var sum = 0;
    for (var i = 0; i < n; i++) sum += vals[i];
    var mean = sum / n;
    var ss = 0;
    for (var j = 0; j < n; j++) { var d = vals[j] - mean; ss += d * d; }
    var variance = n > 1 ? ss / (n - 1) : null;
    var sorted = vals.slice().sort(function (a, b) { return a - b; });
    return {
      n: n,
      mean: mean,
      sd: variance === null ? null : Math.sqrt(variance),
      variance: variance,
      median: quantile(sorted, 0.5),
      q1: quantile(sorted, 0.25),
      q3: quantile(sorted, 0.75),
      min: sorted[0],
      max: sorted[n - 1],
      range: sorted[n - 1] - sorted[0],
      /* deliberately null: see the header. A standard error over correlated
         frames would be a number with no defensible meaning. */
      sem: null,
      semWithheld: "frames of a trajectory are correlated; a standard error " +
        "needs block averaging or an autocorrelation time"
    };
  }

  /* Restrict a series to an x range. Endpoints are inclusive and no point
     is created: if the range falls between samples the nearest enclosed
     samples are used, and nothing is interpolated. */
  function slice(series, from, to) {
    var lo = (from === null || from === undefined) ? -Infinity : from;
    var hi = (to === null || to === undefined) ? Infinity : to;
    var x = [], y = [];
    for (var i = 0; i < series.n; i++) {
      if (series.x[i] >= lo && series.x[i] <= hi) { x.push(series.x[i]); y.push(series.y[i]); }
    }
    return { x: x, y: y, n: x.length, from: lo, to: hi };
  }

  /* A centred rolling mean, returned ALONGSIDE the raw series and never in
     place of it. Edge windows are shorter and report how many points they
     averaged, so a smoothed endpoint is not mistaken for a full window. */
  function rolling(y, size) {
    var w = Math.max(1, Math.floor(size || 1));
    if (w <= 1) return y.map(function (v) { return { value: v, count: 1 }; });
    var half = Math.floor(w / 2);
    var out = [];
    for (var i = 0; i < y.length; i++) {
      var sum = 0, c = 0;
      for (var j = i - half; j <= i + half; j++) {
        if (j < 0 || j >= y.length) continue;
        if (!isFinite(y[j])) continue;
        sum += y[j]; c++;
      }
      out.push({ value: c ? sum / c : null, count: c });
    }
    return out;
  }

  function histogram(y, bins) {
    var vals = y.filter(function (v) { return isFinite(v); });
    if (!vals.length) return { bins: [], min: null, max: null, width: null, total: 0 };
    var k = Math.max(1, Math.floor(bins || 30));
    var min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
    if (min === max) {
      return { bins: [{ from: min, to: max, count: vals.length, centre: min }],
               min: min, max: max, width: 0, total: vals.length, degenerate: true };
    }
    var width = (max - min) / k;
    var counts = new Array(k).fill(0);
    vals.forEach(function (v) {
      var idx = Math.floor((v - min) / width);
      if (idx >= k) idx = k - 1;          // the maximum lands in the last bin
      if (idx < 0) idx = 0;
      counts[idx]++;
    });
    return {
      bins: counts.map(function (c, i) {
        return { from: min + i * width, to: min + (i + 1) * width,
                 centre: min + (i + 0.5) * width, count: c }; }),
      min: min, max: max, width: width, total: vals.length
    };
  }

  /* --------------------------------------------------------- replicas */

  /* Across-replica statistics from the replica MEANS. n is the number of
     replicas, never the number of frames. With one replica there is no
     across-replica spread, and null is reported rather than zero. */
  function replicaSummary(groups) {
    var names = Object.keys(groups);
    var out = [];
    names.forEach(function (label) {
      var members = groups[label];
      var means = members.map(function (m) { return m.mean; })
        .filter(function (v) { return v !== null && isFinite(v); });
      var s = describe(means);
      out.push({
        group: label,
        replicas: members.length,
        usableReplicas: means.length,
        frames: members.reduce(function (t, m) { return t + m.n; }, 0),
        meanOfReplicaMeans: s.mean,
        sdAcrossReplicas: means.length > 1 ? s.sd : null,
        semAcrossReplicas: means.length > 1 ? s.sd / Math.sqrt(means.length) : null,
        minReplicaMean: s.min,
        maxReplicaMean: s.max,
        members: members.map(function (m) {
          return { name: m.name, n: m.n, mean: m.mean, sd: m.sd }; })
      });
    });
    return out;
  }

  /* ------------------------------------------------------ downsampling */

  /* For DRAWING ONLY. Every statistic in this file is computed on the full
     series; this exists so a 500,000-point trace does not have to become
     500,000 SVG coordinates. Largest-triangle-three-buckets keeps the
     visual extremes that a naive stride would drop. */
  function downsample(x, y, threshold) {
    var n = x.length;
    var target = Math.max(3, Math.floor(threshold || RENDER_POINTS));
    if (n <= target) {
      return { x: x, y: y, n: n, downsampled: false, from: n, to: n };
    }
    var bucket = (n - 2) / (target - 2);
    var outX = [x[0]], outY = [y[0]];
    var a = 0;
    for (var i = 0; i < target - 2; i++) {
      var rangeStart = Math.floor((i + 1) * bucket) + 1;
      var rangeEnd = Math.min(Math.floor((i + 2) * bucket) + 1, n);
      var avgX = 0, avgY = 0, count = 0;
      for (var j = rangeStart; j < rangeEnd; j++) { avgX += x[j]; avgY += y[j]; count++; }
      if (count) { avgX /= count; avgY /= count; }
      var start = Math.floor(i * bucket) + 1;
      var end = Math.floor((i + 1) * bucket) + 1;
      var best = -1, bestIdx = start;
      for (var k = start; k < Math.min(end, n); k++) {
        var area = Math.abs((x[a] - avgX) * (y[k] - y[a]) - (x[a] - x[k]) * (avgY - y[a]));
        if (area > best) { best = area; bestIdx = k; }
      }
      outX.push(x[bestIdx]); outY.push(y[bestIdx]);
      a = bestIdx;
    }
    outX.push(x[n - 1]); outY.push(y[n - 1]);
    return { x: outX, y: outY, n: outX.length, downsampled: true, from: n, to: outX.length };
  }

  /* ----------------------------------------------- residue index sets */

  /* For RMSF-style profiles, whether two curves are on the same x grid.
     Overlaying profiles on different residue sets lines up residue 40 of
     one protein with residue 40 of another, which may be a different
     residue entirely. */
  function compareIndexSets(seriesList) {
    if (seriesList.length < 2) return { comparable: true, reason: "single series" };
    var first = seriesList[0].x;
    var mismatched = [];
    seriesList.slice(1).forEach(function (s) {
      if (s.x.length !== first.length) {
        mismatched.push({ name: s.name, reason: "length",
                          detail: s.x.length + " points against " + first.length });
        return;
      }
      for (var i = 0; i < first.length; i++) {
        if (Math.abs(s.x[i] - first[i]) > 1e-9) {
          mismatched.push({ name: s.name, reason: "values",
                            detail: "first difference at index " + (i + 1) +
                              ": " + s.x[i] + " against " + first[i] });
          return;
        }
      }
    });
    return { comparable: !mismatched.length, mismatched: mismatched };
  }

  return {
    MAX_POINTS: MAX_POINTS,
    RENDER_POINTS: RENDER_POINTS,
    UNITS: UNITS,
    convert: convert,
    unitLabel: unitLabel,
    parseXvg: parseXvg,
    parseTable: parseTable,
    parseAny: parseAny,
    guessDimension: guessDimension,
    toSeries: toSeries,
    inspectX: inspectX,
    describe: describe,
    quantile: quantile,
    slice: slice,
    rolling: rolling,
    histogram: histogram,
    replicaSummary: replicaSummary,
    downsample: downsample,
    compareIndexSets: compareIndexSets
  };
});
