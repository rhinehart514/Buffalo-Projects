/**
 * Organization claims are in a private beta. Unless PROFILES_BETA_OPEN is
 * "true", only admins and the verified emails listed in PROFILES_BETA_EMAILS
 * can claim; everyone else sees the beta screen. Everything else, /app
 * included, is open to every account.
 */
export function profilesBetaOpen(): boolean {
  return process.env["PROFILES_BETA_OPEN"] === "true";
}

function betaEmails(): readonly string[] {
  return (process.env["PROFILES_BETA_EMAILS"] ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

function adminEmails(): readonly string[] {
  return (process.env["ADMIN_EMAILS"] ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

/** Whether this address is on the PROFILES_BETA_EMAILS or ADMIN_EMAILS list. */
export function listedForProfilesBeta(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return (
    betaEmails().includes(normalized) || adminEmails().includes(normalized)
  );
}

/** Whether this signed-in account is let into the beta, by the env rules alone. */
export function admittedToProfilesBeta(subject: {
  readonly email: string | null;
  readonly emailVerified: boolean;
  readonly isAdmin: boolean;
}): boolean {
  if (profilesBetaOpen() || subject.isAdmin) {
    return true;
  }
  if (!subject.emailVerified || subject.email === null) {
    return false;
  }
  return listedForProfilesBeta(subject.email);
}
