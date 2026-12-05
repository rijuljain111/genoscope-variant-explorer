import "server-only";
import type { CodonDiff, SequenceDiffResult } from "@/types/genomics";

const CODON_TABLE: Record<string, string> = {
  UUU: "F", UUC: "F", UUA: "L", UUG: "L",
  CUU: "L", CUC: "L", CUA: "L", CUG: "L",
  AUU: "I", AUC: "I", AUA: "I", AUG: "M",
  GUU: "V", GUC: "V", GUA: "V", GUG: "V",
  UCU: "S", UCC: "S", UCA: "S", UCG: "S",
  CCU: "P", CCC: "P", CCA: "P", CCG: "P",
  ACU: "T", ACC: "T", ACA: "T", ACG: "T",
  GCU: "A", GCC: "A", GCA: "A", GCG: "A",
  UAU: "Y", UAC: "Y", UAA: "*", UAG: "*",
  CAU: "H", CAC: "H", CAA: "Q", CAG: "Q",
  AAU: "N", AAC: "N", AAA: "K", AAG: "K",
  GAU: "D", GAC: "D", GAA: "E", GAG: "E",
  UGU: "C", UGC: "C", UGA: "*", UGG: "W",
  CGU: "R", CGC: "R", CGA: "R", CGG: "R",
  AGU: "S", AGC: "S", AGA: "R", AGG: "R",
  GGU: "G", GGC: "G", GGA: "G", GGG: "G",
};

const AA_PROPERTIES: Record<string, string> = {
  A: "Hydrophobic", V: "Hydrophobic", I: "Hydrophobic", L: "Hydrophobic",
  M: "Hydrophobic", F: "Hydrophobic", Y: "Polar", W: "Hydrophobic",
  P: "Special (Rigid)", G: "Special (Flexible)", C: "Special (Disulfide)",
  S: "Polar", T: "Polar", N: "Polar", Q: "Polar",
  K: "Positive (+)", R: "Positive (+)", H: "Positive (+)",
  D: "Negative (-)", E: "Negative (-)",
  "*": "Stop Codon",
};

export function sanitizeDna(raw: string): string {
  return raw.toUpperCase().replace(/[^ATGC]/g, "");
}

function calcGcPercent(dna: string): number {
  if (!dna.length) return 0;
  const gc = (dna.match(/[GC]/g) ?? []).length;
  return Math.round((gc / dna.length) * 1000) / 10;
}

function transcribeToMrna(dna: string): string {
  return dna.replace(/T/g, "U");
}

function translateMrna(mrna: string): string {
  let aa = "";
  for (let i = 0; i + 2 < mrna.length; i += 3) {
    const codon = mrna.slice(i, i + 3);
    aa += CODON_TABLE[codon] ?? "X";
  }
  return aa;
}

/**
 * Pure server-side sequence analysis engine comparing wild-type vs mutant DNA.
 */
export function analyzeSequencePair(
  rawWildType: string,
  rawMutant: string
): SequenceDiffResult {
  const wildTypeDna = sanitizeDna(rawWildType);
  const mutantDna = sanitizeDna(rawMutant);

  if (wildTypeDna.length < 3 || mutantDna.length < 3) {
    throw new Error(
      "Both Wild-Type and Mutant DNA sequences must contain at least 3 valid bases (A, T, G, C)."
    );
  }

  const wildTypeMrna = transcribeToMrna(wildTypeDna);
  const mutantMrna = transcribeToMrna(mutantDna);
  const wildTypeProtein = translateMrna(wildTypeMrna);
  const mutantProtein = translateMrna(mutantMrna);

  const maxLen = Math.max(wildTypeDna.length, mutantDna.length);
  let baseChangesCount = 0;
  for (let i = 0; i < maxLen; i++) {
    if (wildTypeDna[i] !== mutantDna[i]) baseChangesCount++;
  }

  const maxCodons = Math.max(
    Math.floor(wildTypeMrna.length / 3),
    Math.floor(mutantMrna.length / 3)
  );
  const codonDiffs: CodonDiff[] = [];
  let hasAaChange = false;
  let hasPrematureStop = false;

  for (let c = 0; c < maxCodons; c++) {
    const wtCodon = wildTypeMrna.slice(c * 3, c * 3 + 3) || "---";
    const mutCodon = mutantMrna.slice(c * 3, c * 3 + 3) || "---";
    const wtAa = wtCodon.length === 3 ? CODON_TABLE[wtCodon] ?? "X" : "-";
    const mutAa = mutCodon.length === 3 ? CODON_TABLE[mutCodon] ?? "X" : "-";
    const changed = wtCodon !== mutCodon;

    if (wtAa !== mutAa) {
      hasAaChange = true;
      if (mutAa === "*" && wtAa !== "*") {
        hasPrematureStop = true;
      }
    }

    codonDiffs.push({
      codonIndex: c + 1,
      wtCodon,
      mutCodon,
      wtAa,
      mutAa,
      wtProperty: AA_PROPERTIES[wtAa] ?? "Unknown",
      mutProperty: AA_PROPERTIES[mutAa] ?? "Unknown",
      changed,
    });
  }

  let mutationType: SequenceDiffResult["mutationType"] = "No Mutation";
  if (wildTypeDna.length !== mutantDna.length) {
    mutationType =
      Math.abs(wildTypeDna.length - mutantDna.length) % 3 !== 0
        ? "Frameshift (Indel)"
        : "Missense";
  } else if (baseChangesCount === 0) {
    mutationType = "No Mutation";
  } else if (hasPrematureStop) {
    mutationType = "Nonsense (Premature Stop)";
  } else if (hasAaChange) {
    mutationType = "Missense";
  } else {
    mutationType = "Silent (Synonymous)";
  }

  return {
    wildTypeDna,
    mutantDna,
    wildTypeMrna,
    mutantMrna,
    wildTypeProtein,
    mutantProtein,
    wtGcPercent: calcGcPercent(wildTypeDna),
    mutGcPercent: calcGcPercent(mutantDna),
    mutationType,
    baseChangesCount,
    codonDiffs,
  };
}
