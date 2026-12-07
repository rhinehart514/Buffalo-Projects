"use client";

import { RecordPage } from "@/profile/public/record/RecordPage";
import type { RecordView } from "@/profile/public/record/recordView";

/** A builder's page as a visitor reads it, with made-up but plausible facts. */
const view: RecordView = {
  audience: "visitor",
  name: "Jacob Rhinehart",
  initials: "JR",
  avatarUrl: null,
  oneLiner: {
    id: "one-liner",
    text: "Builds software for the bakeries and shops on his street.",
    signer: { verb: "Said by", who: "Jacob", at: "2026-11-20T15:00:00Z" },
  },
  wants: {
    statements: [
      {
        id: "wants",
        text: "A designer for one week in January, to make the Elmwood market map printable.",
        signer: { verb: "Said by", who: "Jacob", at: "2026-11-28T15:00:00Z" },
      },
    ],
  },
  work: [
    {
      id: "project:buffalo-projects",
      title: "Buffalo Projects",
      line: "A live map of what local businesses and builders are making.",
      detail: "42 commits in the last 30 days",
      stage: "Live",
      href: null,
      part: "Makes it",
      of: null,
      standing: {
        word: "Read from GitHub",
        tone: "good",
        at: "2026-12-03T09:00:00Z",
      },
    },
    {
      id: "made:elmwood-market-map",
      title: "Elmwood market map",
      line: "A printed map for 40 vendors at the holiday market.",
      detail: null,
      stage: "Used",
      href: null,
      part: "Makes it",
      of: null,
      standing: {
        word: "Said by Jacob",
        tone: "quiet",
        at: "2026-11-12T09:00:00Z",
      },
    },
  ],
  witnessed: [],
  roles: null,
  shelf: [],
  links: [{ label: "Site", href: "https://rhinehart.dev" }],
  lastActiveAt: "2026-12-02T18:00:00Z",
};

export default (
  <RecordPage
    view={view}
    nowMs={Date.parse("2026-12-03T12:00:00Z")}
    agentHref="/b/jacob/json"
  />
);
