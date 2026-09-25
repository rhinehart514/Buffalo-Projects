import { describe, expect, it } from "vitest";

import {
  buildLocalSearchIntent,
  isLearningOrMakingRequest,
  normalizePublicSearchIntent,
  rankPublicMapItems,
} from "./publicSearch";
import type { PublicMapItem } from "./types";

const items: PublicMapItem[] = [
  {
    id: "organization:community-lab",
    kind: "job",
    layers: ["job"],
    title: "Community Lab",
    organization: "2 open roles",
    summary: "Current source-verified openings.",
    locationLabel: "Buffalo, NY",
    facts: ["Buffalo, NY", "2 openings"],
    sourceName: "Community Lab",
    sourceUrl: null,
    detailPath: "/jobs/employer/community-lab",
    image: null,
    markerImage: null,
    date: null,
    freshnessLabel: "Checked today",
    geometry: null,
    openings: [
      {
        id: "designer",
        title: "Junior community designer",
        description: "An entry-level role supporting residents and workshops.",
        detailPath: "/jobs/designer",
        sourceUrl: "https://example.com/designer",
        locationLabel: "Buffalo, NY",
        compensation: "$55,000 per year",
        deadline: null,
        freshnessLabel: "Checked today",
        opportunityKind: "job",
        sector: "nonprofit_community",
        workMode: "onsite",
        employmentType: "full_time",
        annualMinimumPay: 55_000,
        noDegreeRequired: true,
        degreeBasis: "posting",
        builderFit: null,
        skills: ["figma"],
      },
      {
        id: "engineer",
        title: "Senior software engineer",
        description: "Lead platform engineering.",
        detailPath: "/jobs/engineer",
        sourceUrl: "https://example.com/engineer",
        locationLabel: "Remote",
        compensation: "$130,000 per year",
        deadline: null,
        freshnessLabel: "Checked today",
        opportunityKind: "job",
        sector: "technology",
        workMode: "remote",
        employmentType: "full_time",
        annualMinimumPay: 130_000,
        noDegreeRequired: false,
        degreeBasis: null,
        builderFit: null,
        skills: [],
      },
    ],
  },
  {
    id: "event:build-night",
    kind: "event",
    title: "Beginner build night",
    organization: "Hosted by Makers Buffalo",
    summary: "Workshop. For beginners and people learning to build.",
    locationLabel: "469 Franklin Street",
    facts: ["Thursday", "469 Franklin Street"],
    sourceName: "Makers Buffalo",
    sourceUrl: "https://example.com/build-night",
    detailPath: "/events/build-night",
    image: null,
    markerImage: null,
    date: "2026-09-01",
    freshnessLabel: "Host-published event",
    geometry: null,
  },
];

