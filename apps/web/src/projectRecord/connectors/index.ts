import type {
  KeyConnector,
  SignInConnector,
  SourceConnector,
} from "@buffalo/schema";

import { plausibleConnector } from "./plausible";
import { squareApp, squareConnector } from "./square";
import { stripeConnector } from "./stripe";
import type {
  KeyConnectorDef,
  SignInConnectorDef,
  SourceReader,
} from "./types";

/** Every source read with a key the builder brings. */
export const KEY_CONNECTORS: Readonly<Record<KeyConnector, KeyConnectorDef>> = {
  stripe: stripeConnector,
  plausible: plausibleConnector,
};

/** Every source connected by signing in at the service. */
const SIGN_IN_CONNECTORS: Readonly<
  Record<SignInConnector, SignInConnectorDef>
> = { square: squareConnector };

type Reader = SourceReader & Partial<Pick<SignInConnectorDef, "renew" | "end">>;

const READERS: Readonly<Record<SourceConnector, Reader>> = {
  ...KEY_CONNECTORS,
  ...SIGN_IN_CONNECTORS,
};

/** The reader behind a stored connection. */
export function readerOf(connector: SourceConnector): Reader {
  return READERS[connector];
}

/**
 * The sign-in sources this server can offer. Empty until the service's app
 * is registered and its values are set, so nothing names one before then.
 */
export function signInOffers(): readonly SignInConnectorDef[] {
  return squareApp() ? [SIGN_IN_CONNECTORS.square] : [];
}

/**
 * Sources that need an app of ours their owner approves (OAuth). Shown as
 * "not available yet" until that app exists: a seam, never a broken button.
 */
export const COMING_SOON = [
  { name: "Google Analytics", fills: ["People reached", "Came back"] },
  { name: "Google Calendar", fills: ["Talked to people"] },
] as const;
