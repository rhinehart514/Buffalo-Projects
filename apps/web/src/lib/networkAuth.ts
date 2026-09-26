import type { DecodedIdToken } from "firebase-admin/auth";

import {
  isBuilderAccountDeleting,
  isBuilderAccountDisabled,
} from "@/domain/builderStatus";
import { syncBuilderEmailFromAuth } from "@/services/builderIdentityService";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";

export interface NetworkSubject {
  readonly uid: string;
  readonly email: string | null;
  readonly emailVerified: boolean;
  readonly isAdmin: boolean;
  readonly authTime?: number;
}

export interface NetworkAuthDependencies {
  readonly verifyIdToken: (
    token: string,
    checkRevoked: boolean,
  ) => Promise<DecodedIdToken>;
}

const defaultDependencies: NetworkAuthDependencies = {
  verifyIdToken: (token, checkRevoked) =>
    adminAuth.verifyIdToken(token, checkRevoked),
};

function bearerToken(request: Request): string | null {
  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return null;
  }
  const token = authorization.slice("Bearer ".length).trim();
  return token ? token : null;
}

/**
 * Authenticates a private network subject without requiring or creating the
 * inherited Builder, handle, profile, or Project records.
 */
export async function verifyNetworkSubject(
  request: Request,
  dependencies: NetworkAuthDependencies = defaultDependencies,
): Promise<NetworkSubject | null> {
  const token = bearerToken(request);
  if (!token) {
    return null;
  }

  try {
    const decoded = await dependencies.verifyIdToken(token, true);
    if (!decoded.uid.trim()) {
      return null;
    }
    const subject: NetworkSubject = {
      uid: decoded.uid,
      email:
        typeof decoded.email === "string" && decoded.email.trim()
          ? decoded.email.trim().toLowerCase()
          : null,
      emailVerified: decoded.email_verified === true,
      isAdmin: decoded["admin"] === true,
    };
    return Number.isFinite(decoded.auth_time)
      ? { ...subject, authTime: decoded.auth_time }
      : subject;
  } catch {
    return null;
  }
}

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
