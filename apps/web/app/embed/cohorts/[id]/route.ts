import { getDefaultEmbedDependencies } from "@/embeds/defaults";
import { createEmbedResponse } from "@/embeds/handler";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface Params {
  params: Promise<{ id: string }>;
}

/** Optional public Cohort summary/invitation projection for iframe embeds. */
export async function GET(
  request: Request,
  { params }: Params,
): Promise<Response> {
  const { id } = await params;
  return createEmbedResponse({
    request,
    resourceType: "cohort",
    resourceId: id,
    dependencies: getDefaultEmbedDependencies(),
  });
}
