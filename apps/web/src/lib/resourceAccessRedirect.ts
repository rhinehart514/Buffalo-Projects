const ORGANIZATION_CLAIM_PATH = /^\/organizations\/[^/?#]+\/claim(?:[/?#]|$)/u;

/**
 * Routes that require an account identity but must not create a Builder: an
 * Organization claim, which also needs a verified email before it is filed.
 */
export function isResourceAccessRedirect(
  destination: string | null | undefined,
): boolean {
  if (!destination) {
    return false;
  }
  return ORGANIZATION_CLAIM_PATH.test(destination);
}
