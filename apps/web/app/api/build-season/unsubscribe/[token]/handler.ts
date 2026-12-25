import crypto from "node:crypto";

import { alertPage, respondWithPage } from "@/alerts/pages";
import { getSiteUrl } from "@/lib/siteOrigin";
import { logger } from "@/utils/logger";

export interface RouteParams {
  params: Promise<{ token: string }>;
}

export interface BuildSeasonUnsubscribeDependencies {
  /** Deletes every Build Season record for the address behind the key. */
  removeAll: (emailKey: string) => Promise<void>;
}

/**
 * The Build Season list is closed, but emails already sent carry these links,
 * so they keep working. A token is `<emailKey>.<sig>`, signed with
 * UNSUBSCRIBE_SECRET under its own purpose so an alert link can't stand in
 * for one. Neither part carries the address. Tokens never expire.
 */
const UNSUBSCRIBE_PURPOSE = "build-season-unsubscribe";
const EMAIL_KEY = /^bs_[a-f0-9]{40}$/u;

/** The email key, or null for a malformed or forged token. */
export function verifyBuildSeasonUnsubscribeToken(
  token: string,
): string | null {
  const secret = process.env["UNSUBSCRIBE_SECRET"]?.trim();
  const [emailKey, provided, ...extra] = token.split(".");
  if (
    !secret ||
    !emailKey ||
    !provided ||
    extra.length ||
    !EMAIL_KEY.test(emailKey)
  ) {
    return null;
  }
  const expected = Buffer.from(
    crypto
      .createHmac("sha256", secret)
      .update(`${UNSUBSCRIBE_PURPOSE}:${emailKey}`)
      .digest("base64url"),
  );
  const given = Buffer.from(provided);
  return expected.length === given.length &&
    crypto.timingSafeEqual(expected, given)
    ? emailKey
    : null;
}

const home = () => `<a href="${getSiteUrl()}/">Buffalo Projects</a>`;

const invalid = () =>
  respondWithPage(
    alertPage("This link is not valid", "Nothing was changed.", home()),
    400,
  );

/** Email scanners open GET links, so GET only asks; POST unsubscribes. */
export async function handleBuildSeasonUnsubscribeGet(
  _request: Request,
  { params }: RouteParams,
) {
  const { token } = await params;
  if (!verifyBuildSeasonUnsubscribeToken(token)) {
    return invalid();
  }
  return respondWithPage(
    alertPage(
      "Stop these emails?",
      "This removes your address from every Build Season list, including anything you asked to hear about.",
      `<form method="post" action="/api/build-season/unsubscribe/${encodeURIComponent(token)}"><button type="submit">Unsubscribe</button></form>`,
    ),
    200,
  );
}

/** One-click unsubscribe (RFC 8058) and the confirmation form both land here. */
export async function handleBuildSeasonUnsubscribePost(
  _request: Request,
  { params }: RouteParams,
  dependencies: BuildSeasonUnsubscribeDependencies,
) {
  const { token } = await params;
  const emailKey = verifyBuildSeasonUnsubscribeToken(token);
  if (!emailKey) {
    return invalid();
  }
  try {
    await dependencies.removeAll(emailKey);
  } catch (error) {
    logger.error("Build Season unsubscribe failed", error);
    return respondWithPage(
      alertPage(
        "Unable to unsubscribe",
        "Nothing was changed. Try the link again in a minute.",
        "",
      ),
      500,
    );
  }
  return respondWithPage(
    alertPage(
      "You are unsubscribed",
      "We deleted your address from every one of those lists.",
      home(),
    ),
    200,
  );
}
