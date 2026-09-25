import { productionEventSourceHandlers } from "./handler";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { readonly params: Promise<{ id: string }> },
): Promise<Response> {
  return productionEventSourceHandlers().GET(request, context);
}

export async function POST(
  request: Request,
  context: { readonly params: Promise<{ id: string }> },
): Promise<Response> {
  return productionEventSourceHandlers().POST(request, context);
}
