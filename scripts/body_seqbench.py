MAIN = '''
<main>
<div class="project-hero">

  <p class="project-subtitle">Free tools &middot; runs entirely in your browser</p>

  <h1>SeqBench</h1>

  <p class="project-authors prose">
    A workbench for DNA, RNA and protein sequences, arranged the way the biology runs.
    Paste a gene and it reports base composition, GC content, melting temperature and
    the reverse complement, transcribes it, finds the open reading frames, and translates
    the one you choose. Paste a protein, or carry one through from the gene, and it
    reports molecular weight and formula, theoretical pI, extinction coefficient,
    instability and aliphatic index, GRAVY, hydropathy, net charge across pH, amino acid
    composition and an in-silico protease digest. Nothing is uploaded: the analysis runs
    in the page itself, so unpublished sequences stay on your own machine.
  </p>

  <div class="project-tags">
    <span>DNA &middot; RNA &middot; Protein</span>
    <span>No install</span>
    <span>No upload</span>
    <span>Checked against Biopython</span>
  </div>

</div>


<section class="dna-tool">

  <div class="card">
    <span class="work-status">Live &middot; Free to use</span>

    <div class="dna-field">
      <label for="cdInput">Sequence &mdash; DNA, RNA or protein, raw or FASTA</label>
      <textarea id="cdInput" class="dna-input" spellcheck="false" autocapitalize="off"
                autocomplete="off" autocorrect="off"
                placeholder="ATGCAGATTTTCGTCAAGACT&#10;&#10;…or an amino acid sequence, or a FASTA record, or a sequence with line numbers and spaces in it."></textarea>
    </div>

    <div class="dna-controls">
      <button type="button" class="dna-btn" id="cdAnalyze">Analyze</button>
      <button type="button" class="dna-btn dna-btn--ghost" id="cdExampleDna">Example gene</button>
      <button type="button" class="dna-btn dna-btn--ghost" id="cdExampleRna">Example RNA</button>
      <button type="button" class="dna-btn dna-btn--ghost" id="cdExampleProtein">Example protein</button>
      <button type="button" class="dna-btn dna-btn--ghost" id="cdExampleMulti">Example multi-FASTA</button>
      <button type="button" class="dna-btn dna-btn--ghost" id="cdClear">Clear</button>
      <label class="dna-opt" for="cdType">
        Read as
        <select id="cdType" class="dna-select">
          <option value="auto" selected>Auto-detect</option>
          <option value="nucleotide">DNA / RNA</option>
          <option value="protein">Protein</option>
        </select>
      </label>
      <label class="dna-opt" for="cdMinOrf">
        Shortest ORF
        <input type="number" id="cdMinOrf" min="1" max="2000" step="1" value="30">
        aa
      </label>
      <label class="dna-opt" for="cdCode">
        Genetic code
        <select id="cdCode" class="dna-select"></select>
      </label>
      <label class="dna-opt" for="cdOrfMode">
        ORFs
        <select id="cdOrfMode" class="dna-select">
          <option value="start-stop" selected>Start to stop</option>
          <option value="stop-stop">Stop to stop</option>
        </select>
      </label>
      <label class="dna-opt dna-opt--check" for="cdAltStarts">
        <input type="checkbox" id="cdAltStarts">
        Alternative start codons
      </label>
      <label class="dna-opt" for="cdWinSize">
        Sliding window
        <input type="number" id="cdWinSize" min="0" max="5000" step="1" value="0"
               title="window length in bases; 0 chooses from the sequence length">
        step
        <input type="number" id="cdWinStep" min="0" max="5000" step="1" value="0"
               title="step in bases; 0 uses a quarter of the window">
      </label>
    </div>

    <p class="dna-hint">
      Line numbers, spaces and line breaks are stripped. Nucleotide input accepts IUPAC
      ambiguity codes; protein input accepts X, B, Z, J, U and O and excludes them from any
      figure that needs a defined side chain. Anything else is reported rather than dropped
      quietly, because a silently removed character shifts the reading frame.
      <kbd>Ctrl</kbd>+<kbd>Enter</kbd> runs it.
    </p>

    <div id="cdMessages" aria-live="polite"></div>
  </div>

  <ol class="dogma-flow" id="cdFlow" hidden aria-label="Stages reached by this sequence">
    <li class="dogma-step" data-stage="dna" data-target="cdStageDna">
      <span class="dogma-step-no">Stage I</span>
      <span class="dogma-step-name">DNA</span>
      <span class="dogma-step-what">the template</span>
    </li>
    <li class="dogma-step" data-stage="rna" data-target="cdStageRna">
      <span class="dogma-step-no">Stage II</span>
      <span class="dogma-step-name">RNA</span>
      <span class="dogma-step-what">transcription</span>
    </li>
    <li class="dogma-step" data-stage="protein" data-target="cdStageProtein">
      <span class="dogma-step-no">Stage III</span>
      <span class="dogma-step-name">Protein</span>
      <span class="dogma-step-what">translation</span>
    </li>
  </ol>

  <div id="cdResults" hidden></div>

  <div class="card">
    <h2>What is being computed</h2>
    <p class="section-subtitle">Every figure here is a prediction from sequence, not a measurement. The formulas and sources are given so you can check them.</p>

    <div class="dna-methods">
      <p class="dna-method">
        <b>GC content, skew and Tm.</b> GC is computed over unambiguous bases only, so masking
        does not drag the percentage down, and a window with no unambiguous bases is left out of
        the plot rather than drawn as zero. <code>GC skew = (G&minus;C)/(G+C)</code>. Melting
        temperature is a <b>simple empirical approximation</b>: the Wallace rule
        (<code>2&times;(A+T) + 4&times;(G+C)</code>) below 14 nt, and
        <code>64.9 + 41&times;(G+C&minus;16.4)/N</code> above it. Both assume a perfectly matched
        duplex and ignore salt, magnesium, strand concentration, mismatches and secondary
        structure. It is an order-of-magnitude guide, not a measured Tm and not a validated
        basis for designing an assay.
      </p>
      <p class="dna-method">
        <b>Undefined residues and coverage.</b> X, B, Z, J, U and O have no single side chain,
        so they are excluded from weight, pI, charge, hydropathy and every other property. When
        any are present the figures describe a shorter molecule than the one pasted, and the
        page says so and gives the coverage rather than printing a precise-looking number for a
        sequence it has not fully read.
      </p>
      <p class="dna-method">
        <b>Gaps, stops and stripped characters.</b> An alignment gap (<code>-</code> or
        <code>.</code>) and a stop (<code>*</code>) are counted and reported separately: a gap is
        padding, a stop is a terminator, and treating them alike would make an aligned sequence
        look full of stop codons. Positions are numbered on the ungapped sequence. A stop inside
        the sequence rather than at the end is flagged, because it usually means the frame is
        wrong or the record holds more than one product. Raw and parsed lengths are both shown
        whenever they differ.
      </p>
      <p class="dna-method">
        <b>Genetic code.</b> Twenty NCBI translation tables are available, defaulting to table 1,
        the standard code. They are generated from Biopython rather than typed in, and the test
        suite re-derives all 1,340 codon assignments from the same source on every run. The code
        is never guessed from the sequence: a mitochondrial gene read under table 1 gives a wrong
        protein silently, so the choice is always yours. An ambiguous codon is translated only
        when every base it could stand for gives the same residue &mdash; <code>GGN</code> is
        glycine, <code>ATN</code> is <code>X</code>.
      </p>
      <p class="dna-method">
        <b>Open reading frames.</b> All six frames are searched. In <b>start-to-stop</b> mode a
        run begins at a start codon and ends at the first in-frame stop; in <b>stop-to-stop</b>
        mode the whole stretch between stops is reported, which finds coding regions whose start
        is missing or lies upstream of the sequence you have. Alternative start codons can be
        enabled and come from the selected table, so what counts as a start changes with the
        code. Coordinates are 1-based and inclusive on the strand you pasted: for a forward hit
        that span is the coding sequence, and for a reverse hit the coding sequence is its
        reverse complement. The stop codon is <i>inside</i> the nucleotide span and
        <i>excluded</i> from the amino acid length, so a terminating ORF has
        <code>nt = aa &times; 3 + 3</code>. An ORF here is a <b>candidate</b> &mdash; a stretch
        that could encode a protein. It is not an annotated coding sequence and not evidence of
        a gene. The longest is carried into the protein stage unless you pick another.
      </p>
      <p class="dna-method">
        <b>Codon usage and RSCU.</b> Raw counts, share of all codons, and relative synonymous
        codon usage: the observed count divided by what equal use of that amino acid&rsquo;s
        synonymous codons would predict. A value of 1 means no preference and above 1 means
        preferred. Family size comes from the genetic code, not from the codons present, so a
        synonym absent from your sequence still counts towards what equal usage would mean &mdash;
        a single-codon family such as methionine is therefore always exactly 1. Stop codons are
        listed apart from the coding grid, and a trailing partial codon is reported rather than
        counted. This is deliberately <b>not</b> a codon adaptation index: CAI needs a reference
        usage table from a compatible organism, which this page has no way to know.
      </p>
      <p class="dna-method">
        <b>Molecular weight and formula.</b> Average residue masses summed, plus one water for
        the free ends. The atom counts are independent of the mass table, and the test suite
        requires the formula&rsquo;s atomic mass to reproduce the weight to within 0.02 Da for
        every sequence it tries.
      </p>
      <p class="dna-method">
        <b>Theoretical pI and net charge.</b> Ionisable groups are the N- and C-termini and the
        side chains of C, D, E, H, K, R and Y; residues without a defined side chain are
        excluded. The isoelectric point is found by Henderson&ndash;Hasselbalch over the ionisable
        groups, using the Bjellqvist pKa set with the N- and C-terminal corrections, solved by
        bisection. This is the calculation Expasy&rsquo;s ProtParam and Biopython both perform;
        it ignores structure, so a buried residue is treated the same as an exposed one. The
        search runs over the whole pH 0&ndash;14 range rather than the narrower window some
        implementations use, because that window returns its own boundary for strongly charged
        sequences: poly-arginine comes back as exactly 12.00 from a 4.05&ndash;12 search, which is
        the edge of the search and not an answer. If the net charge does not change sign anywhere
        in 0&ndash;14 there is no pI under this model, and none is reported.
      </p>
      <p class="dna-method">
        <b>Extinction coefficient.</b> Gill &amp; von Hippel 1989:
        <code>&epsilon;<sub>280</sub> = 5500&times;Trp + 1490&times;Tyr (+ 125 per cystine)</code>.
        Both the all-reduced and the all-paired figures are given, because which applies
        depends on your buffer. A280 for a 1 g/L solution is shown alongside.
      </p>
      <p class="dna-method">
        <b>Instability index.</b> Guruprasad et al. 1990, from the dipeptide composition.
        Above 40 predicts a short half-life in vitro. It is a sequence statistic, and plenty of
        perfectly stable proteins score above 40.
      </p>
      <p class="dna-method">
        <b>Aliphatic index.</b> Ikai 1980:
        <code>Ala% + 2.9&times;Val% + 3.9&times;(Ile% + Leu%)</code>, a proxy for thermostability.
      </p>
      <p class="dna-method">
        <b>GRAVY and hydropathy.</b> Kyte &amp; Doolittle 1982. GRAVY is the mean over the whole
        chain; the plot is a sliding window, nine residues by default. A sustained run above
        about 1.6 across nineteen residues is the usual rough signal for a membrane-spanning
        helix &mdash; a hint to look closer, not a prediction.
      </p>
      <p class="dna-method">
        <b>Secondary-structure fractions.</b> The proportion of residues that <i>favour</i> helix
        (E, M, A, L, K), turn (N, P, G, S, D) and sheet (V, I, Y, F, W, L, T). These are
        <b>composition-based propensities</b>: a count of residue types, nothing more. The sets
        overlap, so the three do not sum to one, and no position is being assigned to a
        structure. This is not a secondary-structure prediction and nothing like a structure
        model.
      </p>
      <p class="dna-method">
        <b>Average and monoisotopic mass.</b> Average mass weights each element by the natural
        abundance of its isotopes and is what an intact protein weighs. Monoisotopic mass uses
        the lightest stable isotope of each element and is what a high-resolution instrument
        reports for a peptide. Both are offered in the digest; both add one water for the free
        termini. Peptide masses are <b>neutral</b> masses &mdash; no ion, adduct or charge state
        is assumed, so they are not <i>m/z</i> values.
      </p>
      <p class="dna-method">
        <b>In-silico digest.</b> Specificity rules as the standard references state them,
        including the proline rule &mdash; trypsin does not cut K&ndash;P or R&ndash;P. Peptide
        masses and pIs use the same functions as the whole protein. The enzyme, its cleavage
        rule and its excluded contexts are printed with the results and carried into the exports,
        along with the missed-cleavage count. Peptide length filters and sequence coverage show
        how much of the protein you would actually observe. The zero-missed peptides tile the
        protein exactly, and the suite checks their masses sum to the protein plus one water per
        bond broken; peptides carrying missed cleavages overlap that set, so the two are never
        mixed when checking it.
      </p>
      <p class="dna-method">
        <b>Exports and reproducibility.</b> Besides the text report and FASTA, results download
        as CSV and JSON. Both carry the analysis settings, the coordinate conventions, the
        versions of every reference table used, the accepted and excluded counts, and the same
        warnings shown on the page &mdash; so a file can be read months later without guessing
        how it was produced. Unavailable values are <code>null</code> in JSON and empty in CSV,
        never zero. Every plot&rsquo;s points are exported, and are also available as a table
        beneath the figure for anyone who cannot read the graphic. Cells beginning with
        <code>=</code>, <code>+</code>, <code>-</code> or <code>@</code> are escaped on the way
        out, so a hostile FASTA header cannot become a live formula in a spreadsheet.
      </p>
      <p class="dna-method">
        <b>Why the arrow only points one way.</b> A protein cannot be walked back to a gene
        here. The code is degenerate &mdash; most residues have several codons &mdash; so there
        is no single nucleotide sequence to return to, only a degenerate consensus. Pasting a
        protein therefore starts at stage three.
      </p>
      <p class="dna-method">
        <b>How this was checked.</b> Both analysis cores are tested against
        <a href="https://biopython.org/" target="_blank" rel="noopener noreferrer">Biopython</a>.
        The protein side is compared with its <code>ProtParam</code> implementation &mdash;
        weight, pI, charge at seven pH values, extinction coefficients, instability index,
        GRAVY, aromaticity, secondary-structure fractions and composition. The nucleotide side
        is compared for the full 64-codon table, reverse complement, transcription, GC,
        six-frame translation, ORF coordinates and mass. The digest, which Biopython has no
        equivalent for, is checked against hand-worked cases. Everything has to agree before
        the page ships.
      </p>
    </div>
  </div>

</section>
</main>

<footer>
  © 2026 <a href="../index.html" rel="author">Danny Muzata</a>
</footer>
'''
