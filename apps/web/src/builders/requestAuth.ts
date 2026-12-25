import { syncBuilderEmailFromAuth } from "./identity";

import {
  isBuilderAccountDeleting,
  isBuilderAccountDisabled,
} from "@/domain/builderStatus";
import { adminDb } from "@/services/firebaseAdmin";
import {
  verifyNetworkSubject,
  type NetworkSubject,
} from "@/services/http/networkAuth";

/** Authenticate a Builder route while enforcing the current account lifecycle. */
export async function verifyBuilderSubject(
  request: Request,
  options: { requireBuilder?: boolean; allowDeleting?: boolean } = {},
): Promise<NetworkSubject | null> {
  const subject = await verifyNetworkSubject(request);
  if (!subject) {
    return null;
  }
  try {
    const builder = await adminDb.collection("builders").doc(subject.uid).get();
    if (options.requireBuilder && !builder.exists) {
      return null;
    }
    if (builder.exists) {
      const data = builder.data() ?? {};
      if (
        isBuilderAccountDisabled(data) &&
        !(options.allowDeleting && isBuilderAccountDeleting(data))
      ) {
        return null;
      }
      if (
        subject.emailVerified &&
        subject.email &&
        data["email"] !== subject.email
      ) {
        await syncBuilderEmailFromAuth(subject.uid, subject.email);
      }
    }
    return subject;
  } catch {
    return null;
  }
}

/** Whether an account can still be given credentials: its Builder exists and isn't closing or disabled. */
export async function builderAccountActive(uid: string): Promise<boolean> {
  try {
    const builder = await adminDb.collection("builders").doc(uid).get();
    const data = builder.data() ?? {};
    return (
      builder.exists &&
      !isBuilderAccountDisabled(data) &&
      !isBuilderAccountDeleting(data)
    );
  } catch {
    return false;
  }
}
