MAIN = '''
<main>
<div class="project-hero">

  <p class="project-subtitle">Free tools &middot; runs entirely in your browser</p>

  <h1>SeqAlign</h1>

  <p class="project-authors prose">
    Pairwise alignment of two DNA, RNA or protein sequences. It answers one question
    carefully: how do these two differ, and which residue corresponds to which? You get the
    alignment itself, the score, percent identity with its denominator named, coverage of each
    input, a residue-level coordinate map between the two, and a table of substitutions and
    indels relative to whichever sequence you declare the reference. Nothing is uploaded: the
    alignment runs in the page, so unpublished sequences stay on your own machine.
  </p>

  <div class="project-tags">
    <span>Needleman&ndash;Wunsch</span>
    <span>Smith&ndash;Waterman</span>
    <span>No install</span>
    <span>No upload</span>
    <span>Checked against Biopython</span>
  </div>

</div>


<section class="dna-tool">

  <div class="card">
    <span class="work-status">Live &middot; Free to use</span>

    <div class="aln-inputs">
      <div class="dna-field">
        <label for="alA">Sequence A &mdash; raw or FASTA</label>
        <textarea id="alA" class="dna-input dna-input--short" spellcheck="false"
                  autocapitalize="off" autocomplete="off" autocorrect="off"
                  placeholder="ATGAAACCCGGG…"></textarea>
      </div>
      <div class="dna-field">
        <label for="alB">Sequence B &mdash; raw or FASTA</label>
        <textarea id="alB" class="dna-input dna-input--short" spellcheck="false"
                  autocapitalize="off" autocomplete="off" autocorrect="off"
                  placeholder="ATGAAACCTGGG…"></textarea>
      </div>
    </div>

    <p class="dna-hint">
      You can also paste <b>both</b> records into the first box as a two-record FASTA and leave
      the second empty. Line numbers, spaces and line breaks are stripped.
    </p>

    <div class="dna-controls">
      <button type="button" class="dna-btn" id="alRun">Align</button>
      <button type="button" class="dna-btn dna-btn--ghost" id="alExampleDna">Example DNA</button>
      <button type="button" class="dna-btn dna-btn--ghost" id="alExampleProtein">Example protein</button>
      <button type="button" class="dna-btn dna-btn--ghost" id="alSwap">Swap A and B</button>
      <button type="button" class="dna-btn dna-btn--ghost" id="alClear">Clear</button>
    </div>

    <div class="dna-controls">
      <label class="dna-opt" for="alType" style="margin-left:0">
        Sequence type
        <select id="alType" class="dna-select">
          <option value="auto" selected>Auto-detect</option>
          <option value="nucleotide">DNA / RNA</option>
          <option value="protein">Protein</option>
        </select>
      </label>
      <label class="dna-opt" for="alMode">
        Alignment
        <select id="alMode" class="dna-select">
          <option value="global" selected>Global (Needleman&ndash;Wunsch)</option>
          <option value="local">Local (Smith&ndash;Waterman)</option>
        </select>
      </label>
      <label class="dna-opt" for="alMatrix">
        Protein scoring
        <select id="alMatrix" class="dna-select"></select>
      </label>
      <label class="dna-opt" for="alReference">
        Reference
        <select id="alReference" class="dna-select">
          <option value="a" selected>Sequence A</option>
          <option value="b">Sequence B</option>
        </select>
      </label>
    </div>

    <div class="dna-controls">
      <label class="dna-opt" for="alMatch" style="margin-left:0">
        Match
        <input type="number" id="alMatch" step="1" value="2">
      </label>
      <label class="dna-opt" for="alMismatch">
        Mismatch
        <input type="number" id="alMismatch" step="1" value="-3">
      </label>
      <label class="dna-opt" for="alGap">
        Gap (linear)
        <input type="number" id="alGap" step="1" value="-5">
      </label>
      <span class="dna-hint" id="alScoringNote"></span>
    </div>

    <div id="alMessages" aria-live="polite"></div>
  </div>

  <div id="alResults" hidden></div>

  <div class="card">
    <h2>What is being computed</h2>
    <p class="section-subtitle">Two classical algorithms, stated exactly, with the conventions that make their output comparable to anything else you run.</p>

    <div class="dna-methods">
      <p class="dna-method">
        <b>Global alignment.</b> Needleman&ndash;Wunsch. Every residue of both sequences appears
        in the result, with gaps inserted as needed, and end gaps are charged at the same rate as
        internal ones. Use it when the two sequences are expected to correspond along their whole
        length &mdash; two alleles of one gene, a protein and its point mutant.
      </p>
      <p class="dna-method">
        <b>Local alignment.</b> Smith&ndash;Waterman. The score is floored at zero, so the result
        is the single best-scoring segment pair and the flanks are simply not reported. Use it
        when you expect a shared region inside otherwise unrelated sequence &mdash; a domain, a
        motif, a primer against a template. If no segment scores above zero, nothing is reported,
        and that is an answer rather than a failure.
      </p>
      <p class="dna-method">
        <b>Gap cost.</b> Linear: every gap position costs the same, so a gap of five costs five
        times a gap of one. Real insertions and deletions tend to happen in one event, which an
        affine cost models better by charging more to open a gap than to extend it. Affine gaps
        are deliberately <b>not</b> in this release: a linear cost that is labelled honestly is
        worth more than an affine one that has not been checked against a reference.
      </p>
      <p class="dna-method">
        <b>Scoring.</b> Nucleotides use plain match and mismatch scores, which you set. Proteins
        can use the same, or a substitution matrix &mdash; BLOSUM62, BLOSUM45, BLOSUM80 or
        PAM250 &mdash; which scores each pair by how often that substitution is observed between
        related proteins, so a conservative change costs less than a radical one. The matrices
        are generated from Biopython rather than typed in.
      </p>
      <p class="dna-method">
        <b>Tie-breaking.</b> Several different alignments often share the same optimal score. The
        traceback here prefers a diagonal step, then a gap in sequence B, then a gap in sequence
        A, which makes the output deterministic: the same input always gives the same alignment.
        It also means the one shown is <b>one</b> optimal alignment, not the only one, and a
        different tool with different tie-breaking may show another that scores identically.
      </p>
      <p class="dna-method">
        <b>Percent identity.</b> There is no single definition, so both are given and each is
        labelled where it appears. <i>Over columns</i> divides identical positions by the full
        alignment length, counting gap columns against you. <i>Over aligned pairs</i> divides by
        the positions where both sequences have a residue, ignoring gaps entirely. The second is
        always the higher number. Quoting one without saying which is how two papers end up
        disagreeing about the same pair of sequences.
      </p>
      <p class="dna-method">
        <b>Coverage.</b> For each sequence, the share of its residues that appear in the
        alignment. In global mode this is 100% by construction; in local mode it tells you how
        much of each sequence the reported segment actually spans, which is usually the more
        interesting number.
      </p>
      <p class="dna-method">
        <b>Ambiguity.</b> A column where an ambiguity code could stand for the other residue
        &mdash; <code>N</code> against <code>A</code>, <code>B</code> against <code>D</code>
        &mdash; is labelled ambiguous rather than counted as either a match or a mismatch. It
        never changes the score: a scoring scheme that rewarded ambiguity would reward
        uninformative sequence.
      </p>
      <p class="dna-method">
        <b>Insertion or deletion?</b> A gap is only an insertion or a deletion once you say which
        sequence is the reference. Nothing here assumes a direction: you declare the reference,
        and the event table is written relative to it. Swap the reference and every insertion
        becomes a deletion, which is the honest description of what an alignment alone can tell
        you.
      </p>
      <p class="dna-method">
        <b>Coordinates.</b> The coordinate map is 1-based with one row per residue of the
        reference. A reference residue with no partner is reported with a null query position
        rather than omitted, so the map never silently renumbers anything.
      </p>
      <p class="dna-method">
        <b>Size limit.</b> Both algorithms fill a table of one cell per pair of positions, so
        cost grows with the product of the two lengths. The limit here is two million cells,
        about 1,400 against 1,400. Past that the alignment is refused with the number it would
        have needed, rather than freezing the tab. For sequences larger than that, use a
        command-line aligner.
      </p>
      <p class="dna-method">
        <b>What this is not.</b> There is no database search, no multiple sequence alignment and
        no homology inference. Two sequences aligning well is not evidence that they are related:
        any two sequences align, and a local alignment of random sequence will still return its
        best-scoring segment. Judging significance needs a model of what chance looks like, which
        this page does not attempt.
      </p>
      <p class="dna-method">
        <b>How this was checked.</b> Optimal scores are compared against
        <a href="https://biopython.org/" target="_blank" rel="noopener noreferrer">Biopython</a>&rsquo;s
        <code>PairwiseAligner</code> across both modes, three gap costs and eighty-three sequence
        pairs including protein matrices: 996 comparisons, all agreeing. Only the score is
        compared, never the particular alignment, because tied alignments are equally correct and
        each implementation breaks ties its own way. The suite also requires that removing the
        gaps from each aligned sequence returns exactly the residues that went in.
      </p>
    </div>
  </div>

</section>
</main>

<footer>
  © 2026 <a href="../index.html" rel="author">Danny Muzata</a>
</footer>
'''
