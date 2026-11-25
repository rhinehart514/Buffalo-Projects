import type { OwnerVouchLink } from "./contracts";

/** A link the witness can still open: not used, not turned off, not expired. */
export function isOpenLink(link: OwnerVouchLink, nowMs: number): boolean {
  if (
    link.redeemed ||
    link.withdrawn ||
    link.revoked ||
    !link.token ||
    !link.expiresAt
  ) {
    return false;
  }
  return Date.parse(link.expiresAt) > nowMs;
}

/** The address a witness opens. Built from the current origin so it matches. */
export function vouchLinkUrl(origin: string, token: string): string {
  return `${origin}/vouch/${encodeURIComponent(token)}`;
}

export function countOutstandingVouchTokens(
  tokens: readonly Pick<
    OwnerVouchLink,
    "redeemed" | "withdrawn" | "revoked" | "expiresAt"
  >[],
  now = Date.now(),
): number {
  return tokens.filter(
    (token) =>
      !token.redeemed &&
      !token.withdrawn &&
      !token.revoked &&
      (token.expiresAt === null || Date.parse(token.expiresAt) > now),
  ).length;
}
