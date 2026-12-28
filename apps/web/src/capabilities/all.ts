import { findingCapabilities } from "./finding";
import { createFirestoreKeep } from "./firestoreKeep";

import { checkFundingFit, searchFunding } from "@/funding/capability";
import { understandRequest } from "@/intent/capability";
import type { Capability } from "@/kernel/contract";
import { createKernel, type Kernel } from "@/kernel/kernel";
import type { ActorGrant } from "@/kernel/who";
import { findPlacesToSell } from "@/selling/capability";
import { adminDb } from "@/services/firebaseAdmin";

/** Every capability there is. Adding one is a line here; no way in names it. */
export const CAPABILITIES: readonly Capability[] = [
  findPlacesToSell,
  searchFunding,
  checkFundingFit,
  understandRequest,
];

const keep = createFirestoreKeep(() => adminDb);

interface Opened {
  readonly today?: (() => string) | undefined;
  /** Who is asking: a person, or an agent they let in. Null: anybody. */
  readonly who?: ActorGrant | null;
}

/** Every capability whose gate is open, ready to call, for one request. */
export function openKernel({ today, who = null }: Opened = {}): Kernel {
  const kernel: Kernel = createKernel({
    capabilities: [...CAPABILITIES, ...findingCapabilities(() => kernel)],
    keep,
    who,
    ...(today ? { today } : {}),
  });
  return kernel;
}
