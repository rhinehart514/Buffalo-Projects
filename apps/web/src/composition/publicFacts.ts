import { recordStageSchema, STAGE_WORD } from "@buffalo/schema";

import { WEEKLY_COHORT_NIGHT } from "@/incubator/weeklyNight";
import { SITE_STATEMENT } from "@/lib/siteIdentity";

/**
 * What /.well-known/buffalo.json, /agents.md and /llms.txt all state. Each
 * file words the rest for its own reader; a fact two of them carry belongs
 * here, so it can't be changed in one and left wrong in another.
 */

const BENEFIT = `${SITE_STATEMENT} It is a public-benefit initiative that keeps releasing useful technology for the region.`;

const NIGHT = `${WEEKLY_COHORT_NIGHT.day}, ${WEEKLY_COHORT_NIGHT.hours}, at ${WEEKLY_COHORT_NIGHT.place} Makerspace`;

export const PUBLIC_FACTS = {
  benefit: BENEFIT,
  free: "Everything Buffalo Projects provides to an individual is free",
  personalControl:
    "Each person keeps control of their work, identity, relationships, and consequential choices.",
  notAdoption:
    "Public MCP reads and Organization embeds exist in the software but are not evidence of adoption.",
  noAutonomousWork:
    "This does not provide autonomous work execution or open-ended project support.",
  organizationsKeepTheirs:
    "Organizations can keep their own websites and participation routes. Buffalo Projects provides discovery, related public activity, and optional technology; listing an Organization does not transfer its operations to Buffalo Projects.",
  signInWhen:
    "People authenticate individually when they need account recovery, repeated private access, or authority to work on an Organization's record.",
  sourceKeepsAuthority:
    "The credited employer or event organizer remains final authority, missing facts stay unknown, and external events are not Buffalo Projects programming.",
  builderIsPrivate: "Nothing about a builder is public",
  tuesday: {
    /** Follows a subject: "Startup people and business leaders". */
    meet: `meet in person every ${NIGHT}`,
    independent: `${WEEKLY_COHORT_NIGHT.place} is independently operated; Buffalo Projects does not own or run it.`,
    free: `${WEEKLY_COHORT_NIGHT.cost}; no registration is needed to attend.`,
    interestIsNot:
      "does not create a membership, application, selection decision, or confirmed seat.",
    noClaims:
      "Buffalo Projects claims no attendance, usefulness, return, or community outcome.",
  },
  /** "Idea, Building, Live, Used, Paid" */
  stages: recordStageSchema.options
    .map((stage) => STAGE_WORD[stage])
    .join(", "),
  stageEvidence:
    "a linked repository's commits, a passing site check or deploy, a count of users, a live payment",
  notInferred:
    "Do not infer dates, schedules, selection criteria, room sizes, attendance, operator approval, membership, or outcomes",
} as const;
