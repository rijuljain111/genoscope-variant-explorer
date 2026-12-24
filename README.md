# GenoScope — DNA Mutation & Genetic Variant Explorer

[![Live App](https://img.shields.io/badge/Live%20Demo-genoscope--variant--explorer.vercel.app-14b8a6?style=for-the-badge&logo=vercel&logoColor=white)](https://genoscope-variant-explorer.vercel.app)

> **Live App:** [https://genoscope-variant-explorer.vercel.app](https://genoscope-variant-explorer.vercel.app)

**GenoScope** is a bioinformatics exploration app that combines **live clinical variant annotation** (MyVariant.info / ClinVar + Ensembl REST APIs) with a **deterministic DNA → mRNA → Amino Acid mutation analyzer**, plus optional server-side Gemini plain-English summaries. Live genomic queries and sequence analysis work **100% without an API key**.

---

## Bioinformatics Theory & Algorithms

### 1. Live Clinical Variant Aggregation (`src/server/bioApis.ts`)
When you search a dbSNP identifier (e.g., `rs334`, `rs1801133`, `rs113488022`, `rs429358`) or free-text gene query, the backend queries two open biomedical APIs in parallel via `Promise.allSettled` (`8 s` timeout each):

1. **MyVariant.info v1:** `https://myvariant.info/v1/query?q=dbsnp.rsid:<rsid>&fields=clinvar,dbsnp,cadd,dbnsfp&size=1` (or free-text query when not an `rsID`).
2. **Ensembl REST API** (for `rsID` lookups): `https://rest.ensembl.org/variation/human/<rsid>?content-type=application/json`.

Annotations are merged with explicit precedence:
- **Gene symbol:** `clinvar.gene[0].symbol` → `dbsnp.gene[0].symbol` → `dbnsfp.genename[0]`.
- **In-silico deleteriousness scores:** **CADD Phred**, **SIFT** (`dbnsfp.sift.pred[0]`), and **PolyPhen-2 HDIV** (`dbnsfp.polyphen2.hdiv.pred[0]`).
- **Clinical conditions:** deduplicated ClinVar RCV condition names (excluding `"not specified"`, capped at 6).
- **Significance classifier (`classifyClinVar`):** prioritizes `"Pathogenic"` (when `"benign"` is absent), `"Risk Factor"` (`risk` / `association`), `"Benign"`, or `"Uncertain"`.
- **Coordinate note:** prefers `dbsnp.hg19.start` (GRCh37) and falls back to Ensembl `mappings[0].start` (typically GRCh38) without labeling the genome build.

### 2. Deterministic Central Dogma Engine (`src/server/bioinformatics.ts`)
Given a wild-type (reference) and mutant DNA strand (up to `3,000` raw characters each, sanitized to `[ATGC]`, minimum `3` valid bases):

- **GC Content:** $\text{GC\%} = \operatorname{round}\!\left(\frac{|\{b \in \{G,C\}\}|}{L} \times 1000\right) / 10$.
- **Transcription (5'→3' coding strand):** direct substitution `T → U`.
- **Translation:** standard 64-codon universal RNA genetic code (`UAA`, `UAG`, `UGA` → stop `*`).
- **Amino Acid Physicochemical Classification (`AA_PROPERTIES`):** groups residues into *Hydrophobic* (`A, V, I, L, M, F, W`), *Polar* (`Y, S, T, N, Q`), *Special — Rigid* (`P`), *Special — Flexible* (`G`), *Special — Disulfide* (`C`), *Positive* (`K, R, H`), *Negative* (`D, E`), and *Stop Codon* (`*`) so side-chain chemistry shifts (e.g., Sickle Cell `Glu → Val`, negative → hydrophobic) jump right out.

### 3. Mutation Classification Rules
Sequence diffing uses positional Hamming comparison up to `max(len(WT), len(Mut))` (no indel realignment) and evaluates codon-by-codon in strict priority order:
1. Length mismatch with $|\Delta L| \bmod 3 \neq 0$ → **Frameshift (Indel)**
2. Length mismatch with $|\Delta L| \bmod 3 = 0$ → **Missense** *(simplified label for in-frame indels)*
3. Zero base differences → **No Mutation**
4. Mutant introduces `*` where WT was not `*` → **Nonsense (Premature Stop)**
5. Any amino acid substitution → **Missense**
6. Base changes with identical protein sequence → **Silent (Synonymous)**

### 4. Built-In Presets & Optional Gemini Explanation
- **Variant presets:** `rs334` (*HBB* Sickle Cell), `rs1801133` (*MTHFR* C677T), `rs113488022` (*BRAF* V600E), `rs429358` (*APOE* ε4).
- **Sequence presets:** Sickle Cell Missense (`GAG → GTG`), Premature Stop (Nonsense), Silent Synonymous (`GGT → GGC`).
- **Gemini (optional):** when `GEMINI_API_KEY` is configured server-side (`server-only`), returns plain-English JSON summaries (`temperature: 0.2`, default `gemini-3.5-flash-lite`); DNA sequence calls send up to the first `6` changed codons.

---

## Tech Stack & API Routes

- **Framework:** Next.js `15` (App Router), React `19`, TypeScript `5.8`, Tailwind CSS, Lucide React
- **External Data (free, no key):** MyVariant.info v1 (ClinVar, dbSNP, CADD, dbNSFP) & Ensembl REST API
- **Rate Limit:** `25` requests / `60 s` per IP (in-memory sliding window per serverless instance)

| Route | Purpose |
| --- | --- |
| `POST /api/variant` | Parallel MyVariant + Ensembl lookup (`query ≤ 100 chars`) + optional Gemini summary |
| `POST /api/sequence` | DNA → mRNA → AA comparison (`≤ 3,000 chars` per strand) + optional Gemini codon explanation |

---

## Environment Variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | Optional | Enables plain-English AI variant/codon explanations (core lookups work without it) |
| `GEMINI_MODEL` | Optional | Overrides default model (`gemini-3.5-flash-lite`) |

---

## Run Locally

```bash
npm install
# Optional: copy .env.example to .env.local and add GEMINI_API_KEY
npm run dev
```

Build & lint: `npm run build && npm run start && npm run lint`.

---

## Caveats

Educational bioinformatics explorer only—not intended for clinical diagnosis. Positional diffing does not run sequence alignment on shifted indels, and `hg19` vs `GRCh38` coordinates depend on which upstream field is populated.

## Author

Built by **Rijul Jain** · Computer Science & Bioscience, Uka Tarsadia University, Bardoli  
Portfolio: [https://rijul-jain.vercel.app](https://rijul-jain.vercel.app)
