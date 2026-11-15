import { createDoorCompleteHandler } from "@/emailDoor/complete";
import { firestoreDoorStore } from "@/emailDoor/store";
import { verifyNetworkSubject } from "@/lib/http/networkAuth";
import { enforce } from "@/lib/http/rateLimit";
import { isResourceAccessRedirect } from "@/lib/resourceAccessRedirect";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** POST /api/auth/door/complete { door }: finish what the link was sent for. */
export const POST = createDoorCompleteHandler({
  verify: (request) => verifyNetworkSubject(request),
  limit: (uid) => enforce("api.write", uid),
  store: firestoreDoorStore(adminDb),
  ensureAccount: async (subject, returnTo) => {
    // Resource access (claiming an organization) is a verified login with no
    // Builder record; everything else gets the minimal Builder.
    if (isResourceAccessRedirect(returnTo)) {
      return true;
    }
    const { getBuilder } = await import("@/builders/service");
    if (await getBuilder(subject.uid)) {
      return true;
    }
    const { ensureMinimalBuilder } = await import("@/builders/workflow");
    return ensureMinimalBuilder(subject);
  },
  now: () => new Date(),
});
