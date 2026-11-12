import { createReadHandler } from "./handler";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const publish = createReadHandler();

export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
): Promise<Response> {
  return publish(request, (await params).token);
}
