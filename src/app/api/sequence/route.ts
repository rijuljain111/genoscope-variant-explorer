import { NextRequest, NextResponse } from "next/server";
import { analyzeSequencePair } from "@/server/bioinformatics";
import { callGeminiJson } from "@/server/gemini";
import { checkRateLimit } from "@/server/rateLimit";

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

  let body: { wildType?: string; mutant?: string };
  try {
    body = (await req.json()) as { wildType?: string; mutant?: string };
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const wildType = (body.wildType ?? "").trim();
  const mutant = (body.mutant ?? "").trim();

  if (wildType.length > 3000 || mutant.length > 3000) {
    return NextResponse.json(
      { error: "DNA sequences must be 3,000 bases or fewer." },
      { status: 400 }
    );
  }

  try {
    const diff = analyzeSequencePair(wildType, mutant);

    const userApiKey = (req.headers.get("x-gemini-api-key") || "").trim();
    const userModel = req.headers.get("x-gemini-model") || undefined;

    if (userApiKey && diff.baseChangesCount > 0) {
      try {
        const changedCodons = diff.codonDiffs
          .filter((c) => c.changed)
          .slice(0, 6);
        const ai = await callGeminiJson<{ summary: string }>({
          apiKey: userApiKey,
          model: userModel,
          systemInstruction:
            'You are a computational biologist. Return ONLY valid JSON with key "summary" (2 concise sentences) explaining the biological impact of this DNA/codon/amino-acid change.',
          prompt: `Mutation Type: ${diff.mutationType}
Wild-Type Protein: ${diff.wildTypeProtein}
Mutant Protein: ${diff.mutantProtein}
Changed Codons: ${JSON.stringify(changedCodons)}`,
          temperature: 0.2,
        });
        diff.aiSummary = ai.summary;
      } catch {
        // Non-fatal: deterministic bioinformatics output still succeeds
      }
    }

    return NextResponse.json({ result: diff });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to analyze DNA sequences.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
