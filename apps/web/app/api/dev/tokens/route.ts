import { z } from "zod";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const NOT_HERE = () => new Response(null, { status: 404 });
const WriteRequest = z.object({ changes: z.record(z.string(), z.string()) });

/**
 * GET /api/dev/tokens lists the design tokens in foundations.css for the
 * tuning pane; POST { changes: { "--name": "value" } } writes those values
 * back into the file. Development only: in a production build both answer
 * 404, and the file code is compiled out because NODE_ENV is a constant there.
 */
export async function GET(): Promise<Response> {
  if (process.env.NODE_ENV === "development") {
    const { readFoundationTokens } =
      await import("@/components/tuning/tokenFile");
    return Response.json({ tokens: await readFoundationTokens() });
  }
  return NOT_HERE();
}

export async function POST(request: Request): Promise<Response> {
  if (process.env.NODE_ENV === "development") {
    // Only the page itself may write: a site open in another tab cannot.
    if (request.headers.get("sec-fetch-site") !== "same-origin") {
      return Response.json(
        { error: "Write back only from this site" },
        { status: 403 },
      );
    }
    const body = WriteRequest.safeParse(await request.json().catch(() => null));
    if (!body.success) {
      return Response.json(
        { error: "Send { changes: { name: value } }" },
        { status: 400 },
      );
    }
    const { writeFoundationTokens } =
      await import("@/components/tuning/tokenFile");
    const result = await writeFoundationTokens(body.data.changes);
    return result.ok
      ? Response.json({ written: result.written })
      : Response.json({ error: result.error }, { status: 422 });
  }
  return NOT_HERE();
}
