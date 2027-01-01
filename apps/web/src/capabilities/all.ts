import { findingCapabilities } from "./finding";
import { createFirestoreKeep } from "./firestoreKeep";
import { artsAwards, businessFilings, cityRecords } from "./publicRecords";

import { getPayByRole } from "@/citations/capability";
import { listSearchGaps } from "@/demand/capability";
import { events } from "@/events/capability";
import { checkFundingFit, searchFunding } from "@/funding/capability";
import { findFundingCalls } from "@/funding/federal/capability";
import { shareFind } from "@/inbox/capability";
import { understandRequest } from "@/intent/capability";
import type { Capability } from "@/kernel/contract";
import { createKernel, type Kernel } from "@/kernel/kernel";
import type { ActorGrant } from "@/kernel/who";
import { findOrganizations, getOrganization } from "@/organizations/capability";
import { checkProjectAddress } from "@/projectRecord/check/capability";
import { getIndustryEmployment, getJobsReport } from "@/reports/capability";
import { jobs } from "@/search/jobs/capability";
import { findPlacesToSell } from "@/selling/capability";
import { adminDb } from "@/services/firebaseAdmin";
import { findTraining } from "@/training/capability";
import { saveToList } from "@/whole/capability";

/** Every capability there is. Adding one is a line here; no way in names it. */
export const CAPABILITIES: readonly Capability[] = [
  findPlacesToSell,
  findTraining,
  searchFunding,
  checkFundingFit,
  jobs.search,
  jobs.get,
  jobs.sources,
  jobs.report,
  getJobsReport,
  getPayByRole,
  getIndustryEmployment,
  events.search,
  events.get,
  events.sources,
  findFundingCalls,
  findOrganizations,
  getOrganization,
  cityRecords,
  artsAwards,
  businessFilings,
  checkProjectAddress,
  listSearchGaps,
  shareFind,
  understandRequest,
  saveToList,
];

const keep = createFirestoreKeep(() => adminDb);

interface Opened {
  readonly today?: (() => string) | undefined;
  /** Who is asking: a person, or an agent they let in. Null: anybody. */
  readonly who?: ActorGrant | null;
  /** The address asking, for what counts how often one may. */
  readonly from?: string | null;
  /** Stops an answer that would read somebody else's server too often. */
  readonly beforeOutside?: () => Promise<void>;
  /** Built for this request or this test, in place of those of the same name. */
  readonly instead?: readonly Capability[];
}

/** Every capability whose gate is open, ready to call, for one request. */
export function openKernel({
  today,
  who = null,
  from = null,
  beforeOutside,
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
    today,
    beforeOutside,
  });
  return kernel;
}
