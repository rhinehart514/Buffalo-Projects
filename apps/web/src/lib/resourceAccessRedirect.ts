const ORGANIZATION_CLAIM_PATH = /^\/organizations\/[^/?#]+\/claim(?:[/?#]|$)/u;
const MANAGEMENT_PATH = /^\/manage(?:[/?#]|$)/u;

/** Routes that require an account identity but must not create a Builder. */
export function isResourceAccessRedirect(
  destination: string | null | undefined,
): boolean {
  if (!destination) {
    return false;
  }
  return (
    MANAGEMENT_PATH.test(destination) ||
    ORGANIZATION_CLAIM_PATH.test(destination)
  );
}
