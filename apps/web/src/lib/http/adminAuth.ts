import { verifyNetworkSubject } from "@/lib/http/networkAuth";
import { systemLogger } from "@/services/systemLogger";

/** The ADMIN_EMAILS allowlist, trimmed and lowercased. */
export function adminEmails(
  value: string | undefined = process.env["ADMIN_EMAILS"],
): string[] {
  return (value ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Verify Firebase ID token from Authorization header and check admin role.
 * Grants admin only from an auth-provider-controlled custom claim or the
 * server-owned ADMIN_EMAILS allowlist. Firestore profile fields are user
 * writable and must never be treated as authorization.
 * Returns the verified network subject if valid admin, null otherwise.
 */
export async function verifyAdmin(request: Request) {
  const subject = await verifyNetworkSubject(request);
  if (!subject) {
    return null;
  }
  if (
    subject.isAdmin ||
    (subject.emailVerified &&
      subject.email !== null &&
      adminEmails().includes(subject.email))
  ) {
    return subject;
  }

  systemLogger.auth("warn", "Admin access denied", {
    uid: subject.uid,
    path: new URL(request.url).pathname,
  });
  return null;
}
