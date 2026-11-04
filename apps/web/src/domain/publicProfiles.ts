/**
 * Builder profiles are closed to everyone but their owners while they are
 * rebuilt. Unless PUBLIC_PROFILES_OPEN is "true" in the environment, no
 * profile, project page, profile JSON, directory entry, share image or profile
 * link is served to the public, even for profiles marked public or link-only.
 * Owners still reach their own pages signed in. Builder records and their
 * privacy settings are left as they are, so setting the variable restores each
 * profile to its own setting.
 */
export function publicProfilesOpen(): boolean {
  return process.env["PUBLIC_PROFILES_OPEN"] === "true";
}
