/**
 * Organization claims are in a private beta. Unless PROFILES_BETA_OPEN is
 * "true", only the verified emails listed in PROFILES_BETA_EMAILS or
 * ADMIN_EMAILS can claim; everyone else sees the beta screen. Everything
 * else, /app included, is open to every account.
 */
export function profilesBetaOpen(): boolean {
  return process.env["PROFILES_BETA_OPEN"] === "true";
}

const listed = (emails: string | undefined): readonly string[] =>
  (emails ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);

/** Whether this verified address may be granted a page, by the env rules alone. */
export function claimAdmitted(verifiedEmail: string): boolean {
  const email = verifiedEmail.trim().toLowerCase();
  return (
    profilesBetaOpen() ||
    listed(process.env["PROFILES_BETA_EMAILS"]).includes(email) ||
    listed(process.env["ADMIN_EMAILS"]).includes(email)
  );
}
