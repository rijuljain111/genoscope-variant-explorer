export type ClinicalCategory =
  | "Pathogenic"
  | "Risk Factor"
  | "Benign"
  | "Uncertain";

export interface VariantDatabaseRecord {
  rsid: string;
  geneSymbol: string;
  chromosome: string;
  position: string;
  alleles: string;
  ancestralAllele: string;
  mostSevereConsequence: string;
  clinicalSignificance: string;
  clinicalCategory: ClinicalCategory;
  linkedConditions: string[];
  caddScore: string;
  siftPrediction: string;
  polyphenPrediction: string;
  sourcesUsed: string[];
}

export interface VariantAiExplanation {
  plainTitle: string;
  geneRole: string;
  whatMutationDoes: string;
  riskAndTraitsSummary: string;
  caveats: string;
}

export interface VariantResponse {
  record: VariantDatabaseRecord;
  aiExplanation: VariantAiExplanation | null;
  aiNote?: string;
}

export interface CodonDiff {
  codonIndex: number;
  wtCodon: string;
  mutCodon: string;
  wtAa: string;
  mutAa: string;
  wtProperty: string;
  mutProperty: string;
  changed: boolean;
}

export interface SequenceDiffResult {
  wildTypeDna: string;
  mutantDna: string;
  wildTypeMrna: string;
  mutantMrna: string;
  wildTypeProtein: string;
  mutantProtein: string;
  wtGcPercent: number;
  mutGcPercent: number;
  mutationType:
    | "No Mutation"
    | "Silent (Synonymous)"
    | "Missense"
    | "Nonsense (Premature Stop)"
    | "Frameshift (Indel)";
  baseChangesCount: number;
  codonDiffs: CodonDiff[];
  aiSummary?: string;
}
