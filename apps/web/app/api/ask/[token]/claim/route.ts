import { createReplyClaimHandler } from "./handler";

export const dynamic = "force-dynamic";

const claim = createReplyClaimHandler();

export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
): Promise<Response> {
  return claim(request, (await params).token);
}
