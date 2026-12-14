import type { KeyConnector } from "@buffalo/schema";

import { plausibleConnector } from "./plausible";
import { stripeConnector } from "./stripe";
import type { KeyConnectorDef } from "./types";

/** Every source read with a key the builder brings. */
export const KEY_CONNECTORS: Readonly<Record<KeyConnector, KeyConnectorDef>> = {
  stripe: stripeConnector,
  plausible: plausibleConnector,
};

/**
 * Sources that need an app of ours their owner approves (OAuth). Shown as
 * "not available yet" until that app exists: a seam, never a broken button.
 */
export const COMING_SOON = [
  { name: "Google Analytics", fills: ["People reached", "Came back"] },
  { name: "Google Calendar", fills: ["Talked to people"] },
] as const;
