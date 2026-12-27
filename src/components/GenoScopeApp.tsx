"use client";

import React, { useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  Dna,
  FlaskConical,
  HelpCircle,
  Loader2,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type {
  ClinicalCategory,
  SequenceDiffResult,
  VariantResponse,
} from "@/types/genomics";

const VARIANT_PRESETS: Array<{ rsid: string; label: string }> = [
  { rsid: "rs334", label: "HBB Sickle Cell (rs334)" },
  { rsid: "rs1801133", label: "MTHFR C677T (rs1801133)" },
  { rsid: "rs113488022", label: "BRAF V600E (rs113488022)" },
  { rsid: "rs429358", label: "APOE e4 (rs429358)" },
];

const DNA_PRESETS: Array<{
  label: string;
  wildType: string;
  mutant: string;
}> = [
  {
    label: "Sickle Cell Missense (GAG→GTG)",
    wildType: "ATGGTGCACCTGACTCCTGAGGAGAAGTCTGCCGTTACT",
    mutant: "ATGGTGCACCTGACTCCTGTGGAGAAGTCTGCCGTTACT",
  },
  {
    label: "Premature Stop / Nonsense",
    wildType: "ATGGCTAGCCAGTTCGGAAAGTGA",
    mutant: "ATGGCTAGCTAGTTCGGAAAGTGA",
  },
  {
    label: "Silent Synonymous (GGT→GGC)",
    wildType: "ATGGCTGGTACCTTCGACTAG",
    mutant: "ATGGCTGGCACCTTCGACTAG",
  },
];

function getCategoryBadge(category: ClinicalCategory): string {
  switch (category) {
    case "Pathogenic":
      return "bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/40";
    case "Risk Factor":
      return "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/40";
    case "Benign":
      return "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/40";
    case "Uncertain":
      return "bg-slate-500/20 text-slate-300 ring-1 ring-slate-500/40";
  }
}

export default function GenoScopeApp() {
  const [activeTab, setActiveTab] = useState<"variant" | "sequence">("variant");

  // Variant Lookup State
  const [rsidQuery, setRsidQuery] = useState<string>("rs334");
  const [variantData, setVariantData] = useState<VariantResponse | null>(null);
  const [loadingVariant, setLoadingVariant] = useState<boolean>(false);

  // Sequence Mutator State
  const [wildTypeDna, setWildTypeDna] = useState<string>(
    DNA_PRESETS[0].wildType
  );
  const [mutantDna, setMutantDna] = useState<string>(DNA_PRESETS[0].mutant);
  const [seqResult, setSeqResult] = useState<SequenceDiffResult | null>(null);
  const [loadingSeq, setLoadingSeq] = useState<boolean>(false);

  const [error, setError] = useState<string | null>(null);

  async function handleVariantSearch(overrideQuery?: string) {
    const q = (overrideQuery ?? rsidQuery).trim();
    if (!q || loadingVariant) return;
    if (overrideQuery) setRsidQuery(overrideQuery);

    setError(null);
    setLoadingVariant(true);

    try {
      const res = await fetch("/api/variant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q }),
      });
      const data = (await res.json()) as VariantResponse & { error?: string };
      if (!res.ok || !data.record) {
        throw new Error(data.error || "Variant lookup failed.");
      }
      setVariantData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoadingVariant(false);
    }
  }

  async function handleSequenceCompare(wtOverride?: string, mutOverride?: string) {
    const wt = (wtOverride ?? wildTypeDna).trim();
    const mut = (mutOverride ?? mutantDna).trim();
    if (!wt || !mut || loadingSeq) return;

    setError(null);
    setLoadingSeq(true);

    try {
      const res = await fetch("/api/sequence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wildType: wt, mutant: mut }),
      });
      const data = (await res.json()) as {
        result?: SequenceDiffResult;
        error?: string;
      };
      if (!res.ok || !data.result) {
        throw new Error(data.error || "Sequence analysis failed.");
      }
      setSeqResult(data.result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoadingSeq(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-4 py-6 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="mb-6 flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-5 backdrop-blur sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/40">
            <Dna className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
              GenoScope
            </h1>
            <p className="flex items-center gap-1.5 text-xs text-slate-400 sm:text-sm">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Live Ensembl + ClinVar Variant Explorer &amp; Codon Diff Engine
            </p>
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950 p-1">
          <button
            type="button"
            onClick={() => {
              setActiveTab("variant");
              setError(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
              activeTab === "variant"
                ? "bg-emerald-500 text-slate-950 shadow"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Database className="h-4 w-4" />
            Variant Explorer
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab("sequence");
              setError(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
              activeTab === "sequence"
                ? "bg-emerald-500 text-slate-950 shadow"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <FlaskConical className="h-4 w-4" />
            DNA Codon Mutator
          </button>
        </div>
      </header>

      {error && (
        <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-xs font-semibold text-rose-300 hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* TAB 1: LIVE VARIANT EXPLORER */}
      {activeTab === "variant" && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleVariantSearch();
              }}
              className="flex flex-col gap-3 sm:flex-row"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
                <input
                  type="text"
                  value={rsidQuery}
                  onChange={(e) => setRsidQuery(e.target.value)}
                  placeholder="Enter variant rsID (e.g., rs334, rs1801133, rs113488022)..."
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loadingVariant || !rsidQuery.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
              >
                {loadingVariant ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                {loadingVariant ? "Querying Ensembl & ClinVar..." : "Analyze Variant"}
              </button>
            </form>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500">Try real variants:</span>
              {VARIANT_PRESETS.map((p) => (
                <button
                  key={p.rsid}
                  type="button"
                  onClick={() => void handleVariantSearch(p.rsid)}
                  className="rounded-full border border-slate-700 bg-slate-800/80 px-3 py-1 text-xs text-slate-300 transition hover:border-emerald-500/60 hover:text-white"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </section>

          {!variantData ? (
            <div className="flex min-h-[280px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center text-sm text-slate-500">
              <Dna className="mb-3 h-10 w-10 text-slate-600" />
              <p className="font-medium text-slate-300">
                Inspect any human genetic variant live
              </p>
              <p className="mt-1 max-w-md text-xs text-slate-500">
                Queries real annotations from{" "}
                <strong className="text-emerald-400">MyVariant / ClinVar</strong>{" "}
                and <strong className="text-emerald-400">Ensembl REST API</strong>,
                then translates the biology into plain English.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left: Live Genomic Annotation Card */}
              <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 lg:col-span-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                      Gene: {variantData.record.geneSymbol}
                    </span>
                    <h2 className="text-2xl font-bold text-white">
                      {variantData.record.rsid}
                    </h2>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${getCategoryBadge(
                      variantData.record.clinicalCategory
                    )}`}
                  >
                    {variantData.record.clinicalCategory === "Benign" ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : variantData.record.clinicalCategory === "Uncertain" ? (
                      <HelpCircle className="h-3.5 w-3.5" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5" />
                    )}
                    {variantData.record.clinicalCategory}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  {[
                    {
                      label: "Location",
                      val: `${variantData.record.chromosome}:${variantData.record.position}`,
                    },
                    { label: "Alleles", val: variantData.record.alleles },
                    {
                      label: "Consequence",
                      val: variantData.record.mostSevereConsequence,
                    },
                    {
                      label: "Ancestral Allele",
                      val: variantData.record.ancestralAllele,
                    },
                    {
                      label: "CADD Phred",
                      val: variantData.record.caddScore,
                    },
                    {
                      label: "SIFT / PolyPhen",
                      val: `${variantData.record.siftPrediction} / ${variantData.record.polyphenPrediction}`,
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl border border-slate-800 bg-slate-950/80 p-3"
                    >
                      <span className="block text-[11px] text-slate-500">
                        {item.label}
                      </span>
                      <span className="mt-0.5 block font-semibold text-slate-200 break-words">
                        {item.val}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-xs">
                  <span className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">
                    ClinVar Significance
                  </span>
                  <span className="text-slate-200">
                    {variantData.record.clinicalSignificance}
                  </span>
                </div>

                {variantData.record.linkedConditions.length > 0 && (
                  <div>
                    <span className="mb-2 block text-[11px] font-semibold uppercase text-slate-500">
                      Linked Traits &amp; Conditions
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {variantData.record.linkedConditions.map((c, i) => (
                        <span
                          key={i}
                          className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs text-slate-200"
                        >
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="text-[11px] text-slate-500">
                  Sources: {variantData.record.sourcesUsed.join(" • ")}
                </div>
              </div>

              {/* Right: Plain-Language AI Breakdown */}
              <div className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 lg:col-span-7">
                <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
                  <Activity className="h-4 w-4" />
                  Plain-English Biological Breakdown
                </h3>

                {variantData.aiNote && (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                    {variantData.aiNote}
                  </div>
                )}

                {variantData.aiExplanation ? (
                  <div className="space-y-3">
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
                      <h4 className="text-base font-bold text-white">
                        {variantData.aiExplanation.plainTitle}
                      </h4>
                    </div>

                    <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-4 text-sm">
                      <strong className="mb-1 block text-xs uppercase tracking-wider text-emerald-300">
                        What This Gene Normally Does
                      </strong>
                      <p className="leading-relaxed text-slate-300">
                        {variantData.aiExplanation.geneRole}
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-4 text-sm">
                      <strong className="mb-1 block text-xs uppercase tracking-wider text-cyan-300">
                        What This Mutation Changes
                      </strong>
                      <p className="leading-relaxed text-slate-300">
                        {variantData.aiExplanation.whatMutationDoes}
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-4 text-sm">
                      <strong className="mb-1 block text-xs uppercase tracking-wider text-amber-300">
                        Trait &amp; Clinical Meaning
                      </strong>
                      <p className="leading-relaxed text-slate-300">
                        {variantData.aiExplanation.riskAndTraitsSummary}
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3 text-xs text-slate-400">
                      <strong className="text-slate-300">Genetic Caveat: </strong>
                      {variantData.aiExplanation.caveats}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-500">
                    Live Ensembl &amp; ClinVar fields are shown on the left. Click
                    &ldquo;Add Gemini Key&rdquo; (bottom-right) with your own free
                    Google AI Studio key for AI plain-English interpretation.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: DNA SEQUENCE MUTATOR & CODON DIFF */}
      {activeTab === "sequence" && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-400">Load DNA Preset:</span>
              {DNA_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setWildTypeDna(p.wildType);
                    setMutantDna(p.mutant);
                    void handleSequenceCompare(p.wildType, p.mutant);
                  }}
                  className="rounded-full border border-slate-700 bg-slate-800 px-3 py-1 text-xs text-slate-300 transition hover:border-emerald-500/60 hover:text-white"
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Wild-Type (Reference) DNA (5&apos; → 3&apos;)
                </label>
                <textarea
                  value={wildTypeDna}
                  onChange={(e) => setWildTypeDna(e.target.value)}
                  rows={3}
                  maxLength={3000}
                  className="w-full resize-none rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-emerald-300 focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Mutated DNA Sequence (5&apos; → 3&apos;)
                </label>
                <textarea
                  value={mutantDna}
                  onChange={(e) => setMutantDna(e.target.value)}
                  rows={3}
                  maxLength={3000}
                  className="w-full resize-none rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-amber-300 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={loadingSeq}
              onClick={() => void handleSequenceCompare()}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {loadingSeq ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FlaskConical className="h-4 w-4" />
              )}
              Transcribe, Translate &amp; Compare
            </button>
          </section>

          {seqResult && (
            <section className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
              {/* Summary Metrics */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                  <span className="text-[11px] text-slate-500">
                    Mutation Class
                  </span>
                  <strong className="mt-0.5 block text-sm text-amber-300">
                    {seqResult.mutationType}
                  </strong>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                  <span className="text-[11px] text-slate-500">
                    Base Differences
                  </span>
                  <strong className="mt-0.5 block text-sm text-white">
                    {seqResult.baseChangesCount} nt
                  </strong>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                  <span className="text-[11px] text-slate-500">
                    GC Content (WT → Mut)
                  </span>
                  <strong className="mt-0.5 block text-sm text-emerald-300">
                    {seqResult.wtGcPercent}% → {seqResult.mutGcPercent}%
                  </strong>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                  <span className="text-[11px] text-slate-500">
                    Translated Protein
                  </span>
                  <strong className="mt-0.5 block truncate font-mono text-xs text-cyan-300">
                    {seqResult.mutantProtein}
                  </strong>
                </div>
              </div>

              {seqResult.aiSummary && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-100">
                  <strong className="mr-1.5 text-emerald-300">
                    AI Impact Analysis:
                  </strong>
                  {seqResult.aiSummary}
                </div>
              )}

              {/* Codon-by-Codon Visual Grid */}
              <div>
                <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Codon-by-Codon Translation Diff
                </h3>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-6">
                  {seqResult.codonDiffs.map((c) => (
                    <div
                      key={c.codonIndex}
                      className={`rounded-xl border p-2.5 font-mono text-xs ${
                        c.changed
                          ? "border-rose-500/50 bg-rose-500/10"
                          : "border-slate-800 bg-slate-950/70"
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-between text-[10px] text-slate-500">
                        <span>Codon #{c.codonIndex}</span>
                        {c.changed && (
                          <span className="font-sans font-bold text-rose-400">
                            MUT
                          </span>
                        )}
                      </div>
                      <div className="text-slate-300">
                        {c.wtCodon} ({c.wtAa})
                      </div>
                      <div
                        className={
                          c.changed ? "font-bold text-amber-300" : "text-slate-500"
                        }
                      >
                        → {c.mutCodon} ({c.mutAa})
                      </div>
                      {c.changed && (
                        <div className="mt-1 font-sans text-[10px] text-rose-200">
                          {c.wtProperty} → {c.mutProperty}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
