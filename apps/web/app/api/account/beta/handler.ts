import {
  admittedToProfilesBeta,
  profilesBetaOpen,
} from "@/domain/profilesBeta";
import {
  type NetworkSubject,
  verifyNetworkSubject,
} from "@/lib/http/networkAuth";

/** Whether the caller is let into the profiles and organizations beta. */
export async function readBetaAdmission(
  request: Request,
  verify: (
    request: Request,
  ) => Promise<NetworkSubject | null> = verifyNetworkSubject,
): Promise<Response> {
  if (profilesBetaOpen()) {
    return Response.json({ admitted: true });
  }
  const subject = await verify(request);
  return Response.json(
    { admitted: subject ? admittedToProfilesBeta(subject) : false },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