const acceptanceItems: PublicMapItem[] = [
  ...items,
  {
    ...items[1]!,
    id: "venue:469-franklin",
    kind: "venue",
    layers: ["place"],
    title: "469 Franklin Makerspace",
    organization: "Planned first Open Cohort location",
    summary:
      "A planned free room for beginners learning and building with AI alongside other people.",
    sourceName: "Buffalo Projects",
    sourceUrl: null,
    detailPath: "/open-cohort",
  },
  {
    ...items[1]!,
    id: "event:art-workshop",
    title: "Friday art workshop",
    organization: "Hosted by Buffalo Arts Studio",
    summary: "A hands-on printmaking class in Buffalo.",
    sourceName: "Buffalo Arts Studio",
  },
  {
    ...items[1]!,
    id: "event:3d-printer-class",
    title: "3D printer certification class",
    organization: "Hosted by The Foundry",
    summary: "A beginner-friendly class for learning to use a 3D printer.",
    sourceName: "The Foundry",
  },
  {
    ...items[1]!,
    id: "event:partner-dinner",
    title: "Partner networking dinner",
    organization: "Hosted by Regional Partners",
    summary: "A gathering for paid members and regional partners.",
    sourceName: "Regional Partners",
  },
  {
    ...items[1]!,
    id: "event:ai-webinar",
    title: "Practical AI webinar",
    organization: "Hosted by University at Buffalo",
    summary: "An online introduction to artificial intelligence for beginners.",
    sourceName: "University at Buffalo",
  },
  {
    ...items[0]!,
    id: "organization:amherst-health",
    title: "Amherst Health",
    organization: "1 open role",
    locationLabel: "Amherst, NY",
    sourceName: "Amherst Health",
    openings: [
      {
        id: "patient-care-assistant",
        title: "Patient care assistant",
        description: "An entry-level healthcare role supporting patients.",
        detailPath: "/jobs/patient-care-assistant",
        sourceUrl: "https://example.com/patient-care-assistant",
        locationLabel: "Amherst, NY",
        compensation: "$45,000 per year",
        deadline: null,
        freshnessLabel: "Checked today",
        opportunityKind: "job",
        sector: "healthcare",
        workMode: "onsite",
        employmentType: "full_time",
        annualMinimumPay: 45_000,
        noDegreeRequired: false,
        degreeBasis: null,
        builderFit: null,
        skills: [],
      },
    ],
  },
  {
    ...items[0]!,
    id: "organization:north-tonawanda-works",
    title: "North Tonawanda Works",
    organization: "1 open role",
    locationLabel: "North Tonawanda, NY",
    sourceName: "North Tonawanda Works",
    openings: [
      {
        id: "cnc-machinist",
        title: "CNC machinist",
        description: "Manufacturing work in a North Tonawanda machine shop.",
        detailPath: "/jobs/cnc-machinist",
        sourceUrl: "https://example.com/cnc-machinist",
        locationLabel: "North Tonawanda, NY",
        compensation: "$60,000 per year",
        deadline: null,
        freshnessLabel: "Checked today",
        opportunityKind: "job",
        sector: "manufacturing",
        workMode: "onsite",
        employmentType: "full_time",
        annualMinimumPay: 60_000,
        noDegreeRequired: false,
        degreeBasis: null,
        builderFit: null,
        skills: [],
      },
    ],
  },
];

