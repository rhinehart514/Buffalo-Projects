import {
  admittedToProfilesBeta,
  profilesBetaOpen,
} from "@/domain/profilesBeta";
import {
  type NetworkSubject,
  verifyNetworkSubject,
} from "@/lib/http/networkAuth";
import type { BetaAdmission } from "@/waitlist/contracts";
import { waitlistStanding, type WaitlistStanding } from "@/waitlist/store";

const PRIVATE = { "Cache-Control": "private, no-store" };
const OUT: BetaAdmission = { admitted: false, waiting: false, place: null };
const IN: BetaAdmission = { admitted: true, waiting: false, place: null };

/**
 * Whether the caller is let into the profiles and organizations beta, and if
 * not, whether they are waiting in line and where: `{ admitted, waiting, place }`.
 * The env lists decide first; a verified email with an admitted waitlist
 * entry is let in too. A failed waitlist read keeps the person out.
 */
export async function readBetaAdmission(
  request: Request,
  verify: (
    request: Request,
  ) => Promise<NetworkSubject | null> = verifyNetworkSubject,
  standing: (email: string | null) => Promise<WaitlistStanding> = (email) =>
    waitlistStanding(email),
): Promise<Response> {
  if (profilesBetaOpen()) {
    return Response.json(IN);
  }
  const subject = await verify(request);
  if (!subject) {
    return Response.json(OUT, { headers: PRIVATE });
  }
  if (admittedToProfilesBeta(subject)) {
    return Response.json(IN, { headers: PRIVATE });
  }
  const verifiedEmail =
    subject.emailVerified && subject.email !== null ? subject.email : null;
  const line = await standing(verifiedEmail).catch(() => null);
  if (!line) {
    return Response.json(OUT, { headers: PRIVATE });
  }
  const body: BetaAdmission = admittedToProfilesBeta(subject, line)
    ? IN
    : { admitted: false, waiting: line.waiting, place: line.place };
  return Response.json(body, { headers: PRIVATE });
}
