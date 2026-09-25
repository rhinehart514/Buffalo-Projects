import { productionEventSourceHandlers } from "../handler";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";
// Detection may fetch a page, a calendar feed, and run one model call.
export const maxDuration = 60;

export async function POST(
  request: Request,
  context: { readonly params: Promise<{ id: string }> },
): Promise<Response> {
  return productionEventSourceHandlers().PREVIEW(request, context);
}
