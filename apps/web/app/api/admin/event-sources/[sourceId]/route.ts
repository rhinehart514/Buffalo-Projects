import { createAdminEventSourceHandlers } from "../handler";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function POST(
  request: Request,
  { params }: { readonly params: Promise<{ sourceId: string }> },
): Promise<Response> {
  const { sourceId } = await params;
  return createAdminEventSourceHandlers().review(request, sourceId);
}
