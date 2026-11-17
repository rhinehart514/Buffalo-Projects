import {
  admittedToProfilesBeta,
  profilesBetaOpen,
} from "@/domain/profilesBeta";
import { verifyNetworkSubject } from "@/lib/http/networkAuth";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

/** Whether the caller is let into the profiles and organizations beta. */
export async function GET(request: Request): Promise<Response> {
  if (profilesBetaOpen()) {
    return Response.json({ admitted: true });
  }
  const subject = await verifyNetworkSubject(request);
  return Response.json(
    { admitted: subject ? admittedToProfilesBeta(subject) : false },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
