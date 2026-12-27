MAIN = '''
<main>
<div class="project-hero">

  <p class="project-subtitle">Free tools &middot; runs entirely in your browser</p>

  <h1>Conserva</h1>

  <p class="project-authors prose">
    Explore the variation in an alignment you already have. Paste an aligned FASTA and it reports,
    for every column, which residues are present and in what proportion, how much of the column is
    gap, the consensus, and Shannon entropy in bits. Pick any row as the reference and alignment
    columns are mapped to that sequence&rsquo;s own residue numbering, kept strictly apart from the
    column numbers. It does not build alignments and it does not estimate evolutionary rate.
    Nothing is uploaded.
  </p>

  <div class="project-tags">
    <span>Shannon entropy</span>
    <span>Per-column frequencies</span>
    <span>No install</span>
    <span>No upload</span>
    <span>Checked against scipy</span>
  </div>

</div>


<section class="dna-tool">

  <div class="card">
    <span class="work-status">Live &middot; Free to use</span>

    <div class="dna-field">
      <label for="cvInput">Aligned FASTA &mdash; every row the same length</label>
      <textarea id="cvInput" class="dna-input" spellcheck="false"
                autocapitalize="off" autocomplete="off" autocorrect="off"
                placeholder="&gt;seq1&#10;ACGT-ACGT&#10;&gt;seq2&#10;ACGTAACGT"></textarea>
    </div>

    <div class="dna-controls">
      <button type="button" class="dna-btn" id="cvRun">Analyse</button>
      <button type="button" class="dna-btn dna-btn--ghost" id="cvExampleDna">Example DNA</button>
      <button type="button" class="dna-btn dna-btn--ghost" id="cvExampleProtein">Example protein</button>
      <button type="button" class="dna-btn dna-btn--ghost" id="cvClear">Clear</button>
    </div>

    <div class="dna-controls">
      <label class="dna-opt" for="cvType" style="margin-left:0">
        Alphabet
        <select id="cvType" class="dna-select">
          <option value="auto" selected>Auto-detect</option>
          <option value="nucleotide">DNA / RNA</option>
          <option value="protein">Protein</option>
        </select>
      </label>
      <label class="dna-opt" for="cvReference">
        Reference row
        <select id="cvReference" class="dna-select"></select>
      </label>
      <label class="dna-opt" for="cvGapMax">
        Max gap fraction
        <input type="number" id="cvGapMax" step="0.05" min="0" max="1" value="1">
      </label>
      <label class="dna-opt" for="cvWindow">
        Smoothing window
        <input type="number" id="cvWindow" step="2" min="1" value="1">
      </label>
    </div>

    <div id="cvMessages" aria-live="polite"></div>
  </div>

  <div id="cvResults" hidden></div>

  <div class="card">
    <h2>What is being computed</h2>
    <p class="section-subtitle">One number does most of the work here, and it is worth being exact about what it does and does not mean.</p>

    <div class="dna-methods">
      <p class="dna-method">
        <b>Shannon entropy.</b> For each column,
        <code>H = &minus;&sum; p log<sub>2</sub> p</code>, where <i>p</i> is each residue&rsquo;s
        share of the valid non-gap characters in that column. H is in <b>bits</b>: it is 0 when
        every sequence agrees, 1 when two residues are evenly split, and
        log<sub>2</sub>(K) when all K canonical residues are equally represented &mdash; 2 bits
        for nucleotides, about 4.32 for protein.
      </p>
      <p class="dna-method">
        <b>Normalised conservation.</b> <code>1 &minus; H / log<sub>2</sub>(K)</code>, where K is
        the canonical alphabet size: 4 for nucleotides, 20 for protein. It runs from 0 at maximum
        variability to 1 at a perfectly conserved column. K is the size of the <b>canonical</b>
        alphabet, not the number of residues that happen to appear, so the scale does not shift
        between columns or between alignments.
      </p>
      <p class="dna-method">
        <b>This is not an evolutionary rate.</b> Every sequence counts once. Twenty
        near-identical sequences from one clade outvote a single distant homologue twenty to one,
        so a column can look conserved because the sample is redundant rather than because the
        site is constrained. A rate estimate needs a phylogeny and a substitution model, and
        there is no tree here. This is an unweighted descriptive measure of the alignment you
        supplied, and it describes your sample, not the protein family.
      </p>
      <p class="dna-method">
        <b>A conserved column is not a functional site.</b> Conservation is evidence of
        constraint, and constraint has many causes: folding, binding, expression, or simply that
        the sequences share an ancestor too recently for anything to have changed. Nothing here
        ranks positions by importance or nominates sites for mutagenesis, and a low-entropy
        column is not a recommendation.
      </p>
      <p class="dna-method">
        <b>Which characters count.</b> Three bins, never mixed. <b>Canonical</b> residues of the
        declared alphabet drive the entropy. <b>Other</b> non-gap characters &mdash; X, N, B, Z,
        <code>*</code> and the like &mdash; are counted and shown but excluded from the entropy,
        because an ambiguity code is not evidence for any particular residue. <b>Gaps</b> are
        <code>-</code>, <code>.</code> and <code>~</code>. Frequencies therefore sum to exactly
        one over the canonical characters, and normalised conservation cannot leave the 0&ndash;1
        range.
      </p>
      <p class="dna-method">
        <b>Missing data is N/A, never zero.</b> A column with no canonical characters &mdash; all
        gaps, or nothing but ambiguity codes &mdash; has no entropy to report, so it is left
        blank rather than drawn as a perfectly conserved zero. The same holds in the plots: an
        excluded column breaks the line instead of pulling it to the floor.
      </p>
      <p class="dna-method">
        <b>Gap threshold.</b> Columns whose gap fraction exceeds the threshold you set are
        excluded. The exclusion is applied once and used everywhere &mdash; the tracks, the
        consensus, the summary statistics and the exports all describe the same set of columns,
        so a figure and its table can never disagree.
      </p>
      <p class="dna-method">
        <b>Consensus and its tie rule.</b> The most frequent canonical residue in the column. On
        an exact tie the alphabetically first of the tied residues is taken and the column is
        <b>marked as tied</b>, so an arbitrary choice is visible rather than hidden. A column
        that is excluded contributes a gap to the consensus string rather than a guess.
      </p>
      <p class="dna-method">
        <b>Column numbers and residue numbers are different things.</b> An alignment column
        number counts positions in the alignment, including gaps. A reference residue number
        counts only the residues of one chosen sequence. They are reported in separate fields and
        never merged. Where the reference is gapped, the reference position is <b>null</b> &mdash;
        the column exists but corresponds to no residue of that sequence, and filling it with the
        preceding number would silently renumber the protein.
      </p>
      <p class="dna-method">
        <b>Smoothing.</b> The window is a centred moving average over included columns only, for
        reading a trend along a long alignment. Excluded columns do not contribute, so a run of
        gappy columns reduces the number of contributing points rather than dragging the average
        towards zero. The raw per-column values are always what gets exported.
      </p>
      <p class="dna-method">
        <b>Alignments are analysed, not built.</b> Rows of unequal length are refused with the
        lengths found, rather than padded: padding a short row invents residues that nobody
        observed. Align your sequences with a tool built for it, then paste the result here.
      </p>
      <p class="dna-method">
        <b>How this was checked.</b> Column entropy is compared against
        <a href="https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.entropy.html" target="_blank" rel="noopener noreferrer">scipy.stats.entropy</a>
        across 50 random alignments &mdash; 3,086 comparisons of entropy, frequencies,
        normalised conservation, character binning and consensus, all agreeing to 1e-12. The
        suite also pins the values the definition demands: identical rows give exactly 0 bits,
        four equally represented bases give exactly 2 bits, twenty equally represented residues
        give log<sub>2</sub>(20), an all-gap column gives N/A, and a gapped reference row maps
        its residue numbers without renumbering.
      </p>
    </div>
  </div>

</section>
</main>

<footer>
  © 2026 <a href="../index.html" rel="author">Danny Muzata</a>
</footer>
'''
