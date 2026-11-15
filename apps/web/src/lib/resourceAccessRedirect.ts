const ORGANIZATION_CLAIM_PATH = /^\/organizations\/[^/?#]+\/claim(?:[/?#]|$)/u;

/** Routes that require an account identity but must not create a Builder. */
export function isResourceAccessRedirect(
  destination: string | null | undefined,
): boolean {
  if (!destination) {
    return false;
  }
  return ORGANIZATION_CLAIM_PATH.test(destination);
}

/** An Organization claim needs a verified email before it can be filed. */
export function requiresVerifiedResourceAccess(
  destination: string | null | undefined,
): boolean {
  return isResourceAccessRedirect(destination);
}
