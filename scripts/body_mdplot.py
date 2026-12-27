MAIN = '''
<main>
<div class="project-hero">

  <p class="project-subtitle">Free tools &middot; runs entirely in your browser</p>

  <h1>MDPlot</h1>

  <p class="project-authors prose">
    Compare molecular dynamics analysis files and get a figure you can put in a manuscript.
    Paste GROMACS <code>.xvg</code> output or a CSV and it reads the metadata, keeps every
    y column, converts units explicitly, and reports count, mean, sample standard deviation,
    median and range over whatever range you select. Replicas are summarised from the replica
    means rather than by pooling frames. The figure is thinned for drawing; every statistic and
    every exported value uses the full-resolution series. Nothing is uploaded.
  </p>

  <div class="project-tags">
    <span>GROMACS XVG</span>
    <span>CSV and TSV</span>
    <span>Vector SVG export</span>
    <span>No install</span>
    <span>No upload</span>
    <span>Checked against numpy</span>
  </div>

</div>


<section class="dna-tool">

  <div class="card">
    <span class="work-status">Live &middot; Free to use</span>

    <div class="dna-field">
      <label for="mdInput">Paste an XVG or CSV file</label>
      <textarea id="mdInput" class="dna-input" spellcheck="false"
                autocapitalize="off" autocomplete="off" autocorrect="off"
                placeholder="@    title &quot;RMSD&quot;&#10;@    xaxis  label &quot;Time (ps)&quot;&#10;   0.0000   0.12345&#10;  20.0000   0.13120"></textarea>
    </div>

    <div class="dna-controls">
      <label class="dna-opt" for="mdName" style="margin-left:0">
        Name this file
        <input type="text" id="mdName" placeholder="rmsd_wt.xvg">
      </label>
      <button type="button" class="dna-btn" id="mdLoad">Add file</button>
      <button type="button" class="dna-btn dna-btn--ghost" id="mdExampleXvg">Example XVG (2 replicas)</button>
      <button type="button" class="dna-btn dna-btn--ghost" id="mdExampleCsv">Example RMSF (CSV)</button>
      <button type="button" class="dna-btn dna-btn--ghost" id="mdClear">Clear all</button>
    </div>

    <p class="dna-hint">
      Add files one at a time to overlay them. Each file contributes one series per y column,
      and per dataset block if it holds several.
    </p>

    <div id="mdSeriesList" class="md-series-list"></div>

    <div class="dna-controls">
      <label class="dna-opt" for="mdXDim" style="margin-left:0">
        x quantity
        <select id="mdXDim" class="dna-select">
          <option value="time" selected>Time</option>
          <option value="length">Length</option>
          <option value="none">Plain number</option>
        </select>
      </label>
      <label class="dna-opt" for="mdXUnit">
        x unit
        <select id="mdXUnit" class="dna-select"></select>
      </label>
      <label class="dna-opt" for="mdYDim">
        y quantity
        <select id="mdYDim" class="dna-select">
          <option value="length" selected>Length</option>
          <option value="area">Area</option>
          <option value="energy">Energy</option>
          <option value="none">Plain number</option>
        </select>
      </label>
      <label class="dna-opt" for="mdYUnit">
        y unit
        <select id="mdYUnit" class="dna-select"></select>
      </label>
    </div>

    <div class="dna-controls">
      <label class="dna-opt" for="mdFrom" style="margin-left:0">
        Analyse from
        <input type="number" id="mdFrom" step="any" placeholder="start">
      </label>
      <label class="dna-opt" for="mdTo">
        to
        <input type="number" id="mdTo" step="any" placeholder="end">
      </label>
      <label class="dna-opt" for="mdRolling">
        Rolling mean
        <input type="number" id="mdRolling" step="1" min="1" value="1">
      </label>
      <label class="dna-opt dna-opt--check" for="mdShowRaw">
        <input type="checkbox" id="mdShowRaw" checked>
        Keep the raw trace visible
      </label>
      <label class="dna-opt" for="mdBins">
        Histogram bins
        <input type="number" id="mdBins" step="1" min="2" value="30">
      </label>
    </div>

    <div class="dna-controls">
      <label class="dna-opt" for="mdLayout" style="margin-left:0">
        Layout
        <select id="mdLayout" class="dna-select">
          <option value="overlay" selected>Overlay</option>
          <option value="multiples">Small multiples</option>
        </select>
      </label>
      <label class="dna-opt" for="mdTitle">
        Figure title
        <input type="text" id="mdTitle" placeholder="from the file">
      </label>
      <label class="dna-opt" for="mdXLabel">
        x label
        <input type="text" id="mdXLabel" placeholder="from the file">
      </label>
      <label class="dna-opt" for="mdYLabel">
        y label
        <input type="text" id="mdYLabel" placeholder="from the file">
      </label>
    </div>

    <div class="dna-controls">
      <label class="dna-opt" for="mdXFrom" style="margin-left:0">
        x axis min
        <input type="number" id="mdXFrom" step="any" placeholder="auto">
      </label>
      <label class="dna-opt" for="mdXTo">
        x axis max
        <input type="number" id="mdXTo" step="any" placeholder="auto">
      </label>
      <button type="button" class="dna-btn dna-btn--ghost" id="mdRun">Redraw</button>
    </div>

    <div id="mdMessages" aria-live="polite"></div>
  </div>

  <div id="mdResults" hidden></div>

  <div class="card">
    <h2>What is being computed</h2>
    <p class="section-subtitle">Mostly ordinary descriptive statistics. The care is in which ones are honest to report for a trajectory, and which are not.</p>

    <div class="dna-methods">
      <p class="dna-method">
        <b>The standard deviation is not a standard error.</b> The SD shown is the sample
        (n&minus;1) standard deviation of the values in the selected range: a description of
        how much the quantity moved. It is <b>not</b> an uncertainty on the mean. Successive
        frames of a trajectory are strongly correlated, so dividing by &radic;n with n equal to
        the frame count would understate the error by a large and unknown factor &mdash; often
        an order of magnitude. A defensible error bar needs block averaging or an
        autocorrelation time. Neither is computed here, and neither can be recovered from the
        series without assumptions this page will not make on your behalf, so no per-series
        standard error is reported at all.
      </p>
      <p class="dna-method">
        <b>Frames are not replicates.</b> Give two or more series the same replica group and the
        across-replica figures are computed from the <b>replica means</b>, with n equal to the
        number of replicas. That SEM is an honest one, because independent runs really are
        independent units. Pooling every frame of every run and calling the total n would treat
        one long trajectory as thousands of independent measurements. Note also that an SD over
        three replicas is itself very uncertain; it is reported because you asked for it, not
        because three is enough.
      </p>
      <p class="dna-method">
        <b>Downsampling affects the drawing only.</b> A long trace is thinned before it becomes
        SVG coordinates, using largest-triangle-three-buckets, which keeps the visual extremes
        that a plain stride would drop. Every statistic on the page, and every value in the data
        export, is computed from the full-resolution series. The page says how many points were
        drawn out of how many exist, so the two are never confused.
      </p>
      <p class="dna-method">
        <b>Nothing is interpolated.</b> Restricting the analysis range selects existing samples
        between the bounds; it never creates a point at the boundary. If your range falls
        between two samples, neither is selected, and the page says the range is empty rather
        than inventing a value at the edge.
      </p>
      <p class="dna-method">
        <b>The rolling mean never replaces the data.</b> It is drawn alongside the raw trace,
        which stays visible by default, and it takes no part in any statistic or any export.
        Edge windows are shorter than the full width, so the ends of a smoothed curve average
        fewer points than the middle.
      </p>
      <p class="dna-method">
        <b>Units are converted explicitly.</b> Picoseconds to nanoseconds, nanometres to
        &aring;ngstr&ouml;ms, kJ/mol to kcal/mol, and so on. The starting unit is guessed from
        the GROMACS axis label and can always be overridden, because a guess you cannot correct
        is worse than no guess. The unit in force is printed on the axis, in every export header
        and in the SVG&rsquo;s own comment.
      </p>
      <p class="dna-method">
        <b>Every y column is kept.</b> A four-column XVG becomes three series, not one. Files
        holding several datasets separated by <code>&amp;</code> keep them apart rather than
        joining them end to end, which would fabricate a jump at the seam. A file whose rows
        have inconsistent column counts is refused rather than truncated to the narrowest row.
      </p>
      <p class="dna-method">
        <b>Bad rows are dropped and counted, never patched.</b> A row carrying <code>nan</code>
        or <code>inf</code> is removed, reported with its line number, and <b>not</b>
        interpolated across. The series then has a genuine break where the data was missing,
        which is the truth about it.
      </p>
      <p class="dna-method">
        <b>Sampling is reported, not repaired.</b> Duplicate x values, steps that go backwards,
        and uneven spacing are each listed with the count. Nothing is sorted or de-duplicated
        for you: each of those operations changes what the file says, and which one is right
        depends on why the file looks like that.
      </p>
      <p class="dna-method">
        <b>Residue profiles are checked for a shared index set.</b> Overlaying two RMSF curves
        that run over different residue numbering lines up position 40 of one with position 40
        of another, which need not be the same residue. When the x grids differ you get a
        warning naming the first difference. For a time series the same mismatch may be
        harmless, so it is a warning and not a refusal.
      </p>
      <p class="dna-method">
        <b>The figure exports as real vector.</b> The SVG carries live text and true curves, so
        it can be edited in Illustrator or Inkscape and will not pixelate at any size. A PNG is
        offered at three times the on-screen size for a quick paste. Both record the units, the
        analysis range and the rolling window in the file itself.
      </p>
      <p class="dna-method">
        <b>What this does not do.</b> It does not read trajectories, run analyses, fit models,
        test hypotheses or tell you whether two curves differ. A difference you can see in a
        plot of two runs may be smaller than the variation between replicas of the same system;
        deciding that needs more replicas and a test chosen in advance, not a sharper figure.
      </p>
      <p class="dna-method">
        <b>How this was checked.</b> Mean, sample SD, median, quartiles, minimum and maximum are
        compared against
        <a href="https://numpy.org/" target="_blank" rel="noopener noreferrer">numpy</a> over
        34 series &mdash; 374 comparisons, all agreeing to 1e-9, with the quartiles pinned to
        numpy&rsquo;s linear interpolation. The suite also asserts the properties that matter
        most here: that statistics are identical before and after downsampling, that histogram
        counts account for every value exactly once, that no standard error is ever produced for
        a single series, and that unit conversions round-trip exactly.
      </p>
    </div>
  </div>

</section>
</main>

<footer>
  © 2026 <a href="../index.html" rel="author">Danny Muzata</a>
</footer>
'''
