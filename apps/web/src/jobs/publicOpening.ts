import type { JobPay } from "@buffalo/schema";
import type { z } from "zod";

import {
  builderFit,
  factWorkMode,
  jobDeadline,
  jobDegree,
  jobSeniority,
  jobWorkMode,
} from "./facts";
import { employerPayFact, employerPayRange } from "./payFactAdmission";
import type { PublicJobAttributesSchema } from "./publicJobSchema";
import { jobPath } from "./publicPresentation";
import type { JobFacts, PublishedJob } from "./schema";
import { employerStatedPay } from "./trust";

import { jobKey } from "@/publicData/jobIds";

/**
 * What every outward read says about a published job. The page record
 * (`publicRead.ts`) and the API and agent record (`toPublicJob`) only rename
 * and add to this, so a person and an agent are told the same thing.
 */
export interface PublicOpening {
  key: string;
  path: string;
  sourceUrl: string | null;
  workMode: ReturnType<typeof factWorkMode>;
  deadline: string | null;
  pay: {
    /** As the site words it. */
    text: string | null;
    /** As comparable amounts; null when it is not a posted rate. */
    range: JobPay | null;
    /** With the posting text that states it. */
    fact: JobFacts["pay"];
  };
  /**
   * The filterable attributes with where each came from: "posting" (a
   * quote-backed fact or hiring-system field) or "classified" (a Jev decision
   * past its confidence gate). Null means neither says.
   */
  attributes: z.infer<typeof PublicJobAttributesSchema>;
}

export function isPublicUrl(value: string | null | undefined): value is string {
  return Boolean(value && /^https?:\/\//i.test(value));
}

export function publicOpening(job: PublishedJob): PublicOpening {
  const { sourceUrl } = job.source;
  return {
    key: jobKey(job),
    path: jobPath(job),
    sourceUrl: isPublicUrl(sourceUrl) ? sourceUrl : null,
    workMode: factWorkMode(job),
    deadline: jobDeadline(job),
    pay: {
      text: employerStatedPay(job),
      range: employerPayRange(job),
      fact: employerPayFact(job),
    },
    attributes: {
      workMode: jobWorkMode(job),
      degree: jobDegree(job),
      seniority: jobSeniority(job),
      builderFit: builderFit(job),
    },
  };
}
