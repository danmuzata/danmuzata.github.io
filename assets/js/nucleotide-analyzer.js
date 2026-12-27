/* ==========================================================================
   SeqBench — nucleotide analysis core
   Danny Muzata · https://danmuzata.github.io/tools/seqbench.html

   Pure functions, no DOM: the page imports this as a plain script and the
   test harness requires it in Node, so the same code is what gets checked.
   Nothing here touches the network — every sequence stays in the browser.
   ========================================================================== */

(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.DNATools = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* ---------------------------------------------------------------- tables */

  /* NCBI translation table 1 (the standard code), written the classic way:
     base1 runs TTTT…CCCC…AAAA…GGGG, base2 TTTTCCCCAAAAGGGG within each, and
     base3 TCAG within each of those. Laid out like this the 64 letters can be
     read straight off against any published copy of the table. */
  var BASES = "TCAG";
  /* NCBI genetic code tables, generated from Biopython 1.86 by
     scripts/gen_codes.py. The amino acid string is indexed TCAG x TCAG x TCAG,
     the same order the NCBI tables use, so index = 16*b1 + 4*b2 + b3. */
  var CODE_ORDER = "TCAG";
  var GENETIC_CODES = {
    1: {
      name: "Standard",
      aa: "FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG",
      starts: ["ATG", "CTG", "TTG"],
      stops: ["TAA", "TAG", "TGA"]
    },
    2: {
      name: "Vertebrate Mitochondrial",
      aa: "FFLLSSSSYY**CCWWLLLLPPPPHHQQRRRRIIMMTTTTNNKKSS**VVVVAAAADDEEGGGG",
      starts: ["ATA", "ATC", "ATG", "ATT", "GTG"],
      stops: ["AGA", "AGG", "TAA", "TAG"]
    },
    3: {
      name: "Yeast Mitochondrial",
      aa: "FFLLSSSSYY**CCWWTTTTPPPPHHQQRRRRIIMMTTTTNNKKSSRRVVVVAAAADDEEGGGG",
      starts: ["ATA", "ATG", "GTG"],
      stops: ["TAA", "TAG"]
    },
    4: {
      name: "Mold Mitochondrial",
      aa: "FFLLSSSSYY**CCWWLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG",
      starts: ["ATA", "ATC", "ATG", "ATT", "CTG", "GTG", "TTA", "TTG"],
      stops: ["TAA", "TAG"]
    },
    5: {
      name: "Invertebrate Mitochondrial",
      aa: "FFLLSSSSYY**CCWWLLLLPPPPHHQQRRRRIIMMTTTTNNKKSSSSVVVVAAAADDEEGGGG",
      starts: ["ATA", "ATC", "ATG", "ATT", "GTG", "TTG"],
      stops: ["TAA", "TAG"]
    },
    6: {
      name: "Ciliate Nuclear",
      aa: "FFLLSSSSYYQQCC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG",
      starts: ["ATG"],
      stops: ["TGA"]
    },
    9: {
      name: "Echinoderm Mitochondrial",
      aa: "FFLLSSSSYY**CCWWLLLLPPPPHHQQRRRRIIIMTTTTNNNKSSSSVVVVAAAADDEEGGGG",
      starts: ["ATG", "GTG"],
      stops: ["TAA", "TAG"]
    },
    10: {
      name: "Euplotid Nuclear",
      aa: "FFLLSSSSYY**CCCWLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG",
      starts: ["ATG"],
      stops: ["TAA", "TAG"]
    },
    11: {
      name: "Bacterial",
      aa: "FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG",
      starts: ["ATA", "ATC", "ATG", "ATT", "CTG", "GTG", "TTG"],
      stops: ["TAA", "TAG", "TGA"]
    },
    12: {
      name: "Alternative Yeast Nuclear",
      aa: "FFLLSSSSYY**CC*WLLLSPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG",
      starts: ["ATG", "CTG"],
      stops: ["TAA", "TAG", "TGA"]
    },
    13: {
      name: "Ascidian Mitochondrial",
      aa: "FFLLSSSSYY**CCWWLLLLPPPPHHQQRRRRIIMMTTTTNNKKSSGGVVVVAAAADDEEGGGG",
      starts: ["ATA", "ATG", "GTG", "TTG"],
      stops: ["TAA", "TAG"]
    },
    14: {
      name: "Alternative Flatworm Mitochondrial",
      aa: "FFLLSSSSYYY*CCWWLLLLPPPPHHQQRRRRIIIMTTTTNNNKSSSSVVVVAAAADDEEGGGG",
      starts: ["ATG"],
      stops: ["TAG"]
    },
    16: {
      name: "Chlorophycean Mitochondrial",
      aa: "FFLLSSSSYY*LCC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG",
      starts: ["ATG"],
      stops: ["TAA", "TGA"]
    },
    21: {
      name: "Trematode Mitochondrial",
      aa: "FFLLSSSSYY**CCWWLLLLPPPPHHQQRRRRIIMMTTTTNNNKSSSSVVVVAAAADDEEGGGG",
      starts: ["ATG", "GTG"],
      stops: ["TAA", "TAG"]
    },
    22: {
      name: "Scenedesmus obliquus Mitochondrial",
      aa: "FFLLSS*SYY*LCC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG",
      starts: ["ATG"],
      stops: ["TAA", "TCA", "TGA"]
    },
    23: {
      name: "Thraustochytrium Mitochondrial",
      aa: "FF*LSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG",
      starts: ["ATG", "ATT", "GTG"],
      stops: ["TAA", "TAG", "TGA", "TTA"]
    },
    24: {
      name: "Pterobranchia Mitochondrial",
      aa: "FFLLSSSSYY**CCWWLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSSKVVVVAAAADDEEGGGG",
      starts: ["ATG", "CTG", "GTG", "TTG"],
      stops: ["TAA", "TAG"]
    },
    25: {
      name: "Candidate Division SR1",
      aa: "FFLLSSSSYY**CCGWLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG",
      starts: ["ATG", "GTG", "TTG"],
      stops: ["TAA", "TAG"]
    },
    26: {
      name: "Pachysolen tannophilus Nuclear",
      aa: "FFLLSSSSYY**CC*WLLLAPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG",
      starts: ["ATG", "CTG"],
      stops: ["TAA", "TAG", "TGA"]
    },
    33: {
      name: "Cephalodiscidae Mitochondrial",
      aa: "FFLLSSSSYYY*CCWWLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSSKVVVVAAAADDEEGGGG",
      starts: ["ATG", "CTG", "GTG", "TTG"],
      stops: ["TAG"]
    }
  };

  var DEFAULT_CODE = 1;

  /* Build a codon -> amino acid map for one table, once, on first use. */
  var CODE_CACHE = {};
  function codeTable(id) {
    id = GENETIC_CODES[id] ? id : DEFAULT_CODE;
    if (CODE_CACHE[id]) return CODE_CACHE[id];
    var def = GENETIC_CODES[id], map = {}, i = 0, a, b, c;
    for (a = 0; a < 4; a++)
      for (b = 0; b < 4; b++)
        for (c = 0; c < 4; c++)
          map[CODE_ORDER[a] + CODE_ORDER[b] + CODE_ORDER[c]] = def.aa[i++];
    CODE_CACHE[id] = {
      id: id, name: def.name, map: map,
      starts: def.starts, stops: def.stops
    };
    return CODE_CACHE[id];
  }

  function codeList() {
    return Object.keys(GENETIC_CODES).map(function (k) {
      return { id: Number(k), name: GENETIC_CODES[k].name };
    }).sort(function (a, b) { return a.id - b.id; });
  }

  // Table 1 stays available under the old names so nothing that already
  // depends on them has to change.
  var CODON_TABLE = codeTable(DEFAULT_CODE).map;
  var STOP_CODONS = GENETIC_CODES[DEFAULT_CODE].stops;
  var START_CODON = "ATG";

  /* IUPAC nucleotide codes: which concrete bases each one stands for. */
  var IUPAC = {
    A: "A", C: "C", G: "G", T: "T", U: "T",
    R: "AG", Y: "CT", S: "CG", W: "AT", K: "GT", M: "AC",
    B: "CGT", D: "AGT", H: "ACT", V: "ACG", N: "ACGT"
  };

  var COMPLEMENT = {
    A: "T", C: "G", G: "C", T: "A", U: "A",
    R: "Y", Y: "R", S: "S", W: "W", K: "M", M: "K",
    B: "V", V: "B", D: "H", H: "D", N: "N"
  };

  /* Average molecular weights. DNA: anhydrous ssDNA with a free 5'-OH, the
     formula oligo suppliers publish. Protein: average residue masses plus one
     water for the free ends. Both are printed in the page next to the number
     so a reader can check them rather than take them on trust. */
  var DNA_MW = { A: 313.21, T: 304.20, C: 289.18, G: 329.21 };
  var DNA_MW_OFFSET = -61.96;

  var AA_MW = {
    A: 71.0788, R: 156.1875, N: 114.1038, D: 115.0886, C: 103.1388,
    E: 129.1155, Q: 128.1307, G: 57.0519, H: 137.1411, I: 113.1594,
    L: 113.1594, K: 128.1741, M: 131.1926, F: 147.1766, P: 97.1167,
    S: 87.0782, T: 101.1051, W: 186.2132, Y: 163.1760, V: 99.1326
  };
  var WATER_MW = 18.01524;

  /* ------------------------------------------------------------- parsing */

  /* Accepts raw sequence or FASTA, with or without line numbers, spaces and
     digits — the three things people paste most often and that break naive
     parsers. Anything left over that is not a IUPAC code is reported rather
     than silently dropped, because a silent drop shifts the reading frame. */
  /* Split on FASTA headers. Records are kept apart rather than concatenated:
     welding two sequences together invents codons across the join and
     reports ORFs that exist in neither of them. */
  function splitRecords(text) {
    var lines = String(text == null ? "" : text).split(/\r?\n/);
    var recs = [];
    var cur = null;
    lines.forEach(function (line) {
      var t = line.trim();
      if (t.charAt(0) === ">" || t.charAt(0) === ";") {
        cur = { header: t.slice(1).trim(), body: [] };
        recs.push(cur);
      } else {
        if (!cur) { cur = { header: "", body: [] }; recs.push(cur); }
        cur.body.push(line);
      }
    });
    // A header with nothing under it is not a record.
    recs = recs.filter(function (r) { return /\S/.test(r.body.join("")); });
    return recs;
  }

  function parseInput(text, index) {
    var recs = splitRecords(text);
    var which = Math.max(0, Math.min(recs.length - 1, index || 0));
    var rec = recs[which] || { header: "", body: [] };
    var body = rec.body;
    var headers = rec.header ? [rec.header] : [];

    var joined = body.join("");
    var stripped = joined.replace(/[\s\d]/g, "");       // whitespace, line numbers
    var upper = stripped.toUpperCase();

    var clean = "";
    var invalid = {};
    for (var i = 0; i < upper.length; i++) {
      var ch = upper.charAt(i);
      if (IUPAC[ch]) clean += ch;
      else invalid[ch] = (invalid[ch] || 0) + 1;
    }

    var hasU = clean.indexOf("U") !== -1;
    var hasT = clean.indexOf("T") !== -1;

    return {
      header: headers.length ? headers[0] : "",
      headerCount: headers.length,
      recordCount: recs.length,
      recordIndex: which,
      records: recs.map(function (r, i) {
        return { index: i, header: r.header || "record " + (i + 1) };
      }),
      /* Raw is what was pasted for this record, parsed is what survived
         cleaning. Showing both means a reader can see at a glance that
         characters went missing, instead of trusting a single number. */
      rawLength: joined.replace(/\s/g, "").length,
      parsedLength: clean.length,
      sequence: clean,                 // as typed, U kept
      dna: clean.replace(/U/g, "T"),   // canonical DNA form used for analysis
      isRNA: hasU && !hasT,
      mixedTU: hasU && hasT,
      invalid: invalid,
      invalidCount: Object.keys(invalid).reduce(function (n, k) { return n + invalid[k]; }, 0)
    };
  }

  /* --------------------------------------------------------- composition */

  function composition(dna) {
    var counts = { A: 0, C: 0, G: 0, T: 0, ambiguous: 0 };
    var ambiguousBreakdown = {};
    for (var i = 0; i < dna.length; i++) {
      var ch = dna.charAt(i);
      if (ch === "A" || ch === "C" || ch === "G" || ch === "T") counts[ch]++;
      else {
        counts.ambiguous++;
        ambiguousBreakdown[ch] = (ambiguousBreakdown[ch] || 0) + 1;
      }
    }
    counts.ambiguousBreakdown = ambiguousBreakdown;
    counts.length = dna.length;
    counts.unambiguous = counts.A + counts.C + counts.G + counts.T;
    return counts;
  }

  /* GC is reported over unambiguous bases only. Counting N in the denominator
     would quietly drag the percentage down and make two sequences that differ
     only in how much is masked look biologically different. */
  function gcContent(dna) {
    var c = composition(dna);
    if (!c.unambiguous) return null;
    return (c.G + c.C) / c.unambiguous * 100;
  }

  function gcSkew(dna) {
    var c = composition(dna);
    if (c.G + c.C === 0) return null;
    return (c.G - c.C) / (c.G + c.C);
  }

  function atSkew(dna) {
    var c = composition(dna);
    if (c.A + c.T === 0) return null;
    return (c.A - c.T) / (c.A + c.T);
  }

  /* ------------------------------------------------------- strand, frames */

  function complement(seq) {
    var out = "";
    for (var i = 0; i < seq.length; i++) out += COMPLEMENT[seq.charAt(i)] || "N";
    return out;
  }

  function reverseComplement(seq) {
    var out = "";
    for (var i = seq.length - 1; i >= 0; i--) out += COMPLEMENT[seq.charAt(i)] || "N";
    return out;
  }

  function transcribe(dna) {
    return dna.replace(/T/g, "U");
  }

  /* An ambiguous codon is translated only when every base it could stand for
     gives the same amino acid — GGN is unambiguously glycine, NNN is not
     anything. Otherwise X, rather than a guess. */
  function translateCodon(codon, codeId) {
    var TBL = codeTable(codeId === undefined ? DEFAULT_CODE : codeId).map;
    if (TBL[codon]) return TBL[codon];
    var sets = [];
    for (var i = 0; i < 3; i++) {
      var opts = IUPAC[codon.charAt(i)];
      if (!opts) return "X";
      sets.push(opts);
    }
    var seen = null;
    for (var a = 0; a < sets[0].length; a++) {
      for (var b = 0; b < sets[1].length; b++) {
        for (var c = 0; c < sets[2].length; c++) {
          var aa = TBL[sets[0][a] + sets[1][b] + sets[2][c]];
          if (seen === null) seen = aa;
          else if (seen !== aa) return "X";
        }
      }
    }
    return seen === null ? "X" : seen;
  }

  function translate(dna, opts) {
    opts = opts || {};
    var code = opts.code === undefined ? DEFAULT_CODE : opts.code;
    var protein = "";
    for (var i = 0; i + 3 <= dna.length; i += 3) {
      var aa = translateCodon(dna.substr(i, 3), code);
      if (aa === "*" && opts.toStop) break;
      protein += aa;
    }
    return protein;
  }

  /* Six frames: +1..+3 read along the sequence, -1..-3 along its reverse
     complement. The offset is the number of bases skipped at the 5' end. */
  function sixFrames(dna, codeId) {
    var rc = reverseComplement(dna);
    var frames = [], o = { code: codeId === undefined ? DEFAULT_CODE : codeId };
    for (var f = 0; f < 3; f++) {
      frames.push({ name: "+" + (f + 1), strand: "+", offset: f, protein: translate(dna.slice(f), o) });
    }
    for (var r = 0; r < 3; r++) {
      frames.push({ name: "-" + (r + 1), strand: "-", offset: r, protein: translate(rc.slice(r), o) });
    }
    return frames;
  }

  /* ---------------------------------------------------------------- ORFs */

  function isStop(codon, codeId) {
    return codeTable(codeId === undefined ? DEFAULT_CODE : codeId).stops.indexOf(codon) !== -1;
  }

  /* Walks each frame and takes, between one stop and the next, the stretch
     that begins at the first ATG. Coordinates come back 1-based and always on
     the forward strand, so a reverse-strand hit can be looked up directly in
     the sequence the user pasted. */
  /* Open reading frames in all six frames.

     Conventions, stated because they differ between tools:
       - Coordinates are 1-based, inclusive, and always on the strand that
         was pasted. dna.slice(start-1, end) returns that span; for a minus
         strand ORF the coding sequence is its reverse complement. So:
           strand "+"  ->  nt === dna.slice(start-1, end)
           strand "-"  ->  nt === reverseComplement(dna.slice(start-1, end))
       - The stop codon IS inside the nucleotide span, and is NOT counted in
         the amino acid length. So ntLength === aaLength * 3 + 3 for an ORF
         that terminates, and aaLength * 3 for one that runs off the end.
       - An ORF here is a candidate: a stretch of sequence that could encode
         a protein. It is not an annotated CDS and not evidence of a gene.

     opts: { minAa, code, mode: "start-stop" | "stop-stop", altStarts,
             allowPartial } */
  function findORFs(dna, opts) {
    if (typeof opts === "number") opts = { minAa: opts };
    opts = opts || {};
    var minAa = typeof opts.minAa === "number" ? opts.minAa : 30;
    var codeId = opts.code === undefined ? DEFAULT_CODE : opts.code;
    var code = codeTable(codeId);
    var mode = opts.mode === "stop-stop" ? "stop-stop" : "start-stop";
    var altStarts = !!opts.altStarts;
    var allowPartial = opts.allowPartial !== false;
    var starts = altStarts ? code.starts : ["ATG"];
    var L = dna.length;
    var rc = reverseComplement(dna);
    var orfs = [];

    [{ seq: dna, strand: "+" }, { seq: rc, strand: "-" }].forEach(function (src) {
      for (var f = 0; f < 3; f++) {
        var open = -1, startCodon = null;
        for (var i = f; i + 3 <= src.seq.length; i += 3) {
          var codon = src.seq.substr(i, 3);
          if (open === -1) {
            if (mode === "stop-stop") {
              if (!isStop(codon, codeId)) { open = i; startCodon = codon; }
            } else if (starts.indexOf(codon) !== -1) {
              open = i; startCodon = codon;
            }
          } else if (isStop(codon, codeId)) {
            push(src, f, open, i + 2, true, startCodon);
            open = -1; startCodon = null;
            // in stop-to-stop the next stretch begins after this stop
          }
        }
        if (open !== -1 && allowPartial) {
          var lastFull = open + Math.floor((src.seq.length - open) / 3) * 3 - 1;
          push(src, f, open, lastFull, false, startCodon);
        }
      }
    });

    function push(src, frame, startIdx, endIdx, hasStop, startCodon) {
      var nt = src.seq.slice(startIdx, endIdx + 1);
      var protein = translate(nt, { toStop: true, code: codeId });
      if (protein.length < minAa) return;
      var start1, end1;
      if (src.strand === "+") {
        start1 = startIdx + 1;
        end1 = endIdx + 1;
      } else {
        // rc index i is forward index L-1-i, so the span flips end for end
        start1 = L - endIdx;
        end1 = L - startIdx;
      }
      orfs.push({
        strand: src.strand,
        frame: (src.strand === "+" ? "+" : "-") + (frame + 1),
        start: start1,
        end: end1,
        ntLength: nt.length,
        aaLength: protein.length,
        hasStop: hasStop,
        partial: !hasStop,
        startCodon: startCodon,
        canonicalStart: startCodon === "ATG",
        code: codeId,
        mode: mode,
        nt: nt,
        protein: protein
      });
    }

    orfs.sort(function (a, b) {
      return b.aaLength - a.aaLength || a.start - b.start;
    });
    return orfs;
  }


  /* --------------------------------------------------------- codon usage */

  /* Codon usage with relative synonymous codon usage.

     RSCU = observed count / expected count under equal usage within the
     amino acid's synonymous family, i.e. observed / (family total / family
     size). RSCU of 1 means the codon is used exactly as often as its
     synonyms; above 1 means preferred. It is a within-family measure, so it
     needs no reference table and says nothing about any particular species.

     This is deliberately NOT a codon adaptation index: CAI requires a
     reference usage table from a compatible organism, which the page has no
     way to know. */
  function codonUsage(cds, opts) {
    opts = opts || {};
    var codeId = opts.code === undefined ? DEFAULT_CODE : opts.code;
    var counts = {}, total = 0, incomplete = 0, unresolved = 0;
    for (var i = 0; i < cds.length; i += 3) {
      var codon = cds.substr(i, 3);
      if (codon.length < 3) { incomplete += codon.length; break; }
      counts[codon] = (counts[codon] || 0) + 1;
      total++;
    }

    // group by the amino acid each codon encodes under the chosen table
    var families = {};
    Object.keys(counts).forEach(function (codon) {
      var aa = translateCodon(codon, codeId);
      if (aa === "X") unresolved += counts[codon];
      if (!families[aa]) families[aa] = { total: 0, codons: [] };
      families[aa].total += counts[codon];
      families[aa].codons.push(codon);
    });

    /* Family size is the number of synonymous codons in the genetic code,
       not the number seen here: a codon absent from this sequence still
       counts towards what equal usage would mean. */
    var tbl = codeTable(codeId).map, famSize = {};
    Object.keys(tbl).forEach(function (c) {
      famSize[tbl[c]] = (famSize[tbl[c]] || 0) + 1;
    });

    var rows = Object.keys(counts).map(function (codon) {
      var aa = translateCodon(codon, codeId);
      var fam = families[aa];
      var size = famSize[aa] || fam.codons.length;
      var expected = fam.total / size;
      return {
        codon: codon,
        aa: aa,
        isStop: codeTable(codeId).stops.indexOf(codon) !== -1,
        count: counts[codon],
        percent: total ? counts[codon] / total * 100 : 0,
        perThousand: total ? counts[codon] / total * 1000 : 0,
        familyTotal: fam.total,
        familySize: size,
        familyPercent: fam.total ? counts[codon] / fam.total * 100 : null,
        rscu: expected ? counts[codon] / expected : null
      };
    });
    rows.sort(function (a, b) {
      return a.aa === b.aa ? b.count - a.count : (a.aa < b.aa ? -1 : a.aa > b.aa ? 1 : 0);
    });
    return {
      total: total, rows: rows, code: codeId,
      incompleteBases: incomplete, unresolvedCodons: unresolved
    };
  }


  /* ------------------------------------------------- physical properties */

  /* Two published approximations, each used only in the range it was meant
     for. Both are estimates: they ignore salt and strand concentration, so
     the page says so rather than presenting a number as a measurement. */
  function meltingTemp(dna) {
    var c = composition(dna);
    if (!c.unambiguous) return null;
    var gc = c.G + c.C, at = c.A + c.T, n = c.unambiguous;
    if (n < 14) {
      return { celsius: 2 * at + 4 * gc, method: "Wallace rule", note: "for primers under 14 nt" };
    }
    return {
      celsius: 64.9 + 41 * (gc - 16.4) / n,
      method: "GC-based approximation",
      note: "for sequences of 14 nt and longer"
    };
  }

  function molecularWeightDNA(dna) {
    var c = composition(dna);
    if (c.ambiguous) return null;      // an N has no single mass
    if (!c.length) return null;
    return c.A * DNA_MW.A + c.T * DNA_MW.T + c.C * DNA_MW.C + c.G * DNA_MW.G + DNA_MW_OFFSET;
  }

  function molecularWeightProtein(protein) {
    var sum = 0;
    for (var i = 0; i < protein.length; i++) {
      var aa = protein.charAt(i);
      if (aa === "*") continue;
      if (!AA_MW[aa]) return null;     // X or an unknown residue
      sum += AA_MW[aa];
    }
    return protein.length ? sum + WATER_MW : null;
  }

  /* ------------------------------------------------------ sliding window */

  /* GC along the sequence, for the plot. Defaults scale with length so a
     200 bp insert and a 50 kb contig both give a readable number of points. */
  /* GC along the sequence. A window with no unambiguous bases has no GC
     content, so its point is dropped rather than plotted as zero: a run of
     Ns is not a GC-free region. A window longer than the sequence is
     clamped to it, and the clamp is reported rather than applied quietly. */
  function gcWindow(dna, window, step) {
    var L = dna.length;
    var requested = window || null;
    if (!window) window = Math.max(10, Math.min(500, Math.round(L / 20)));
    var clamped = false;
    if (window > L) { window = L; clamped = true; }
    if (window < 1) window = 1;
    if (!step) step = Math.max(1, Math.floor(window / 4));
    var points = [], skipped = 0;
    for (var i = 0; i + window <= L; i += step) {
      var gc = gcContent(dna.substr(i, window));
      if (gc === null) { skipped++; continue; }
      points.push({ position: i + Math.floor(window / 2) + 1, gc: gc });
    }
    return {
      window: window, step: step, points: points,
      requested: requested, clamped: clamped, skipped: skipped
    };
  }

  /* ---------------------------------------------------------------- misc */

  function toFasta(header, seq, width) {
    width = width || 60;
    var out = ">" + (header || "sequence") + "\n";
    for (var i = 0; i < seq.length; i += width) out += seq.substr(i, width) + "\n";
    return out;
  }

  return {
    CODON_TABLE: CODON_TABLE,
    GENETIC_CODES: GENETIC_CODES,
    codeTable: codeTable,
    codeList: codeList,
    DEFAULT_CODE: DEFAULT_CODE,
    STOP_CODONS: STOP_CODONS,
    IUPAC: IUPAC,
    parseInput: parseInput,
    splitRecords: splitRecords,
    composition: composition,
    gcContent: gcContent,
    gcSkew: gcSkew,
    atSkew: atSkew,
    complement: complement,
    reverseComplement: reverseComplement,
    transcribe: transcribe,
    translateCodon: translateCodon,
    translate: translate,
    sixFrames: sixFrames,
    findORFs: findORFs,
    codonUsage: codonUsage,
    meltingTemp: meltingTemp,
    molecularWeightDNA: molecularWeightDNA,
    molecularWeightProtein: molecularWeightProtein,
    gcWindow: gcWindow,
    toFasta: toFasta
  };
});
