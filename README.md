# GenoScope — DNA Mutation & Genetic Variant Explorer

A full-stack **Bioinformatics & Computational Biology** web app built with **Next.js (App Router) + TypeScript + Tailwind CSS**, connecting live public genomic APIs with server-side Gemini explanations.

## Features
- **Live Variant Explorer (`/api/variant`):** Queries **MyVariant.info / ClinVar / dbSNP** and the **Ensembl REST API** (100% free, no key needed) for gene symbol, chromosome location, alleles, consequence, ClinVar clinical significance, linked traits, and CADD / SIFT / PolyPhen predictions.
- **DNA Sequence Mutator & Codon Diff (`/api/sequence`):** Compares Wild-Type vs. Mutant DNA sequences, computes GC content %, transcribes DNA &rarr; mRNA, translates mRNA &rarr; Amino Acids, highlights altered codons and amino-acid chemical property shifts, and classifies mutations (`Silent`, `Missense`, `Nonsense`, `Frameshift`).
- **Plain-English AI Breakdown:** Server-side Gemini summarizes genomic annotations for non-specialists while keeping `GEMINI_API_KEY` hidden.

## Run Locally
```powershell
copy .env.example .env.local
# Add your GEMINI_API_KEY inside .env.local

npm install
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

## Deploy to Vercel
1. Push `genoscope-variant-explorer` to GitHub.
2. Import into [vercel.com](https://vercel.com), add `GEMINI_API_KEY` in **Environment Variables**, and click **Deploy**.
