import { NextRequest, NextResponse } from "next/server";
import { fetchLiveVariantData } from "@/server/bioApis";
import { callGeminiJson } from "@/server/gemini";
import { checkRateLimit } from "@/server/rateLimit";
import type { VariantAiExplanation } from "@/types/genomics";

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return req.headers.get("x-real-ip") || "unknown";
}

export async function POST(req: NextRequest) {
  const limit = checkRateLimit(getClientIp(req));
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Rate limit reached. Wait ${limit.retryAfterSeconds}s before trying again.`,
      },
      { status: 429 }
    );
  }

  let body: { query?: string };
  try {
    body = (await req.json()) as { query?: string };
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const query = (body.query ?? "").trim();
  if (!query || query.length > 100) {
    return NextResponse.json(
      { error: "Enter a valid variant rsID (e.g., rs1801133) or gene variant." },
      { status: 400 }
    );
  }

  try {
    const record = await fetchLiveVariantData(query);

    let aiExplanation: VariantAiExplanation | null = null;
    let aiNote: string | undefined;

    const userApiKey = (req.headers.get("x-gemini-api-key") || "").trim();
    const userModel = req.headers.get("x-gemini-model") || undefined;

    if (userApiKey) {
      try {
        aiExplanation = await callGeminiJson<VariantAiExplanation>({
          apiKey: userApiKey,
          model: userModel,
          systemInstruction: `You are a genetics educator translating genomic variant annotations for non-specialists.
Keep explanations scientifically accurate, calm, and jargon-free. Do not give personal medical diagnoses.
Return ONLY valid JSON with exact keys:
- "plainTitle": friendly 4-8 word summary title
- "geneRole": what this gene normally does in the body (1-2 sentences)
- "whatMutationDoes": how this allele/consequence changes gene function (1-2 sentences)
- "riskAndTraitsSummary": plain-language explanation of the ClinVar significance and linked conditions (2 sentences)
- "caveats": important genetic caveat such as inheritance pattern, penetrance, or consulting a genetic counselor (1 sentence)`,
          prompt: `Explain this real genomic record:\n${JSON.stringify(
            record,
            null,
            2
          )}`,
          temperature: 0.2,
        });
      } catch (err) {
        aiNote =
          err instanceof Error
            ? `Live genomic data loaded, but AI explanation failed: ${err.message}`
            : "Live genomic data loaded; AI explanation unavailable.";
      }
    } else {
      aiNote =
        "Live Ensembl & ClinVar data loaded! Click 'Add Gemini Key' (bottom-right) to add your own free key for plain-English AI explanations.";
    }

    return NextResponse.json({ record, aiExplanation, aiNote });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to look up variant.";
    return NextResponse.json({ error: message }, { status: 404 });
  }
}
