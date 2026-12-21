import { createStopHandler } from "./handler";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const stop = createStopHandler();

async function handle(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
): Promise<Response> {
  return stop(request, (await params).token);
}

export { handle as GET, handle as POST };
