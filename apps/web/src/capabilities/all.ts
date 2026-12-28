import { findingCapabilities } from "./finding";
import { createFirestoreKeep } from "./firestoreKeep";

import { getPayByRole } from "@/citations/capability";
import { events } from "@/events/capability";
import { checkFundingFit, searchFunding } from "@/funding/capability";
import type { Capability } from "@/kernel/contract";
import { createKernel, type Kernel } from "@/kernel/kernel";
import type { ActorGrant } from "@/kernel/who";
import { getIndustryEmployment, getJobsReport } from "@/reports/capability";
import { jobs } from "@/search/jobs/capability";
import { findPlacesToSell } from "@/selling/capability";
import { adminDb } from "@/services/firebaseAdmin";

/** Every capability there is. Adding one is a line here; no way in names it. */
export const CAPABILITIES: readonly Capability[] = [
  findPlacesToSell,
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
];

const keep = createFirestoreKeep(() => adminDb);

interface Opened {
  readonly today?: (() => string) | undefined;
  /** Who is asking: a person, or an agent they let in. Null: anybody. */
  readonly who?: ActorGrant | null;
  /** The address asking, for what counts how often one may. */
  readonly from?: string | null | undefined;
  /** Built for this request or this test, in place of those of the same name. */
  readonly instead?: readonly Capability[];
}

/** Every capability whose gate is open, ready to call, for one request. */
export function openKernel({
  today,
  who = null,
  from = null,
  instead = [],
}: Opened = {}): Kernel {
  const own = CAPABILITIES.map(
    (each) => instead.find(({ name }) => name === each.name) ?? each,
  );
  const kernel: Kernel = createKernel({
    capabilities: [...own, ...findingCapabilities(() => kernel)],
    keep,
    who,
    from,
    ...(today ? { today } : {}),
  });
  return kernel;
}
