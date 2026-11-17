/**
 * Profiles and organizations (the /app workspace, Teams and organization
 * claims) are in a private beta. Unless PROFILES_BETA_OPEN is "true", only
 * admins and the verified emails listed in PROFILES_BETA_EMAILS get in;
 * everyone else sees the beta screen. Jobs, events, the public organization
 * pages, corrections and account settings stay open to all.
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

/** Whether this signed-in account is let into the beta. */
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
  return (
    betaEmails().includes(subject.email) ||
    adminEmails().includes(subject.email)
  );
}

/**
 * Signed-in paths the beta closes: the whole /app workspace except account
 * settings, which every account keeps so it can manage alerts or delete itself.
 */
export function profilesBetaGates(pathname: string): boolean {
  return (
    /^\/app(?:\/|$)/u.test(pathname) &&
    !/^\/app\/settings(?:\/|$)/u.test(pathname)
  );
}
