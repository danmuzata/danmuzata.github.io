MAIN = '''
<main>
<div class="project-hero">

  <p class="project-subtitle">Free tools &middot; runs entirely in your browser</p>

  <h1>MutCheck</h1>

  <p class="project-authors prose">
    Check a table of protein variants against the reference it claims to describe, and see how
    the observed sequences actually differ. Paste a reference and either your variant sequences
    or a list of substitutions like <code>A3V;G7S</code>, and every annotation is validated
    before anything is computed: the position must exist, the reference residue must be the one
    the annotation names, and no two entries may contradict each other. Whatever fails is listed
    with the reason it failed, not quietly dropped. Nothing is uploaded.
  </p>

  <div class="project-tags">
    <span>Annotation validation</span>
    <span>Variant comparison</span>
    <span>No install</span>
    <span>No upload</span>
    <span>Descriptive only</span>
  </div>

</div>


<section class="dna-tool">

  <div class="card">
    <span class="work-status">Live &middot; Free to use</span>

    <div class="dna-field">
      <label for="mmRef">Reference protein &mdash; raw or FASTA</label>
      <textarea id="mmRef" class="dna-input dna-input--short" spellcheck="false"
                autocapitalize="off" autocomplete="off" autocorrect="off"
                placeholder="MQIFVKTLTGKTITLEVEPSDTIENVK…"></textarea>
    </div>

    <div class="mm-grid">
      <div class="dna-field">
        <label for="mmVariants">Variants &mdash; FASTA records, or CSV of
          <code>variant_id,substitutions</code></label>
        <textarea id="mmVariants" class="dna-input" spellcheck="false"
                  autocapitalize="off" autocomplete="off" autocorrect="off"
                  placeholder="variant_id,substitutions&#10;v1,Q2A;L8V&#10;v2,T9S"></textarea>
      </div>
      <div class="dna-field">
        <label for="mmRegions">Regions &mdash; optional, one
          <code>label,start,end</code> per line</label>
        <textarea id="mmRegions" class="dna-input" spellcheck="false"
                  autocapitalize="off" autocomplete="off" autocorrect="off"
                  placeholder="beta grasp fold,1,45&#10;C-terminal tail,72,76"></textarea>
      </div>
    </div>

    <div class="dna-controls">
      <button type="button" class="dna-btn" id="mmRun">Check variants</button>
      <button type="button" class="dna-btn dna-btn--ghost" id="mmExampleCsv">Example (CSV)</button>
      <button type="button" class="dna-btn dna-btn--ghost" id="mmExampleFasta">Example (FASTA)</button>
      <button type="button" class="dna-btn dna-btn--ghost" id="mmClear">Clear</button>
    </div>

    <div class="dna-controls">
      <label class="dna-opt" for="mmFormat" style="margin-left:0">
        Variant format
        <select id="mmFormat" class="dna-select">
          <option value="auto" selected>Auto-detect</option>
          <option value="csv">CSV of substitutions</option>
          <option value="fasta">Sequences (FASTA)</option>
        </select>
      </label>
      <label class="dna-opt" for="mmMatrix">
        Alignment scoring
        <select id="mmMatrix" class="dna-select">
          <option value="BLOSUM62" selected>BLOSUM62</option>
          <option value="BLOSUM45">BLOSUM45</option>
          <option value="BLOSUM80">BLOSUM80</option>
          <option value="PAM250">PAM250</option>
        </select>
      </label>
      <label class="dna-opt" for="mmGap">
        Gap (linear)
        <input type="number" id="mmGap" step="1" value="-11">
      </label>
      <span class="dna-hint">Alignment settings apply only to variants whose length differs
        from the reference.</span>
    </div>

    <div id="mmMessages" aria-live="polite"></div>
  </div>

  <div id="mmResults" hidden></div>

  <div class="card">
    <h2>What is being checked</h2>
    <p class="section-subtitle">Validation first, description second, and nothing beyond description.</p>

    <div class="dna-methods">
      <p class="dna-method">
        <b>What an annotation asserts.</b> <code>A3V</code> makes three claims at once: that
        position 3 exists, that the reference residue there is alanine, and that the variant
        carries valine. Each is checked separately, and each failure is reported with its own
        reason, because &ldquo;A3V is wrong&rdquo; helps nobody trying to repair a variant table.
        Positions are 1-based, so the first residue is 1.
      </p>
      <p class="dna-method">
        <b>Rejections.</b> An annotation is rejected when its position lies past the end of the
        reference, when the reference residue it names is not the one present, when it repeats
        another entry, when it contradicts another entry at the same position, or when it is not
        a substitution at all. Rejected entries are listed with their reason and are <b>not</b>
        applied. Nothing is dropped silently: every supplied annotation ends up either in the
        accepted table or in the error table.
      </p>
      <p class="dna-method">
        <b>Three-letter and one-letter notation.</b> Both are accepted, so
        <code>p.Ala3Val</code> and <code>A3V</code> mean the same thing. <code>A3=</code> and
        <code>A3A</code> are read as explicit statements that the position is unchanged, which is
        different from the position being absent from the list.
      </p>
      <p class="dna-method">
        <b>Ambiguity codes.</b> If an annotation names an ambiguous reference residue that covers
        the residue actually present &mdash; <code>B</code> where the reference has <code>D</code>
        &mdash; it is accepted and flagged, because an ambiguous claim is a weaker claim, not a
        false one. <code>X</code> in a sequence means <b>unknown</b>, never <b>unchanged</b>: a
        position carrying X is counted as missing data and shown apart from both wild type and
        substituted.
      </p>
      <p class="dna-method">
        <b>Equal lengths are compared directly.</b> Position against position, no alignment, no
        gap cost, no scoring scheme to argue about. This is the right comparison when a variant
        differs from the reference only by substitutions, and it is exact.
      </p>
      <p class="dna-method">
        <b>Unequal lengths are aligned.</b> A direct comparison after an insertion or deletion
        reports every downstream residue as substituted, which is false. So variants of a
        different length are aligned with
        <a href="seqalign.html">SeqAlign</a>, and the result separates substitutions from
        indels, and both from reference stretches that have no aligned partner at all. Which
        residues align depends on the scoring scheme, so the matrix and gap cost used are
        reported with the result and carried into the exports.
      </p>
      <p class="dna-method">
        <b>Hamming distance, only where it is defined.</b> It counts positions that differ
        between two sequences of the <b>same</b> length. Between sequences of different lengths
        there is no such quantity, so it is reported as unavailable rather than quietly replaced
        by the number of aligned mismatches, which is a different number that changes with the
        gap cost.
      </p>
      <p class="dna-method">
        <b>Observed descriptors.</b> Molecular weight, theoretical pI, GRAVY and aromaticity for
        the reference and each variant, and the change between them, computed with the same
        functions as <a href="seqbench.html">SeqBench</a>. A descriptor is only differenced when
        both sequences are fully defined: if either contains unknown residues the value is marked
        partial and the difference is withheld, because a weight computed over a sequence
        containing X is the weight of a different, shorter protein.
      </p>
      <p class="dna-method">
        <b>The variant-by-position matrix.</b> Every cell is one of three states and they are
        never merged: the variant carries the reference residue, the variant carries something
        else, or the variant has no determined residue there. Collapsing missing into wild type
        turns absent data into evidence of no change, which is the commonest way a matrix like
        this misleads.
      </p>
      <p class="dna-method">
        <b>Regions.</b> Regions you supply are matched against each observed substitution so you
        can see which changes fall inside them. They are your annotations, taken at face value:
        nothing here knows what a domain is or checks your boundaries against a database.
      </p>
      <p class="dna-method">
        <b>What this will not tell you.</b> No pathogenicity, no functional effect, no stability
        prediction, no resistance call. A substitution that changes molecular weight by 30
        daltons and GRAVY by 0.1 has changed molecular weight by 30 daltons and GRAVY by 0.1;
        whether it matters depends on structure, context and experiment, none of which this page
        has. A descriptor change is a description, and presenting one as a consequence would be
        the whole error this tool exists to avoid.
      </p>
      <p class="dna-method">
        <b>How this was checked.</b> The suite covers the cases that break validators: a single
        substitution, repeated and conflicting annotations, a reference mismatch, an
        out-of-range position, ambiguous residues, a variant identical to the reference,
        insertions and deletions, and coordinate mapping that stays consistent between the
        direct and aligned paths. Alignment behaviour inherits SeqAlign&rsquo;s own checks
        against Biopython.
      </p>
    </div>
  </div>

</section>
</main>

<footer>
  © 2026 <a href="../index.html" rel="author">Danny Muzata</a>
</footer>
'''
