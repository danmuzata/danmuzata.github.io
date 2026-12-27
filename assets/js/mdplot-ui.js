/* ==========================================================================
   MDPlot — page wiring
   Renders what xvg-core.js computes. No science lives here.
   ========================================================================== */

(function () {
  "use strict";

  var X = window.XvgTools;
  if (!X) return;

  var VERSION = "1.0.0";
  var $ = function (id) { return document.getElementById(id); };
  var messages = $("mdMessages"), results = $("mdResults");

  var state = {
    loaded: [],       // one entry per pasted or dropped file
    series: [],       // flattened, with user labels and replica groups
    cfg: null
  };

  /* A short synthetic RMSD-style XVG, written the way GROMACS writes them,
     including a legend, a comment, and a second dataset block. */
  var EXAMPLE_XVG = [
    "# This file was created by a synthetic generator for the MDPlot example",
    "# It is not simulation output and describes no real system",
    '@    title "RMSD of backbone"',
    '@    xaxis  label "Time (ps)"',
    '@    yaxis  label "RMSD (nm)"',
    "@TYPE xy",
    '@ s0 legend "wild type"'
  ].join("\n") + "\n" + (function () {
    var out = [], v = 0.12;
    for (var t = 0; t <= 2000; t += 20) {
      v += (0.26 - v) * 0.04 + (Math.sin(t * 0.31) + Math.sin(t * 0.07)) * 0.004;
      out.push("  " + t.toFixed(4) + "   " + v.toFixed(5));
    }
    return out.join("\n");
  })();

  var EXAMPLE_CSV = (function () {
    var out = ["residue,wild_type,mutant"];
    for (var r = 1; r <= 120; r++) {
      var loop = (r > 48 && r < 62) ? 0.16 : 0;
      var term = (r < 5 || r > 115) ? 0.2 : 0;
      out.push(r + "," + (0.08 + loop + term + Math.abs(Math.sin(r * 0.7)) * 0.02).toFixed(4) +
        "," + (0.08 + loop * 1.8 + term + Math.abs(Math.cos(r * 0.6)) * 0.02).toFixed(4));
    }
    return out.join("\n");
  })();

  var PALETTE = ["#026fc2", "#d1495b", "#2e7d32", "#b58900", "#6a4c93", "#0f8b8d",
                 "#c75000", "#4a5568"];

  /* ---------------------------------------------------------- utilities */

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function num(v, dp) {
    if (v === null || v === undefined || !isFinite(v)) return "\u2014";
    var d = dp === undefined ? 4 : dp;
    var a = Math.abs(v);
    if (a !== 0 && (a < 1e-4 || a >= 1e6)) return Number(v).toExponential(3);
    return Number(v).toFixed(d);
  }
  function int(v) {
    if (v === null || v === undefined || !isFinite(v)) return "\u2014";
    return Math.round(v).toLocaleString("en-US");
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

  /* ------------------------------------------------------------- config */

  function readConfig() {
    function f(id, dflt) {
      var v = parseFloat($(id).value);
      return isFinite(v) ? v : dflt;
    }
    return {
      xDim: $("mdXDim").value,
      xFrom: $("mdXFrom").value.trim() === "" ? null : f("mdXFrom", null),
      xTo: $("mdXTo").value.trim() === "" ? null : f("mdXTo", null),
      yDim: $("mdYDim").value,
      xUnit: $("mdXUnit").value,
      yUnit: $("mdYUnit").value,
      rangeFrom: $("mdFrom").value.trim() === "" ? null : f("mdFrom", null),
      rangeTo: $("mdTo").value.trim() === "" ? null : f("mdTo", null),
      rolling: Math.max(1, Math.round(f("mdRolling", 1))),
      bins: Math.max(2, Math.round(f("mdBins", 30))),
      layout: $("mdLayout").value,
      showRaw: $("mdShowRaw").checked
    };
  }

  function refreshUnitMenus() {
    fill($("mdXUnit"), $("mdXDim").value);
    fill($("mdYUnit"), $("mdYDim").value);
    function fill(sel, dim) {
      var keys = Object.keys(X.UNITS[dim] || { none: 1 });
      var prev = sel.value;
      sel.innerHTML = keys.map(function (k) {
        return '<option value="' + esc(k) + '">' +
          esc(X.unitLabel(dim, k) || "none") + "</option>"; }).join("");
      if (keys.indexOf(prev) !== -1) sel.value = prev;
    }
  }

  /* --------------------------------------------------------- loading */

  function loadText(text, name) {
    var parsed = X.parseAny(text, name);
    if (!parsed.ok) return { ok: false, message: parsed.message, name: name };
    var series = X.toSeries(parsed, { name: name });
    return { ok: true, name: name, parsed: parsed, series: series };
  }

  function rebuildSeriesList() {
    state.series = [];
    state.loaded.forEach(function (f, fi) {
      if (!f.ok) return;
      f.series.forEach(function (s, si) {
        state.series.push({
          key: fi + ":" + si,
          label: s.name,
          group: f.group || "",
          visible: true,
          data: s
        });
      });
    });
  }

  /* ---------------------------------------------------------- plotting */

  function niceTicks(lo, hi, count) {
    if (!isFinite(lo) || !isFinite(hi)) return [];
    if (lo === hi) return [lo];
    var span = hi - lo;
    var raw = span / Math.max(1, count);
    var mag = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10));
    var norm = raw / mag;
    var step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * mag;
    var out = [];
    for (var v = Math.ceil(lo / step) * step; v <= hi + step * 1e-9; v += step) {
      out.push(Math.abs(v) < step * 1e-9 ? 0 : v);
    }
    return out;
  }

  function fmtTick(v, span) {
    var a = Math.abs(v);
    if (a !== 0 && (a < 1e-3 || a >= 1e5)) return Number(v).toExponential(1);
    var dp = span >= 100 ? 0 : span >= 10 ? 1 : span >= 1 ? 2 : 3;
    return Number(v).toFixed(dp);
  }

  /* One SVG. It is written as markup rather than drawn to a canvas so the
     exported file is a real vector figure with selectable text, which is
     what a manuscript needs. */
  function plot(curves, cfg, opts) {
    var o = opts || {};
    var W = o.width || 880, H = o.height || 380;
    var ml = 76, mr = 18, mt = o.title ? 34 : 14, mb = 54;
    var pw = W - ml - mr, ph = H - mt - mb;

    var xs = [], ys = [];
    curves.forEach(function (c) {
      for (var i = 0; i < c.x.length; i++) {
        if (isFinite(c.x[i])) xs.push(c.x[i]);
        if (isFinite(c.y[i])) ys.push(c.y[i]);
      }
    });
    if (!xs.length) return '<p class="dna-empty">Nothing to plot in this range.</p>';

    var x0 = cfg.xFrom !== null ? cfg.xFrom : Math.min.apply(null, xs);
    var x1 = cfg.xTo !== null ? cfg.xTo : Math.max.apply(null, xs);
    var y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    if (x0 === x1) { x0 -= 0.5; x1 += 0.5; }
    if (y0 === y1) { y0 -= 0.5; y1 += 0.5; }
    else { var padY = (y1 - y0) * 0.06; y0 -= padY; y1 += padY; }

    var sx = function (v) { return ml + (v - x0) / (x1 - x0) * pw; };
    var sy = function (v) { return mt + ph - (v - y0) / (y1 - y0) * ph; };

    var xticks = niceTicks(x0, x1, 7), yticks = niceTicks(y0, y1, 6);
    var g = "";

    yticks.forEach(function (t) {
      var y = sy(t);
      g += '<line x1="' + ml + '" y1="' + y.toFixed(1) + '" x2="' + (ml + pw) +
        '" y2="' + y.toFixed(1) + '" stroke="currentColor" stroke-opacity="0.1"/>' +
        '<text x="' + (ml - 8) + '" y="' + (y + 4).toFixed(1) +
        '" text-anchor="end" font-size="12" fill="currentColor" fill-opacity="0.75">' +
        esc(fmtTick(t, y1 - y0)) + "</text>";
    });
    xticks.forEach(function (t) {
      var x = sx(t);
      g += '<line x1="' + x.toFixed(1) + '" y1="' + mt + '" x2="' + x.toFixed(1) +
        '" y2="' + (mt + ph) + '" stroke="currentColor" stroke-opacity="0.07"/>' +
        '<text x="' + x.toFixed(1) + '" y="' + (mt + ph + 20) +
        '" text-anchor="middle" font-size="12" fill="currentColor" fill-opacity="0.75">' +
        esc(fmtTick(t, x1 - x0)) + "</text>";
    });

    g += '<rect x="' + ml + '" y="' + mt + '" width="' + pw + '" height="' + ph +
      '" fill="none" stroke="currentColor" stroke-opacity="0.3"/>';

    curves.forEach(function (c, i) {
      var colour = c.colour || PALETTE[i % PALETTE.length];
      var pts = [];
      for (var k = 0; k < c.x.length; k++) {
        if (!isFinite(c.x[k]) || !isFinite(c.y[k])) continue;
        pts.push(sx(c.x[k]).toFixed(2) + "," + sy(c.y[k]).toFixed(2));
      }
      if (!pts.length) return;
      g += '<polyline points="' + pts.join(" ") + '" fill="none" stroke="' + colour +
        '" stroke-width="' + (c.width || 1.4) + '" stroke-opacity="' +
        (c.opacity === undefined ? 1 : c.opacity) +
        '" stroke-linejoin="round" stroke-linecap="round"' +
        (c.dash ? ' stroke-dasharray="' + c.dash + '"' : "") + "/>";
    });

    // axis titles
    g += '<text x="' + (ml + pw / 2) + '" y="' + (H - 12) +
      '" text-anchor="middle" font-size="13" fill="currentColor">' + esc(o.xLabel || "") + "</text>";
    g += '<text transform="translate(16 ' + (mt + ph / 2) + ') rotate(-90)" ' +
      'text-anchor="middle" font-size="13" fill="currentColor">' + esc(o.yLabel || "") + "</text>";
    if (o.title) {
      g += '<text x="' + ml + '" y="20" font-size="14" font-weight="600" ' +
        'fill="currentColor">' + esc(o.title) + "</text>";
    }

    // legend
    if (o.legend !== false && curves.length) {
      var lx = ml + 10, ly = mt + 14;
      curves.forEach(function (c, i) {
        if (c.legend === false) return;
        var colour = c.colour || PALETTE[i % PALETTE.length];
        g += '<line x1="' + lx + '" y1="' + ly + '" x2="' + (lx + 20) + '" y2="' + ly +
          '" stroke="' + colour + '" stroke-width="2.4"' +
          (c.dash ? ' stroke-dasharray="' + c.dash + '"' : "") + "/>" +
          '<text x="' + (lx + 26) + '" y="' + (ly + 4) + '" font-size="12" ' +
          'fill="currentColor">' + esc(c.label) + "</text>";
        ly += 17;
      });
    }

    return '<svg class="md-svg" viewBox="0 0 ' + W + " " + H + '" ' +
      'xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' +
      esc((o.title || "plot") + ": " + curves.length + " series") + '">' + g + "</svg>";
  }

  /* ---------------------------------------------------------- prepare */

  /* Convert, restrict and describe every visible series. The order matters:
     units are applied first so every later number is in the units shown,
     and the analysis range is applied to the converted values. */
  function prepare(cfg) {
    var out = [];
    state.series.forEach(function (s) {
      if (!s.visible) return;
      var d = s.data;
      var fromU = d.sourceXUnit || cfg.xUnit, toU = cfg.xUnit;
      var x = d.x, y = d.y;
      if (cfg.xDim !== "none" && d.xUnitSource && d.xUnitSource !== cfg.xUnit) {
        x = x.map(function (v) { return X.convert(v, cfg.xDim, d.xUnitSource, cfg.xUnit); });
      }
      if (cfg.yDim !== "none" && d.yUnitSource && d.yUnitSource !== cfg.yUnit) {
        y = y.map(function (v) { return X.convert(v, cfg.yDim, d.yUnitSource, cfg.yUnit); });
      }
      var full = { x: x, y: y, n: x.length };
      var sel = X.slice({ x: x, y: y, n: x.length }, cfg.rangeFrom, cfg.rangeTo);
      out.push({
        key: s.key, label: s.label, group: s.group,
        full: full,
        selected: sel,
        /* statistics always come from the full-resolution selection, never
           from anything that was thinned for drawing */
        stats: X.describe(sel.y),
        fullStats: X.describe(y),
        diag: X.inspectX(x),
        source: d.source,
        implicitX: d.implicitX
      });
    });
    return out;
  }

  /* ----------------------------------------------------------- render */

  function render(prepared, cfg) {
    var html = "";
    var xLabel = axisLabel($("mdXLabel").value, cfg.xDim, cfg.xUnit);
    var yLabel = axisLabel($("mdYLabel").value, cfg.yDim, cfg.yUnit);
    var title = $("mdTitle").value.trim();

    var totalPoints = prepared.reduce(function (t, p) { return t + p.full.n; }, 0);
    var selPoints = prepared.reduce(function (t, p) { return t + p.selected.n; }, 0);

    html += '<div class="card"><div class="dna-stage-head">' +
      '<span class="dna-stage-step">\u25a6</span><h2>Figure</h2>' +
      '<span class="dna-stage-sub">' + prepared.length + " series \u00b7 " +
      int(selPoints) + " of " + int(totalPoints) + " points in range</span></div>";

    // build the curves, downsampling for drawing only
    var anyDown = false, downFrom = 0, downTo = 0;
    var curves = [];
    prepared.forEach(function (p, i) {
      var d = X.downsample(p.selected.x, p.selected.y, X.RENDER_POINTS);
      if (d.downsampled) { anyDown = true; downFrom += d.from; downTo += d.to; }
      if (cfg.rolling > 1) {
        if (cfg.showRaw) {
          curves.push({ x: d.x, y: d.y, label: p.label + " (raw)",
                        colour: PALETTE[i % PALETTE.length], opacity: 0.28, width: 1 });
        }
        var roll = X.rolling(p.selected.y, cfg.rolling).map(function (r) { return r.value; });
        var rd = X.downsample(p.selected.x, roll, X.RENDER_POINTS);
        curves.push({ x: rd.x, y: rd.y, label: p.label + " (rolling " + cfg.rolling + ")",
                      colour: PALETTE[i % PALETTE.length], width: 1.8 });
      } else {
        curves.push({ x: d.x, y: d.y, label: p.label,
                      colour: PALETTE[i % PALETTE.length], width: 1.4 });
      }
    });

    if (cfg.layout === "overlay") {
      html += '<div class="md-figure" id="mdFigure">' +
        plot(curves, cfg, { xLabel: xLabel, yLabel: yLabel, title: title }) + "</div>";
    } else {
      html += '<div class="md-multiples" id="mdFigure">' +
        prepared.map(function (p, i) {
          var d = X.downsample(p.selected.x, p.selected.y, X.RENDER_POINTS);
          return plot([{ x: d.x, y: d.y, label: p.label, colour: PALETTE[i % PALETTE.length] }],
            cfg, { xLabel: xLabel, yLabel: yLabel, title: p.label,
                   width: 440, height: 240, legend: false });
        }).join("") + "</div>";
    }

    if (anyDown) {
      html += notice("", "The figure draws " + int(downTo) + " of " + int(downFrom) +
        " points. <b>Only the drawing is thinned</b> \u2014 every statistic below, and " +
        "every exported value, comes from the full-resolution series.");
    }
    if (cfg.rolling > 1) {
      html += notice("", "A centred rolling mean over " + cfg.rolling + " points is drawn " +
        (cfg.showRaw ? "over the raw trace, which is kept beneath it. " : "in place of the raw trace. ") +
        "Statistics and exports always use the raw values.");
    }
    html += "</div>";

    /* ---- statistics ---- */
    html += '<div class="card"><div class="dna-stage-head">' +
      '<span class="dna-stage-step">\u03c3</span><h2>Statistics</h2>' +
      '<span class="dna-stage-sub">' +
      (cfg.rangeFrom !== null || cfg.rangeTo !== null
        ? "range " + (cfg.rangeFrom === null ? "start" : num(cfg.rangeFrom, 3)) + " to " +
          (cfg.rangeTo === null ? "end" : num(cfg.rangeTo, 3)) + " " + X.unitLabel(cfg.xDim, cfg.xUnit)
        : "whole series") + "</span></div>" +
      '<div class="dna-table-wrap"><table class="dna-table"><thead><tr>' +
      "<th>Series</th><th>Group</th><th>n</th><th>Mean</th><th>SD</th><th>Median</th>" +
      "<th>Min</th><th>Max</th></tr></thead><tbody>" +
      prepared.map(function (p) {
        var s = p.stats;
        return "<tr><td>" + esc(p.label) + "</td><td>" +
          (p.group ? esc(p.group) : '<span class="dna-faint">\u2014</span>') + "</td><td>" +
          int(s.n) + "</td><td>" + num(s.mean) + "</td><td>" +
          (s.sd === null ? '<span class="md-na" title="n &lt; 2">n/a</span>' : num(s.sd)) +
          "</td><td>" + num(s.median) + "</td><td>" + num(s.min) + "</td><td>" +
          num(s.max) + "</td></tr>";
      }).join("") + "</tbody></table></div>" +
      notice("warn", "<b>SD is the sample standard deviation of the values shown</b>, not a " +
        "standard error of the mean. Successive frames of a trajectory are strongly " +
        "correlated, so dividing by &radic;n with n = frames would understate the " +
        "uncertainty by a large and unknown factor. A defensible error bar needs block " +
        "averaging or an autocorrelation time, neither of which this page computes. No " +
        "standard error is reported for a single series for that reason.");
    html += "</div>";

    /* ---- replicas ---- */
    var groups = {};
    prepared.forEach(function (p) {
      if (!p.group) return;
      (groups[p.group] = groups[p.group] || []).push({
        name: p.label, n: p.stats.n, mean: p.stats.mean, sd: p.stats.sd });
    });
    if (Object.keys(groups).length) {
      var summary = X.replicaSummary(groups);
      html += '<div class="card"><div class="dna-stage-head">' +
        '<span class="dna-stage-step">R</span><h2>Across replicas</h2></div>' +
        '<div class="dna-table-wrap"><table class="dna-table"><thead><tr>' +
        "<th>Group</th><th>Replicas</th><th>Frames</th><th>Mean of replica means</th>" +
        "<th>SD across replicas</th><th>SEM across replicas</th><th>Range of means</th>" +
        "</tr></thead><tbody>" +
        summary.map(function (r) {
          return "<tr><td>" + esc(r.group) + "</td><td>" + int(r.replicas) + "</td><td>" +
            int(r.frames) + "</td><td>" + num(r.meanOfReplicaMeans) + "</td><td>" +
            (r.sdAcrossReplicas === null
              ? '<span class="md-na" title="needs at least two replicas">n/a</span>'
              : num(r.sdAcrossReplicas)) + "</td><td>" +
            (r.semAcrossReplicas === null
              ? '<span class="md-na" title="needs at least two replicas">n/a</span>'
              : num(r.semAcrossReplicas)) + "</td><td>" +
            (r.usableReplicas > 1 ? num(r.minReplicaMean) + " to " + num(r.maxReplicaMean)
              : "\u2014") + "</td></tr>";
        }).join("") + "</tbody></table></div>" +
        notice("", "These figures are computed from the <b>replica means</b>, so n is the " +
          "number of replicas, not the number of frames. The SEM here is therefore an " +
          "honest one: it treats independent runs as the independent units they are. " +
          "Two or three replicas give a very uncertain SD, and it is reported because you " +
          "asked for it, not because three is enough.") +
        "</div>";
    }

    /* ---- distribution ---- */
    html += '<div class="card"><div class="dna-stage-head">' +
      '<span class="dna-stage-step">\u2583</span><h2>Distribution in range</h2>' +
      '<span class="dna-stage-sub">' + cfg.bins + " bins</span></div>" +
      prepared.map(function (p, i) {
        var h = X.histogram(p.selected.y, cfg.bins);
        if (!h.bins.length) return "";
        var maxC = Math.max.apply(null, h.bins.map(function (b) { return b.count; }));
        return '<div class="md-hist"><div class="md-hist-head">' + esc(p.label) +
          '<span class="md-hist-note">mean ' + num(p.stats.mean, 3) + " \u00b7 SD " +
          (p.stats.sd === null ? "n/a" : num(p.stats.sd, 3)) + " \u00b7 n " + int(p.stats.n) +
          "</span></div>" +
          '<div class="md-hist-bars">' + h.bins.map(function (b) {
            return '<span class="md-hist-bar" style="height:' +
              (maxC ? (b.count / maxC * 100).toFixed(1) : 0) + '%;background:' +
              PALETTE[i % PALETTE.length] + '" title="' +
              esc(num(b.from, 3) + " to " + num(b.to, 3) + ": " + b.count) + '"></span>';
          }).join("") + "</div>" +
          '<div class="md-hist-axis"><span>' + num(h.min, 3) + "</span><span>" +
          num(h.max, 3) + "</span></div></div>";
      }).join("") + "</div>";

    /* ---- diagnostics ---- */
    var diagRows = prepared.filter(function (p) {
      return p.diag.unsorted || p.diag.duplicates || p.diag.uniform === false || p.implicitX;
    });
    if (diagRows.length) {
      html += '<div class="card"><div class="dna-panel-head"><h3>Sampling notes</h3></div>' +
        '<p class="dna-hint">Reported, not repaired. Nothing here is sorted, de-duplicated or ' +
        "interpolated on your behalf, because each of those changes what the data says.</p>" +
        '<div class="dna-table-wrap"><table class="dna-table"><thead><tr><th>Series</th>' +
        "<th>Issue</th><th>Detail</th></tr></thead><tbody>" +
        diagRows.map(function (p) {
          var items = [];
          if (p.implicitX) items.push(["single column", "x is the row number, 1 upwards"]);
          if (p.diag.unsorted) items.push(["x not increasing",
            p.diag.unsorted + " step" + (p.diag.unsorted === 1 ? "" : "s") + " go backwards"]);
          if (p.diag.duplicates) items.push(["duplicate x",
            p.diag.duplicates + " repeated value" + (p.diag.duplicates === 1 ? "" : "s")]);
          if (p.diag.uniform === false) items.push(["uneven sampling",
            "spacing from " + num(p.diag.minGap, 4) + " to " + num(p.diag.maxGap, 4)]);
          return items.map(function (it) {
            return "<tr><td>" + esc(p.label) + "</td><td>" + esc(it[0]) + "</td><td>" +
              esc(it[1]) + "</td></tr>"; }).join("");
        }).join("") + "</tbody></table></div></div>";
    }

    /* ---- index set comparison, for residue profiles ---- */
    if (prepared.length > 1) {
      var cmp = X.compareIndexSets(prepared.map(function (p) {
        return { name: p.label, x: p.full.x }; }));
      if (!cmp.comparable) {
        html += '<div class="card">' + notice("warn",
          "These series are <b>not on the same x grid</b>. " +
          cmp.mismatched.map(function (m) {
            return esc(m.name) + " (" + esc(m.detail) + ")"; }).join("; ") +
          ". For a residue profile such as RMSF that matters: overlaying curves with " +
          "different residue index sets lines up position 40 of one with position 40 of " +
          "another, which need not be the same residue. For a time series it may be " +
          "harmless. Only you can tell which this is.") + "</div>";
      }
    }

    /* ---- exports ---- */
    html += '<div class="card"><div class="dna-panel-head"><h3>Take it with you</h3></div>' +
      '<div class="dna-controls">' +
      '<button type="button" class="dna-btn dna-btn--ghost" id="mdDlData">Plot data (.csv)</button>' +
      '<button type="button" class="dna-btn dna-btn--ghost" id="mdDlSummary">Summary (.csv)</button>' +
      '<button type="button" class="dna-btn dna-btn--ghost" id="mdDlSvg">Figure (.svg)</button>' +
      '<button type="button" class="dna-btn dna-btn--ghost" id="mdDlPng">Figure (.png)</button>' +
      '<button type="button" class="dna-btn dna-btn--ghost" id="mdDlJson">Results (.json)</button>' +
      "</div>" +
      '<p class="dna-hint">The data export is <b>full resolution</b>: it carries every point ' +
      "in the selected range, not the thinned set that was drawn. The SVG is a real vector " +
      "figure with live text, so it can be edited and will not pixelate in a manuscript. " +
      "Every file records the units, the analysis range and the rolling window.</p></div>";

    return html;
  }

  function axisLabel(custom, dim, unit) {
    if (custom && custom.trim()) return custom.trim();
    var u = X.unitLabel(dim, unit);
    var base = dim === "none" ? "" : dim.charAt(0).toUpperCase() + dim.slice(1);
    return u ? (base ? base + " (" + u + ")" : u) : base;
  }

  /* ------------------------------------------------------------ export */

  function dataCsv() {
    var p = state.prepared, cfg = state.cfg;
    var rows = headerRows(["# note", "full resolution: every point in the selected range"]);
    rows.push(["series", "group", "x", "y"]);
    p.forEach(function (s) {
      for (var i = 0; i < s.selected.n; i++) {
        rows.push([s.label, s.group, s.selected.x[i], s.selected.y[i]]);
      }
    });
    return rows.map(function (r) { return r.map(csvCell).join(","); }).join("\r\n") + "\r\n";
  }

  function summaryCsv() {
    var p = state.prepared;
    var rows = headerRows([
      ["# note", "sd is the sample standard deviation of the values, not a standard error"],
      ["# note", "no sem is given per series: trajectory frames are correlated"]]);
    rows.push(["series", "group", "n", "mean", "sd", "median", "q1", "q3", "min", "max",
               "range"]);
    p.forEach(function (s) {
      var t = s.stats;
      rows.push([s.label, s.group, t.n, t.mean, t.sd, t.median, t.q1, t.q3, t.min, t.max,
                 t.range]);
    });
    var groups = {};
    p.forEach(function (s) {
      if (!s.group) return;
      (groups[s.group] = groups[s.group] || []).push({
        name: s.label, n: s.stats.n, mean: s.stats.mean, sd: s.stats.sd });
    });
    if (Object.keys(groups).length) {
      rows.push([]);
      rows.push(["# across replicas: n is the number of replicas, not frames"]);
      rows.push(["group", "replicas", "frames", "mean_of_replica_means",
                 "sd_across_replicas", "sem_across_replicas"]);
      X.replicaSummary(groups).forEach(function (r) {
        rows.push([r.group, r.replicas, r.frames, r.meanOfReplicaMeans,
                   r.sdAcrossReplicas, r.semAcrossReplicas]);
      });
    }
    return rows.map(function (r) { return r.map(csvCell).join(","); }).join("\r\n") + "\r\n";
  }

  function headerRows(extra) {
    var cfg = state.cfg;
    var base = [["# mdplot", VERSION, new Date().toISOString()],
                ["# x_unit", X.unitLabel(cfg.xDim, cfg.xUnit) || "none",
                 "y_unit", X.unitLabel(cfg.yDim, cfg.yUnit) || "none"],
                ["# analysis_range",
                 cfg.rangeFrom === null ? "start" : cfg.rangeFrom,
                 cfg.rangeTo === null ? "end" : cfg.rangeTo],
                ["# rolling_window", cfg.rolling],
                ["# sources"].concat(state.loaded.filter(function (f) { return f.ok; })
                  .map(function (f) { return f.name; }))];
    if (Array.isArray(extra) && extra.length && Array.isArray(extra[0])) {
      return base.concat(extra).concat([[]]);
    }
    return base.concat(extra && extra.length ? [extra] : []).concat([[]]);
  }

  function resultObject() {
    var cfg = state.cfg;
    return {
      tool: "mdplot",
      version: VERSION,
      generated: new Date().toISOString(),
      settings: {
        xDimension: cfg.xDim, xUnit: cfg.xUnit,
        yDimension: cfg.yDim, yUnit: cfg.yUnit,
        analysisRange: { from: cfg.rangeFrom, to: cfg.rangeTo },
        rollingWindow: cfg.rolling,
        histogramBins: cfg.bins,
        layout: cfg.layout
      },
      conventions: {
        standardDeviation: "sample (n-1) standard deviation of the values shown",
        standardError: "withheld per series: trajectory frames are correlated, so a " +
          "standard error needs block averaging or an autocorrelation time",
        replicas: "across-replica figures use the replica means, with n equal to the " +
          "number of replicas, never the number of frames",
        downsampling: "applied to the drawn figure only; all statistics and exports use " +
          "the full-resolution series",
        interpolation: "none: a range restriction selects existing samples and creates no " +
          "points",
        rollingMean: "drawn alongside the raw trace, never substituted for it in the " +
          "statistics or exports"
      },
      provenance: {
        sources: state.loaded.filter(function (f) { return f.ok; }).map(function (f) {
          return { name: f.name, series: f.series.length,
                   title: f.parsed.meta.title, xaxis: f.parsed.meta.xaxis,
                   yaxis: f.parsed.meta.yaxis,
                   droppedRows: f.parsed.badRows.length }; }),
        validation: "descriptive statistics cross-checked against numpy"
      },
      counts: {
        series: state.prepared.length,
        pointsTotal: state.prepared.reduce(function (t, p) { return t + p.full.n; }, 0),
        pointsInRange: state.prepared.reduce(function (t, p) { return t + p.selected.n; }, 0)
      },
      warnings: [],
      errors: [],
      series: state.prepared.map(function (p) {
        return {
          label: p.label, group: p.group || null, source: p.source,
          pointsTotal: p.full.n, pointsInRange: p.selected.n,
          sampling: p.diag,
          statisticsInRange: p.stats,
          statisticsWholeSeries: p.fullStats
        };
      })
    };
  }

  function download(filename, text, mime) {
    var blob = new Blob([text], { type: (mime || "text/plain") + ";charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function figureSvg() {
    var fig = $("mdFigure");
    if (!fig) return null;
    var svgs = fig.querySelectorAll("svg");
    if (!svgs.length) return null;
    if (svgs.length === 1) return decorate(svgs[0].outerHTML);
    /* small multiples: stack them into one document so the export is a
       single figure rather than a folder of files */
    var h = 0, w = 0, parts = [];
    Array.prototype.forEach.call(svgs, function (s) {
      var vb = (s.getAttribute("viewBox") || "0 0 440 240").split(/\s+/).map(Number);
      parts.push('<g transform="translate(0 ' + h + ')">' + s.innerHTML + "</g>");
      h += vb[3]; w = Math.max(w, vb[2]);
    });
    return decorate('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + " " + h +
      '">' + parts.join("") + "</svg>");
  }

  function decorate(markup) {
    var cfg = state.cfg;
    var note = "<!-- MDPlot " + VERSION + " | " + new Date().toISOString() +
      " | x unit " + (X.unitLabel(cfg.xDim, cfg.xUnit) || "none") +
      " | y unit " + (X.unitLabel(cfg.yDim, cfg.yUnit) || "none") +
      " | range " + (cfg.rangeFrom === null ? "start" : cfg.rangeFrom) + " to " +
      (cfg.rangeTo === null ? "end" : cfg.rangeTo) +
      " | rolling " + cfg.rolling +
      " | figure is downsampled for drawing; exported data is full resolution -->";
    var out = markup.replace(/^<svg/, '<svg xmlns="http://www.w3.org/2000/svg"')
      .replace(/ xmlns="http:\/\/www\.w3\.org\/2000\/svg"(.*?)xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, ' xmlns="http://www.w3.org/2000/svg"$1');
    /* currentColor has no meaning outside the page, so it is resolved to
       an explicit ink colour in the exported file */
    out = out.replace(/currentColor/g, "#1a1a1a");
    return '<?xml version="1.0" encoding="UTF-8"?>\n' + note + "\n" + out;
  }

  function wire() {
    var map = {
      mdDlData: function () { download("mdplot-data.csv", dataCsv(), "text/csv"); },
      mdDlSummary: function () { download("mdplot-summary.csv", summaryCsv(), "text/csv"); },
      mdDlJson: function () {
        download("mdplot-results.json", JSON.stringify(resultObject(), null, 2),
          "application/json"); },
      mdDlSvg: function () {
        var svg = figureSvg();
        if (svg) download("mdplot-figure.svg", svg, "image/svg+xml");
      },
      mdDlPng: function () { exportPng(); }
    };
    Object.keys(map).forEach(function (id) {
      var el = $(id);
      if (el) el.addEventListener("click", map[id]);
    });
  }

  function exportPng() {
    var svg = figureSvg();
    if (!svg) return;
    var fig = $("mdFigure").querySelector("svg");
    var vb = (fig.getAttribute("viewBox") || "0 0 880 380").split(/\s+/).map(Number);
    var scale = 3;                                  // ~300 dpi at figure size
    var canvas = document.createElement("canvas");
    canvas.width = Math.round(vb[2] * scale);
    canvas.height = Math.round(vb[3] * scale);
    var ctx = canvas.getContext("2d");
    var img = new Image();
    var blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    img.onload = function () {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob(function (b) {
        if (!b) return;
        var u = URL.createObjectURL(b);
        var a = document.createElement("a");
        a.href = u; a.download = "mdplot-figure.png";
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(u); }, 1000);
      }, "image/png");
    };
    img.onerror = function () { URL.revokeObjectURL(url); };
    img.src = url;
  }

  /* --------------------------------------------------------- the list */

  function renderList() {
    var box = $("mdSeriesList");
    if (!state.series.length) { box.innerHTML = ""; return; }
    box.innerHTML = '<table class="dna-table md-list"><thead><tr><th>Show</th><th>Label</th>' +
      "<th>Replica group</th><th>Points</th><th>Source</th></tr></thead><tbody>" +
      state.series.map(function (s, i) {
        return "<tr><td><input type=\"checkbox\" data-idx=\"" + i + '" class="md-vis"' +
          (s.visible ? " checked" : "") + '></td>' +
          '<td><input type="text" class="md-label" data-idx="' + i + '" value="' +
          esc(s.label) + '"></td>' +
          '<td><input type="text" class="md-group" data-idx="' + i + '" value="' +
          esc(s.group) + '" placeholder="e.g. wild type"></td>' +
          "<td>" + int(s.data.n) + "</td><td>" + esc(s.data.source) + "</td></tr>";
      }).join("") + "</tbody></table>" +
      '<p class="dna-hint">Give two or more series the same <b>replica group</b> to get ' +
      "across-replica statistics computed from the replica means.</p>";

    box.querySelectorAll(".md-vis").forEach(function (el) {
      el.addEventListener("change", function () {
        state.series[Number(el.getAttribute("data-idx"))].visible = el.checked; run(); });
    });
    box.querySelectorAll(".md-label").forEach(function (el) {
      el.addEventListener("change", function () {
        state.series[Number(el.getAttribute("data-idx"))].label = el.value; run(); });
    });
    box.querySelectorAll(".md-group").forEach(function (el) {
      el.addEventListener("change", function () {
        state.series[Number(el.getAttribute("data-idx"))].group = el.value.trim(); run(); });
    });
  }

  /* ----------------------------------------------------------------- run */

  function load(text, name) {
    var r = loadText(text, name);
    state.loaded.push(r);
    if (r.ok) {
      /* remember the units the file declared, so a later conversion knows
         what it is converting from */
      var gx = X.guessDimension(r.parsed.meta.xaxis);
      var gy = X.guessDimension(r.parsed.meta.yaxis);
      r.series.forEach(function (s) { s.xUnitSource = gx.unit; s.yUnitSource = gy.unit; });
      if ($("mdXDim").value === "auto" || !$("mdXDim").dataset.touched) {
        if (X.UNITS[gx.dimension]) { $("mdXDim").value = gx.dimension; }
        refreshUnitMenus();
        if (X.UNITS[gx.dimension] && X.UNITS[gx.dimension][gx.unit]) $("mdXUnit").value = gx.unit;
      }
      if (!$("mdYDim").dataset.touched) {
        if (X.UNITS[gy.dimension]) { $("mdYDim").value = gy.dimension; }
        refreshUnitMenus();
        if (X.UNITS[gy.dimension] && X.UNITS[gy.dimension][gy.unit]) $("mdYUnit").value = gy.unit;
      }
      if (!$("mdXLabel").value && r.parsed.meta.xaxis) $("mdXLabel").value = r.parsed.meta.xaxis;
      if (!$("mdYLabel").value && r.parsed.meta.yaxis) $("mdYLabel").value = r.parsed.meta.yaxis;
      if (!$("mdTitle").value && r.parsed.meta.title) $("mdTitle").value = r.parsed.meta.title;
    }
    rebuildSeriesList();
    renderList();
    return r;
  }

  function run() {
    var msgs = "";
    var failed = state.loaded.filter(function (f) { return !f.ok; });
    failed.forEach(function (f) {
      msgs += notice("error", "<b>" + esc(f.name) + "</b>: " + esc(f.message));
    });
    state.loaded.forEach(function (f) {
      if (!f.ok || !f.parsed.badRows.length) return;
      msgs += notice("warn", "<b>" + esc(f.name) + "</b>: " + f.parsed.badRows.length +
        " row" + (f.parsed.badRows.length === 1 ? "" : "s") +
        " dropped for holding a non-finite value (first at line " +
        f.parsed.badRows[0].line + "). They are not interpolated across, so the series has " +
        "a genuine break there rather than an invented value.");
    });
    state.loaded.forEach(function (f) {
      if (!f.ok || f.parsed.blocks.length < 2) return;
      msgs += notice("", "<b>" + esc(f.name) + "</b> holds " + f.parsed.blocks.length +
        " datasets separated by <code>&amp;</code>. Each is kept as its own series rather " +
        "than joined end to end, which would fabricate a jump between them.");
    });

    if (!state.series.length) {
      messages.innerHTML = msgs || notice("error",
        "Paste an XVG or a CSV, or load one of the examples.");
      results.hidden = true;
      return;
    }

    var cfg = readConfig();
    state.cfg = cfg;
    var prepared = prepare(cfg);
    state.prepared = prepared;

    if (!prepared.length) {
      messages.innerHTML = msgs + notice("warn", "No series is shown. Tick one in the list.");
      results.hidden = true;
      return;
    }
    var empty = prepared.filter(function (p) { return p.selected.n === 0; });
    if (empty.length) {
      msgs += notice("warn", empty.length + " series ha" + (empty.length === 1 ? "s" : "ve") +
        " no points in the analysis range. The range is applied to existing samples and " +
        "nothing is interpolated, so a range between two samples selects neither.");
    }

    messages.innerHTML = msgs;
    results.innerHTML = render(prepared, cfg);
    results.hidden = false;
    wire();
  }

  /* --------------------------------------------------------------- setup */

  refreshUnitMenus();

  $("mdLoad").addEventListener("click", function () {
    var text = $("mdInput").value;
    if (!text.trim()) {
      messages.innerHTML = notice("error", "Paste the contents of an XVG or CSV file first.");
      return;
    }
    var name = $("mdName").value.trim() || ("file " + (state.loaded.length + 1));
    load(text, name);
    $("mdInput").value = ""; $("mdName").value = "";
    run();
  });
  $("mdRun").addEventListener("click", run);
  $("mdClear").addEventListener("click", function () {
    state.loaded = []; state.series = []; state.prepared = [];
    $("mdInput").value = ""; $("mdName").value = "";
    $("mdSeriesList").innerHTML = "";
    messages.innerHTML = ""; results.hidden = true; results.innerHTML = "";
    $("mdXLabel").value = ""; $("mdYLabel").value = ""; $("mdTitle").value = "";
    $("mdInput").focus();
  });
  $("mdExampleXvg").addEventListener("click", function () {
    state.loaded = [];
    load(EXAMPLE_XVG, "rmsd_wt.xvg");
    /* a second replica, offset, so the replica machinery has something to do */
    load(EXAMPLE_XVG.replace(/"wild type"/, '"wild type run 2"')
      .split("\n").map(function (l) {
        var m = /^  (\S+)   (\S+)$/.exec(l);
        if (!m) return l;
        return "  " + m[1] + "   " + (Number(m[2]) * 1.04 + 0.006).toFixed(5);
      }).join("\n"), "rmsd_wt_run2.xvg");
    state.series.forEach(function (s) { s.group = "wild type"; });
    renderList();
    run();
  });
  $("mdExampleCsv").addEventListener("click", function () {
    state.loaded = [];
    $("mdXLabel").value = ""; $("mdYLabel").value = ""; $("mdTitle").value = "";
    load(EXAMPLE_CSV, "rmsf.csv");
    $("mdXDim").value = "none"; $("mdYDim").value = "length";
    $("mdXDim").dataset.touched = "1"; $("mdYDim").dataset.touched = "1";
    refreshUnitMenus();
    $("mdXLabel").value = "Residue"; $("mdYLabel").value = "RMSF (nm)";
    $("mdTitle").value = "Per-residue fluctuation";
    run();
  });

  ["mdXDim", "mdYDim"].forEach(function (id) {
    $(id).addEventListener("change", function () {
      $(id).dataset.touched = "1";
      refreshUnitMenus();
      if (!results.hidden) run();
    });
  });
  /* Changing the x unit must carry the analysis range and the axis limits
     with it. "Analyse from 100 to 200 ps" means the same stretch of
     simulation whether the axis is drawn in ps or ns, and leaving the
     numbers behind would silently move the window, or empty it, without
     the user touching it. */
  var lastXUnit = $("mdXUnit").value;
  $("mdXUnit").addEventListener("change", function () {
    var from = lastXUnit, to = $("mdXUnit").value;
    if (from !== to) {
      ["mdFrom", "mdTo", "mdXFrom", "mdXTo"].forEach(function (id) {
        var el = $(id);
        if (!el || el.value.trim() === "") return;
        var v = parseFloat(el.value);
        if (!isFinite(v)) return;
        var c = X.convert(v, $("mdXDim").value, from, to);
        if (c !== null && isFinite(c)) {
          /* trim the float noise a unit change introduces, without
             changing the value: 0.30000000000000004 ns helps nobody */
          el.value = String(Number(c.toPrecision(12)));
        }
      });
    }
    lastXUnit = to;
    if (!results.hidden) run();
  });
  /* the menu is rebuilt when the dimension changes, so the remembered
     unit has to be refreshed with it */
  var origRefresh = refreshUnitMenus;
  refreshUnitMenus = function () { origRefresh(); lastXUnit = $("mdXUnit").value; };

  ["mdYUnit", "mdFrom", "mdTo", "mdRolling", "mdBins", "mdLayout",
   "mdShowRaw", "mdXFrom", "mdXTo", "mdXLabel", "mdYLabel", "mdTitle"].forEach(function (id) {
    var el = $(id);
    if (el) el.addEventListener("change", function () { if (!results.hidden) run(); });
  });
  $("mdInput").addEventListener("keydown", function (ev) {
    if ((ev.ctrlKey || ev.metaKey) && ev.key === "Enter") {
      ev.preventDefault(); $("mdLoad").click();
    }
  });
})();
