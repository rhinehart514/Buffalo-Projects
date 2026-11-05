import { createAdminInboxHandlers } from "@/inbox/admin";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(
  request: Request,
  { params }: { readonly params: Promise<{ messageId: string }> },
): Promise<Response> {
  const { messageId } = await params;
  return createAdminInboxHandlers().act(request, messageId);
}
