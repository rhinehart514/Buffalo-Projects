import type { DecodedIdToken } from "firebase-admin/auth";

import { adminAuth } from "@/services/firebaseAdmin";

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
