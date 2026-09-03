const ORGANIZATION_CLAIM_PATH = /^\/organizations\/[^/?#]+\/claim(?:[/?#]|$)/u;

/** Routes that require an account identity but must not create a Builder. */
export function isResourceAccessRedirect(
  destination: string | null | undefined,
): boolean {
  if (!destination) {
    return false;
  }
  return (
    destination === "/manage" ||
    destination.startsWith("/manage/") ||
    ORGANIZATION_CLAIM_PATH.test(destination)
  );
}
