# Danny Muzata — Academic Website

This repository contains the source code for my personal academic website:

**Website:** https://danmuzata.github.io

I am a **Biomedical Data Scientist** working in computational and evolutionary biology
at **BITS Pilani, Hyderabad Campus**, India — split across the **Chowdhury Lab**
(Dept. of Biological Sciences, Evolutionary Systems Biophysics) and the
**Upadhyay Lab** (Dept. of CSIS, ML/AI for Computational Biology).

My research has evolved from molecular epidemiology and phylogenetic analysis of
pathogens toward protein evolution, structural biology, and antimicrobial resistance —
combining sequence analysis, molecular modelling, molecular dynamics, biological network
analysis, graph-based machine learning, and reinforcement learning.

## Featured Research

* **PfDHFR Fitness Landscape** — epistatic network constraints shaping predictable
  antifolate resistance in *Plasmodium falciparum* dihydrofolate reductase
  (Research Square preprint 2026; under review at *npj Antimicrobials and Resistance*)
* **DHPS Evolvability** — a novel evolutionarily critical substructure in dihydropteroate
  synthase (Int. J. Biological Macromolecules, 2025)
* **MUC1-C/ED ADC Design** — structural insight into MUC1-C/ED mutations for
  antibody-drug conjugate design (Biochem. Biophys. Res. Commun., 2025)
* **RL for Adaptive Evolution** — reinforcement learning for adaptive mutational
  pathway modelling (ongoing)
* **GNNs for Protein–Ligand Binding** — graph neural networks for interaction
  prediction (ongoing)

## Website Contents

The website includes:

* Research profile and biography
* Publications and research contributions
* Featured research projects
* Research experience and teaching
* Research laboratories
* Technical skills
* Education, fellowships, and awards
* Contact information

## ESB Lab HPC Compute Guide (`/hpc/`)

A guide to the **Sharanga** cluster at BITS Pilani, Hyderabad, written for students
joining the Chowdhury Lab. Live at https://danmuzata.github.io/hpc/ and featured at
the top of the Resources page.

The 11 guide pages plus `404.html` and `assets/search-data.js` are **generated** — do
not hand-edit files in `hpc/`, they are overwritten. Page content and navigation live
in `scripts/hpc/build.py`; styling and behaviour are the static
`hpc/assets/style.css` and `hpc/assets/app.js`.

```bash
python3 scripts/hpc/build.py    # regenerate hpc/
python3 scripts/hpc/check.py    # 50 behaviour checks, 12 pages, Bash syntax (needs node)
python3 scripts/build_search_index.py   # re-index for site-wide search
```

`check.py` writes throwaway fixtures to `artifacts/`, which is gitignored.

**Credentials are never published here.** The guide does not distribute keys — it
teaches members to generate their own and have the public half enrolled. `.gitignore`
blocks `*.ppk`, `*.pem`, `*.key` and `access_keys*`; source PDFs and key files stay
outside this repository.

## Technologies Used

* HTML5
* CSS3
* JavaScript
* GitHub Pages

## Contact

For research collaboration or academic enquiries, please visit the contact section
of the website.

---

© Danny Muzata. All rights reserved.
