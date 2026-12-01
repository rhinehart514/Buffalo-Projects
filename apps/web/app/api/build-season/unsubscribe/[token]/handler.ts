import { alertPage, respondWithPage } from "@/alerts/pages";
import { verifyBuildSeasonUnsubscribeToken } from "@/buildSeason/links";
import { getSiteUrl } from "@/utils/env";
import { logger } from "@/utils/logger";

export interface RouteParams {
  params: Promise<{ token: string }>;
}

export interface BuildSeasonUnsubscribeDependencies {
  /** Deletes every Build Season record for the address behind the key. */
  removeAll: (emailKey: string) => Promise<void>;
}

const home = () =>
  `<a href="${getSiteUrl()}/about#building">What we're building</a>`;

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
      "This removes your address from every list on the Buffalo Projects vision page, including anything you asked to hear about.",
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
        "Something went wrong",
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
