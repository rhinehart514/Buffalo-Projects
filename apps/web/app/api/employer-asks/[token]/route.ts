import { employerReadView, readAnswerSchema } from "@/exchanges/pool";
import { answerEmployerRead, employerRead } from "@/exchanges/poolStore";
import { parseJsonBody } from "@/lib/http/body";
import { enforce, ipIdentifier } from "@/lib/http/rateLimit";
import { jsonResponse } from "@/lib/http/response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface Params {
  params: Promise<{ token: string }>;
}

const GONE = { error: "This link has expired or was never issued." };

/** GET /api/employer-asks/:token: the questions put to one employer. */
export async function GET(request: Request, { params }: Params) {
  const limited = await enforce(
    "api.exchange-link-read",
    ipIdentifier(request),
  );
  if (limited) {
    return limited;
  }
  const read = await employerRead((await params).token);
  return read
    ? jsonResponse(employerReadView(read.organizationName, read.asks))
    : jsonResponse(GONE, { status: 404 });
}

/** POST /api/employer-asks/:token: the employer answers one question. */
export async function POST(request: Request, { params }: Params) {
  const limited = await enforce(
    "api.exchange-link-move",
    ipIdentifier(request),
  );
  if (limited) {
    return limited;
  }
  const answer = await parseJsonBody(request, readAnswerSchema).catch(
    () => null,
  );
  if (!answer) {
    return jsonResponse({ error: "Invalid request" }, { status: 400 });
  }
  const read = await answerEmployerRead((await params).token, answer);
  return read
    ? jsonResponse(employerReadView(read.organizationName, read.asks))
    : jsonResponse(GONE, { status: 404 });
}
