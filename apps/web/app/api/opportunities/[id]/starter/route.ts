import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { createStarterArtifact } from "@/opportunityActions/artifacts";
import { getOpportunity } from "@/opportunityActions/catalog";
import { verifyOpportunity } from "@/opportunityActions/verification";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const limit = await enforceApiRateLimit(request);
  if (!limit.allowed) {
    return (
      limit.response ??
      Response.json(
        { error: "Too many downloads. Try again shortly." },
        { status: 429 },
      )
    );
  }
  const { id } = await context.params;
  const opportunity = getOpportunity(id);
  if (!opportunity) {
    return Response.json(
      { error: "This opportunity is unavailable." },
      { status: 404 },
    );
  }
  try {
    const verification = await verifyOpportunity(opportunity);
    if (verification.status !== "verified") {
      return Response.json(
        {
          error:
            "The source could not be verified just now. Try again later; no project was created.",
        },
        { status: 409, headers: { "Cache-Control": "no-store" } },
      );
    }
    const artifact = await createStarterArtifact(opportunity);
    return new Response(artifact.content, {
      headers: {
        "Content-Type": artifact.mimeType,
        "Content-Disposition": `attachment; filename="${artifact.filename.replace(/[^a-zA-Z0-9_.-]/g, "-")}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch {
    return Response.json(
      {
        error:
          "Unable to prepare this starter. Please try again; no project was created.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