describe("public search", () => {
  it("offers Open Cohort for learning and making, not job searches", () => {
    expect(
      isLearningOrMakingRequest("I want to learn AI and build an app"),
    ).toBe(true);
    expect(isLearningOrMakingRequest("Find me an AI engineering job")).toBe(
      false,
    );
    expect(isLearningOrMakingRequest("project manager")).toBe(false);
    expect(buildLocalSearchIntent("I want to build an AI tool").goal).toBe(
      "make",
    );
    expect(
      buildLocalSearchIntent("I want to build an AI tool").criteria,
    ).toContainEqual(
      expect.objectContaining({ label: "Looking to", value: "Make something" }),
    );
  });

  it("turns ordinary language into visible criteria without inventing facts", () => {
    const intent = buildLocalSearchIntent(
      "I need an entry-level part-time healthcare job near Buffalo",
    );

    expect(intent.entryLevel).toBe(true);
    expect(intent.employmentTypes).toContain("part_time");
    expect(intent.sectors).toContain("healthcare");
    expect(intent.criteria.map((criterion) => criterion.label)).toEqual(
      expect.arrayContaining(["Schedule", "Area", "Experience"]),
    );
  });

  it("ranks a matching opening and exposes why plus unconfirmed constraints", () => {
    const intent = normalizePublicSearchIntent("entry-level community design", {
      summary: "Entry-level community design work in Buffalo",
      roleTerms: ["community design", "designer"],
      terms: ["community", "design"],
      locations: ["Buffalo"],
      entryLevel: true,
      workModes: ["onsite"],
    });
    const matches = rankPublicMapItems(items, intent, ["job"]);

    expect(matches[0]).toMatchObject({
      id: "organization:community-lab",
      matchingOpeningIds: ["designer"],
    });
    expect(matches[0]?.why.join(" ")).toMatch(/Role matches|entry-level/i);
  });

  it("ranks a follow-up from its resolved standalone meaning", () => {
    const intent = normalizePublicSearchIntent("what about remote ones?", {
      resolvedQuery: "entry-level software jobs that are remote",
      summary: "Entry-level remote software work",
      terms: ["software"],
      roleTerms: ["software engineer"],
      requestedLayers: ["job"],
      workModes: ["remote"],
      entryLevel: true,
      goal: "find",
    });

    expect(intent.query).toBe("what about remote ones?");
    expect(intent.semanticQuery).toBe(
      "entry-level software jobs that are remote",
    );
    expect(rankPublicMapItems(items, intent, ["job"])[0]).toMatchObject({
      id: "organization:community-lab",
      matchingOpeningIds: ["engineer"],
    });
  });

  it("does not require an AI role phrase to appear verbatim", () => {
    const intent = normalizePublicSearchIntent(
      "remote entry-level software jobs",
      {
        resolvedQuery: "remote entry-level software jobs",
        summary: "Find remote entry-level software jobs.",
        terms: ["software"],
        roleTerms: ["software jobs"],
        requestedLayers: ["job"],
        workModes: ["remote"],
        entryLevel: true,
        goal: "find",
      },
    );

    expect(rankPublicMapItems(items, intent, ["job"])[0]).toMatchObject({
      id: "organization:community-lab",
      matchingOpeningIds: ["engineer"],
    });
  });

  it("requires a no-degree statement from the posting when asked", () => {
    const intent = buildLocalSearchIntent("jobs with no degree required");
    expect(intent.noDegree).toBe(true);
    expect(intent.criteria).toContainEqual(
      expect.objectContaining({ id: "no-degree", strength: "required" }),
    );

    const matches = rankPublicMapItems(items, intent, ["job"]);
    expect(matches[0]).toMatchObject({
      id: "organization:community-lab",
      matchingOpeningIds: ["designer"],
    });
    expect(matches[0]?.why).toContain("The posting says no degree is required");
  });

  it("says when a no-degree answer was classified rather than stated", () => {
    const [organization] = items;
    const classified: PublicMapItem = {
      ...organization!,
      openings: organization!.openings!.map((opening) =>
        opening.id === "designer"
          ? { ...opening, degreeBasis: "classified" as const }
          : opening,
      ),
    };
    const matches = rankPublicMapItems(
      [classified],
      buildLocalSearchIntent("jobs with no degree required"),
      ["job"],
    );
    expect(matches[0]?.why).toContain("Classified as not requiring a degree");
  });

  it("matches skill tags read from the posting", () => {
    const matches = rankPublicMapItems(
      items,
      buildLocalSearchIntent("figma jobs"),
      ["job"],
    );
    expect(matches[0]?.matchingOpeningIds).toEqual(["designer"]);
  });

  it("finds a beginner-safe event without treating it as a job", () => {
    const intent = normalizePublicSearchIntent(
      "somewhere beginners can learn to build",
      {
        summary: "A place for a beginner to learn and build",
        terms: ["beginner", "learn", "build"],
        beginnerFriendly: true,
      },
    );
    const matches = rankPublicMapItems(items, intent, ["event"]);

    expect(matches).toHaveLength(1);
    expect(matches[0]?.id).toBe("event:build-night");
    expect(matches[0]?.why.join(" ")).toMatch(/beginner|learning/i);
  });

  it("does not return a listing that contains an explicit exclusion", () => {
    const intent = normalizePublicSearchIntent("design but not senior", {
      roleTerms: ["design"],
      terms: ["design"],
      excludedTerms: ["senior"],
    });
    const matches = rankPublicMapItems(items, intent, ["job"]);

    expect(matches[0]?.matchingOpeningIds).toEqual(["designer"]);
  });

  it("drops unsupported and ungrounded model filters", () => {
    const intent = normalizePublicSearchIntent("remote design work", {
      sectors: ["technology", "invented_sector"],
      workModes: ["remote", "teleporting"],
      employmentTypes: ["full_time", "forever"],
      locations: ["a".repeat(100)],
    });

    expect(intent.sectors).toEqual(["technology"]);
    expect(intent.workModes).toEqual(["remote"]);
    expect(intent.employmentTypes).toEqual(["full_time"]);
    expect(intent.locations).toEqual([]);
  });

  it("keeps meaningful short concepts while rejecting model-provided noise", () => {
    const intent = normalizePublicSearchIntent(
      "I want to build an AI tool with people",
      {
        terms: ["an", "I", "to", "AI", "build", "people"],
        roleTerms: ["an", "AI", "maker"],
      },
    );

    expect(intent.terms).toEqual(["ai", "build", "people"]);
    expect(intent.roleTerms).toEqual(["ai", "maker"]);
  });

  it("matches complete words and phrases instead of substrings", () => {
    const partnerEvent: PublicMapItem = {
      ...items[1]!,
      id: "event:partner-dinner",
      title: "Partner network dinner",
      summary: "A gathering for paid members and regional partners.",
    };
    const artIntent = normalizePublicSearchIntent("art events", {
      terms: ["art"],
      roleTerms: ["art"],
    });
    const aiIntent = normalizePublicSearchIntent("AI events", {
      terms: ["AI"],
      roleTerms: ["AI"],
    });

    expect(rankPublicMapItems([partnerEvent], artIntent, ["event"])).toEqual(
      [],
    );
    expect(rankPublicMapItems([partnerEvent], aiIntent, ["event"])).toEqual([]);
  });

  it("returns no result when a broad request has only one weak text match", () => {
    const genericWorkshop: PublicMapItem = {
      ...items[1]!,
      id: "event:generic-workshop",
      title: "Professional workshop",
      summary: "A general professional development session.",
    };
    const intent = normalizePublicSearchIntent(
      "a beginner AI robotics workshop",
      {
        terms: ["beginner", "AI", "robotics", "workshop"],
        roleTerms: ["robotics workshop"],
        beginnerFriendly: true,
      },
    );

    expect(rankPublicMapItems([genericWorkshop], intent, ["event"])).toEqual(
      [],
    );
  });

  it("requires two direct concepts and excludes jobs from a learning request", () => {
    const intent = buildLocalSearchIntent(
      "I want to learn AI and build an app",
    );
    const ids = rankPublicMapItems(acceptanceItems, intent, [
      "job",
      "event",
      "place",
    ]).map((match) => match.id);

    expect(ids).toContain("event:build-night");
    expect(ids).not.toContain("event:3d-printer-class");
    expect(ids).not.toContain("organization:community-lab");
  });

  it("treats a disclosed minimum pay request as a real result constraint", () => {
    const intent = normalizePublicSearchIntent("software work above $100k", {
      roleTerms: ["software"],
      terms: ["software"],
      minimumAnnualPay: 100_000,
    });
    const matches = rankPublicMapItems(items, intent, ["job"]);

    expect(matches[0]?.matchingOpeningIds).toEqual(["engineer"]);
  });

  it("understands a comma-formatted salary as a required pay floor", () => {
    const intent = buildLocalSearchIntent("software paying at least $100,000");

    expect(intent.minimumAnnualPay).toBe(100_000);
    expect(intent.criteria).toContainEqual({
      id: "pay",
      label: "Pay",
      value: "$100,000+ disclosed",
      strength: "required",
    });
  });

  it("treats an explicit exclusion as a hard constraint", () => {
    const intent = buildLocalSearchIntent("software but not remote");
    const matches = rankPublicMapItems(items, intent, ["job"]);

    expect(intent.excludedTerms).toContain("remote");
    expect(intent.workModes).not.toContain("remote");
    expect(matches.flatMap((match) => match.matchingOpeningIds)).not.toContain(
      "engineer",
    );
  });

  it("does not return a known contradictory schedule", () => {
    const intent = buildLocalSearchIntent("part-time community design");
    const matches = rankPublicMapItems(items, intent, ["job"]);

    expect(intent.sectors).not.toContain("arts_culture");
    expect(matches.flatMap((match) => match.matchingOpeningIds)).not.toContain(
      "designer",
    );
  });

  it("treats a generic layer noun as browsing that visible layer", () => {
    const intent = buildLocalSearchIntent("jobs");
    const matches = rankPublicMapItems(items, intent, ["job"]);
    const mixedLayerMatches = rankPublicMapItems(items, intent, [
      "job",
      "event",
    ]);

    expect(matches.map((match) => match.id)).toEqual([
      "organization:community-lab",
    ]);
    expect(matches[0]?.matchingOpeningIds).toEqual([]);
    expect(mixedLayerMatches.map((match) => match.id)).toEqual([
      "organization:community-lab",
    ]);
  });

  it("does not return a different result when a named organization is absent", () => {
    const intent = buildLocalSearchIntent("job at Acme in Buffalo");
    const matches = rankPublicMapItems(items, intent, ["job"]);

    expect(matches).toEqual([]);
  });

  it("does not apply job-only constraints to event results", () => {
    const intent = buildLocalSearchIntent("remote jobs near Buffalo");
    const matches = rankPublicMapItems(items, intent, ["event"]);

    expect(matches).toEqual([]);
  });

  it("keeps explicit result types, event phrasing, and work-from-home synonyms honest", () => {
    const mixed = buildLocalSearchIntent("jobs and events");
    const inPersonEvent = buildLocalSearchIntent("in person workshop");
    const remoteJob = buildLocalSearchIntent("work from home software jobs");

    expect(mixed.requestedLayers).toEqual(["job", "event"]);
    expect(
      rankPublicMapItems(acceptanceItems, mixed, ["job", "event", "place"]).map(
        (match) => match.id,
      ),
    ).toEqual(
      expect.arrayContaining([
        "organization:community-lab",
        "event:build-night",
      ]),
    );
    expect(inPersonEvent.requestedLayers).toEqual(["event"]);
    expect(inPersonEvent.locations).toEqual([]);
    expect(inPersonEvent.workModes).toEqual([]);
    expect(remoteJob.workModes).toEqual(["remote"]);
  });

  it("does not let semantic expansion or a location outweigh source facts", () => {
    const aiEvents = rankPublicMapItems(
      acceptanceItems,
      buildLocalSearchIntent("AI events"),
      ["event"],
    );
    const constructionInAmherst = rankPublicMapItems(
      acceptanceItems,
      buildLocalSearchIntent("construction jobs in Amherst"),
      ["job"],
    );

    expect(aiEvents.map((match) => match.id)).toContain("event:ai-webinar");
    expect(constructionInAmherst.map((match) => match.id)).not.toContain(
      "organization:amherst-health",
    );
  });

  it.each([
    {
      query: "I want to build an AI tool with people",
      include: ["venue:469-franklin", "event:build-night"],
      exclude: ["organization:community-lab", "event:partner-dinner"],
    },
    {
      query: "somewhere complete beginners can learn AI",
      include: ["venue:469-franklin", "event:build-night"],
      exclude: ["event:partner-dinner"],
    },
    {
      query: "a healthcare role in Amherst",
      include: ["organization:amherst-health"],
      exclude: ["organization:community-lab"],
    },
    {
      query: "a remote software role above $100k",
      include: ["organization:community-lab"],
      exclude: ["organization:amherst-health"],
    },
    {
      query: "entry-level community design but not remote",
      include: ["organization:community-lab"],
      exclude: ["organization:amherst-health"],
    },
    {
      query: "a 3D printer class for beginners",
      include: ["event:3d-printer-class"],
      exclude: ["event:partner-dinner"],
    },
    {
      query: "an art workshop in Buffalo",
      include: ["event:art-workshop"],
      exclude: ["event:partner-dinner"],
    },
    {
      query: "a manufacturing job in North Tonawanda",
      include: ["organization:north-tonawanda-works"],
      exclude: ["organization:amherst-health"],
    },
    {
      query: "a part-time healthcare job",
      include: [],
      exclude: ["organization:amherst-health"],
    },
    {
      query: "a paid AI event",
      include: [],
      exclude: ["event:partner-dinner"],
    },
    {
      query: "a partner networking dinner",
      include: ["event:partner-dinner"],
      exclude: ["event:art-workshop"],
    },
    {
      query: "jobs",
      include: [
        "organization:community-lab",
        "organization:amherst-health",
        "organization:north-tonawanda-works",
      ],
      exclude: ["event:build-night", "venue:469-franklin"],
    },
    {
      query: "events",
      include: ["event:build-night", "event:art-workshop"],
      exclude: ["organization:community-lab", "venue:469-franklin"],
    },
    {
      query: "an I to",
      include: [],
      exclude: ["organization:community-lab", "event:partner-dinner"],
    },
  ])(
    "accepts and rejects relevant Buffalo results for: $query",
    ({ query, include, exclude }) => {
      const intent = buildLocalSearchIntent(query);
      const ids = rankPublicMapItems(acceptanceItems, intent, [
        "job",
        "event",
        "place",
      ]).map((match) => match.id);

      for (const id of include) {
        expect(ids, `expected ${id} for ${query}`).toContain(id);
      }
      for (const id of exclude) {
        expect(ids, `did not expect ${id} for ${query}`).not.toContain(id);
      }
    },
  );
});
