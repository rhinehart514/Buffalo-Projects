import { findingCapabilities } from "./finding";
import { createFirestoreKeep } from "./firestoreKeep";
import { artsAwards, businessFilings, cityRecords } from "./publicRecords";

import { listSearchGaps } from "@/demand/capability";
import { checkFundingFit, searchFunding } from "@/funding/capability";
import { findFundingCalls } from "@/funding/federal/capability";
import { shareFind } from "@/inbox/capability";
import type { Capability } from "@/kernel/contract";
import { createKernel, type Kernel } from "@/kernel/kernel";
import type { ActorGrant } from "@/kernel/who";
import { findOrganizations, getOrganization } from "@/organizations/capability";
import { checkProjectAddress } from "@/projectRecord/check/capability";
import { findPlacesToSell } from "@/selling/capability";
import { adminDb } from "@/services/firebaseAdmin";

/** Every capability there is. Adding one is a line here; no way in names it. */
export const CAPABILITIES: readonly Capability[] = [
  findPlacesToSell,
  searchFunding,
  checkFundingFit,
  findFundingCalls,
  findOrganizations,
  getOrganization,
  cityRecords,
  artsAwards,
  businessFilings,
  checkProjectAddress,
  listSearchGaps,
  shareFind,
];

const keep = createFirestoreKeep(() => adminDb);

interface Opened {
  readonly today?: (() => string) | undefined;
  /** Who is asking: a person, or an agent they let in. Null: anybody. */
  readonly who?: ActorGrant | null;
  /** Where the request came from, for one that counts how often. */
  readonly from?: string | null;
  /** Used in place of those of the same name: a test's own sources. */
  readonly instead?: readonly Capability[];
}

/** Every capability whose gate is open, ready to call, for one request. */
export function openKernel({
  today,
  who = null,
  from = null,
  instead = [],
}: Opened = {}): Kernel {
  const given = new Map(instead.map((each) => [each.name, each]));
  const kernel: Kernel = createKernel({
    capabilities: [
      ...CAPABILITIES.map((each) => given.get(each.name) ?? each),
      ...findingCapabilities(() => kernel),
    ],
    keep,
    who,
    from,
    ...(today ? { today } : {}),
  });
  return kernel;
}
