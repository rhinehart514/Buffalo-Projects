/**
 * The switch for builder pages. Production sets PUBLIC_PROFILES_OPEN to
 * "true" (apphosting.yaml). Unset, no builder page, project page, JSON,
 * directory entry, sitemap entry, share image, badge or MCP read is served to
 * anyone but the owner, even for builders and projects marked public; owners
 * still reach their own pages signed in. Nothing stored changes, so setting
 * the variable again restores every builder and project to its own setting.
 */
export function publicProfilesOpen(): boolean {
  return process.env["PUBLIC_PROFILES_OPEN"] === "true";
}
