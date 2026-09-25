import { createAdminEventHandlers } from "../handler";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function DELETE(
  request: Request,
  { params }: { readonly params: Promise<{ eventId: string }> },
): Promise<Response> {
  const { eventId } = await params;
  return createAdminEventHandlers().remove(request, eventId);
}
