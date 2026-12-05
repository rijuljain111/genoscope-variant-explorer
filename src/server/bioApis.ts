import "server-only";
import type {
  ClinicalCategory,
  VariantDatabaseRecord,
} from "@/types/genomics";

function asArray<T>(val: T | T[] | undefined): T[] {
  if (!val) return [];
  return Array.isArray(val) ? val : [val];
}

function classifyClinVar(text: string): ClinicalCategory {
  const lower = text.toLowerCase();
  if (lower.includes("pathogenic") && !lower.includes("benign")) {
    return "Pathogenic";
  }
  if (lower.includes("risk") || lower.includes("association")) {
    return "Risk Factor";
  }
  if (lower.includes("benign")) {
    return "Benign";
  }
  return "Uncertain";
}

interface MyVariantHit {
  _id?: string;
  clinvar?: {
    gene?: { symbol?: string } | Array<{ symbol?: string }>;
    rcv?:
      | {
          clinical_significance?: string;
          conditions?: { name?: string } | Array<{ name?: string }>;
        }
      | Array<{
          clinical_significance?: string;
          conditions?: { name?: string } | Array<{ name?: string }>;
        }>;
  };
  dbsnp?: {
    chrom?: string;
    hg19?: { start?: number };
    gene?: { symbol?: string } | Array<{ symbol?: string }>;
    ref?: string;
    alt?: string | string[];
  };
  cadd?: {
    phred?: number;
    gene?: { genename?: string } | Array<{ genename?: string }>;
  };
  dbnsfp?: {
    genename?: string | string[];
    sift?: { pred?: string | string[] };
    polyphen2?: { hdiv?: { pred?: string | string[] } };
  };
}

interface EnsemblVariation {
  name?: string;
  ancestral_allele?: string;
  most_severe_consequence?: string;
  clinical_significance?: string[];
  mappings?: Array<{
    seq_region_name?: string;
    start?: number;
    allele_string?: string;
  }>;
}

/**
 * Queries real public bioinformatics APIs (MyVariant.info/ClinVar + Ensembl REST API).
 * No API key is needed for either database.
 */
export async function fetchLiveVariantData(
  rawQuery: string
): Promise<VariantDatabaseRecord> {
  const query = rawQuery.trim();
  const isRsId = /^rs\d+$/i.test(query);

  const myVariantUrl = isRsId
    ? `https://myvariant.info/v1/query?q=dbsnp.rsid:${encodeURIComponent(
        query.toLowerCase()
      )}&fields=clinvar,dbsnp,cadd,dbnsfp&size=1`
    : `https://myvariant.info/v1/query?q=${encodeURIComponent(
        query
      )}&fields=clinvar,dbsnp,cadd,dbnsfp&size=1`;

  const ensemblUrl = isRsId
    ? `https://rest.ensembl.org/variation/human/${encodeURIComponent(
        query.toLowerCase()
      )}?content-type=application/json`
    : null;

  const [mvRes, ensRes] = await Promise.allSettled([
    fetch(myVariantUrl, { signal: AbortSignal.timeout(8000) }),
    ensemblUrl
      ? fetch(ensemblUrl, {
          headers: { Accept: "application/json" },
          signal: AbortSignal.timeout(8000),
        })
      : Promise.resolve(null),
  ]);

  let hit: MyVariantHit | undefined;
  const sourcesUsed: string[] = [];

  if (mvRes.status === "fulfilled" && mvRes.value.ok) {
    const mvData = (await mvRes.value.json()) as { hits?: MyVariantHit[] };
    hit = mvData.hits?.[0];
    if (hit) sourcesUsed.push("MyVariant.info / ClinVar / dbSNP");
  }

  let ens: EnsemblVariation | null = null;
  if (ensRes.status === "fulfilled" && ensRes.value && ensRes.value.ok) {
    ens = (await ensRes.value.json()) as EnsemblVariation;
    if (ens?.name) sourcesUsed.push("Ensembl REST API");
  }

  if (!hit && !ens) {
    throw new Error(
      `No variant record found for "${query}". Try a standard rsID like rs1801133, rs429358, rs334, or rs113488022.`
    );
  }

  // Extract gene symbol safely
  const clinvarGenes = asArray(hit?.clinvar?.gene);
  const dbsnpGenes = asArray(hit?.dbsnp?.gene);
  const dbnsfpGenes = asArray(hit?.dbnsfp?.genename);
  const geneSymbol =
    clinvarGenes[0]?.symbol ||
    dbsnpGenes[0]?.symbol ||
    dbnsfpGenes[0] ||
    "Unknown";

  // Extract ClinVar significance & traits
  const rcvs = asArray(hit?.clinvar?.rcv);
  const clinvarSigs = rcvs
    .map((r) => r.clinical_significance)
    .filter((s): s is string => Boolean(s));
  const ensemblSigs = ens?.clinical_significance ?? [];

  const clinicalSignificance =
    Array.from(new Set([...clinvarSigs, ...ensemblSigs])).join(", ") ||
    "Not annotated in ClinVar";

  const conditionsSet = new Set<string>();
  for (const rcv of rcvs) {
    for (const cond of asArray(rcv.conditions)) {
      if (cond.name && cond.name.toLowerCase() !== "not specified") {
        conditionsSet.add(cond.name);
      }
    }
  }

  const mapping = ens?.mappings?.[0];
  const chromosome =
    hit?.dbsnp?.chrom || mapping?.seq_region_name || "Unknown";
  const position = String(
    hit?.dbsnp?.hg19?.start || mapping?.start || "Unknown"
  );
  const alleles =
    mapping?.allele_string ||
    (hit?.dbsnp?.ref
      ? `${hit.dbsnp.ref}/${asArray(hit.dbsnp.alt).join(",")}`
      : "Unknown");

  const siftPred = asArray(hit?.dbnsfp?.sift?.pred)[0] || "N/A";
  const polyphenPred = asArray(hit?.dbnsfp?.polyphen2?.hdiv?.pred)[0] || "N/A";

  return {
    rsid: ens?.name || (isRsId ? query.toLowerCase() : hit?._id || query),
    geneSymbol,
    chromosome: `Chr ${chromosome}`,
    position,
    alleles,
    ancestralAllele: ens?.ancestral_allele || "N/A",
    mostSevereConsequence:
      ens?.most_severe_consequence?.replace(/_/g, " ") || "Variant",
    clinicalSignificance,
    clinicalCategory: classifyClinVar(clinicalSignificance),
    linkedConditions: Array.from(conditionsSet).slice(0, 6),
    caddScore: hit?.cadd?.phred ? String(hit.cadd.phred) : "N/A",
    siftPrediction: siftPred,
    polyphenPrediction: polyphenPred,
    sourcesUsed,
  };
}
