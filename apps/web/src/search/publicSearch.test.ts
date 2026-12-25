import { describe, expect, it } from "vitest";

import {
  buildLocalSearchIntent,
  isLearningOrMakingRequest,
  normalizePublicSearchIntent,
  rankPublicMapItems,
  readMinimumPay,
  removeCriteria,
} from "./publicSearch";
import { listingChecks, postingChecks } from "./searchChecks";
import type { RemovableCriterion } from "./searchContract";
import type { PublicMapItem, PublicMapOpening } from "./types";

function openingOf(
  item: PublicMapItem | undefined,
  id: string,
): PublicMapOpening {
  const opening = item?.openings?.find((candidate) => candidate.id === id);
  if (!opening) {
    throw new Error(`No opening ${id}`);
  }
  return opening;
}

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
        attributes: {
          workMode: { value: "onsite", basis: "posting", confidence: null },
          degree: { value: "not_required", basis: "posting", confidence: null },
          seniority: null,
        },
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
        attributes: {
          workMode: { value: "remote", basis: "posting", confidence: null },
          degree: null,
          seniority: null,
        },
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
        attributes: {
          workMode: { value: "onsite", basis: "posting", confidence: null },
          degree: null,
          seniority: null,
        },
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
        attributes: {
          workMode: { value: "onsite", basis: "posting", confidence: null },
          degree: null,
          seniority: null,
        },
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

  it("ranks a matching posting and checks each criterion it meets", () => {
    const intent = normalizePublicSearchIntent(
      "entry-level community design in Buffalo",
      { entryLevel: true, workModes: { accepted: ["onsite"], rejected: [] } },
    );
    const matches = rankPublicMapItems(items, intent, ["job"]);

    expect(matches[0]).toMatchObject({
      itemId: "organization:community-lab",
      postingId: "designer",
    });
    expect(postingChecks(openingOf(items[0], "designer"), intent)).toEqual([
      {
        criterion: "sector",
        label: "Nonprofit Community",
        status: "met",
        basis: "posting",
      },
      {
        criterion: "work-mode",
        label: "On site",
        status: "met",
        basis: "posting",
      },
      // "Junior" in the title is the posting's own entry-level language.
      {
        criterion: "entry-level",
        label: "Entry-level",
        status: "met",
        basis: "posting",
      },
      {
        criterion: "location",
        label: "Near Buffalo",
        status: "met",
        basis: "posting",
      },
    ]);
  });

  it("ranks a follow-up from its resolved standalone meaning", () => {
    const intent = normalizePublicSearchIntent("what about remote ones?", {
      resolvedQuery: "entry-level software jobs that are remote",
      requestedLayers: { accepted: ["job"], rejected: [] },
      workModes: { accepted: ["remote"], rejected: [] },
      entryLevel: true,
      goal: "find",
    });

    expect(intent.query).toBe("what about remote ones?");
    expect(intent.semanticQuery).toBe(
      "entry-level software jobs that are remote",
    );
    expect(rankPublicMapItems(items, intent, ["job"])[0]).toMatchObject({
      itemId: "organization:community-lab",
      postingId: "engineer",
    });
  });

  it("ranks typed decisions over the parser's reading of the words", () => {
    const intent = normalizePublicSearchIntent(
      "remote entry-level software jobs",
      {
        requestedLayers: { accepted: ["job"], rejected: [] },
        workModes: { accepted: ["remote"], rejected: [] },
        entryLevel: true,
        goal: "find",
      },
    );

    expect(rankPublicMapItems(items, intent, ["job"])[0]).toMatchObject({
      itemId: "organization:community-lab",
      postingId: "engineer",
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
      itemId: "organization:community-lab",
      postingId: "designer",
    });
    expect(
      postingChecks(openingOf(items[0], "designer"), intent),
    ).toContainEqual({
      criterion: "no-degree",
      label: "No degree",
      status: "met",
      basis: "posting",
    });
  });

  it("says when a no-degree answer was classified rather than stated", () => {
    const [organization] = items;
    const classified: PublicMapItem = {
      ...organization!,
      openings: organization!.openings!.map((opening) =>
        opening.id === "designer"
          ? {
              ...opening,
              attributes: {
                ...opening.attributes,
                degree: {
                  value: "preferred" as const,
                  basis: "classified" as const,
                  confidence: 0.91,
                },
              },
            }
          : opening,
      ),
    };
    const intent = buildLocalSearchIntent("jobs with no degree required");
    const matches = rankPublicMapItems([classified], intent, ["job"]);
    expect(matches.map((match) => match.postingId)).toEqual(["designer"]);
    expect(
      postingChecks(openingOf(classified, "designer"), intent),
    ).toContainEqual({
      criterion: "no-degree",
      label: "No degree",
      status: "met",
      basis: "classified",
    });
    // A posting silent on education is unknown, never a match.
    expect(
      postingChecks(openingOf(classified, "engineer"), intent),
    ).toContainEqual({
      criterion: "no-degree",
      label: "Degree not stated",
      status: "unknown",
      basis: null,
    });
  });

  it("ranks a stated senior level below entry-level when entry-level was asked", () => {
    const [organization] = items;
    const senior: PublicMapItem = {
      ...organization!,
      openings: organization!.openings!.map((opening) =>
        opening.id === "engineer"
          ? {
              ...opening,
              attributes: {
                ...opening.attributes,
                seniority: {
                  value: "senior" as const,
                  basis: "classified" as const,
                  confidence: 0.97,
                },
              },
            }
          : opening,
      ),
    };
    const intent = buildLocalSearchIntent("entry level remote software jobs");

    expect(rankPublicMapItems([senior], intent, ["job"])).toEqual([]);
    expect(postingChecks(openingOf(senior, "engineer"), intent)).toContainEqual(
      {
        criterion: "entry-level",
        label: "Entry-level",
        status: "unmet",
        basis: "classified",
      },
    );
  });

  it("says a pay floor is unknown when the posting states no pay", () => {
    const intent = buildLocalSearchIntent("jobs that pay at least 60k");
    const silent = {
      ...openingOf(items[0], "designer"),
      annualMinimumPay: null,
    };

    expect(postingChecks(silent, intent)).toContainEqual({
      criterion: "pay",
      label: "Pay not stated",
      status: "unknown",
      basis: null,
    });
    expect(
      postingChecks(openingOf(items[0], "engineer"), intent),
    ).toContainEqual({
      criterion: "pay",
      label: "Pay $60,000+",
      status: "met",
      basis: "posting",
    });
  });

  it("matches skill tags read from the posting", () => {
    const matches = rankPublicMapItems(
      items,
      buildLocalSearchIntent("figma jobs"),
      ["job"],
    );
    expect(matches[0]?.postingId).toBe("designer");
  });

  it("finds a beginner-safe event without treating it as a job", () => {
    const intent = normalizePublicSearchIntent(
      "somewhere beginners can learn to build",
      { beginnerFriendly: true },
    );
    const matches = rankPublicMapItems(items, intent, ["event"]);

    expect(matches).toHaveLength(1);
    expect(matches[0]?.itemId).toBe("event:build-night");
    expect(listingChecks(items[1]!, intent)).toEqual([
      {
        criterion: "beginner",
        label: "Beginner-friendly",
        status: "met",
        basis: "posting",
      },
    ]);
  });

  it("does not return a listing that contains an explicit exclusion", () => {
    const intent = normalizePublicSearchIntent("design but not senior", {});
    const matches = rankPublicMapItems(items, intent, ["job"]);

    expect(matches[0]?.postingId).toBe("designer");
  });

  it("keeps words, places, pay, and exclusions with the parser", () => {
    const intent = normalizePublicSearchIntent(
      "remote design work in Amherst paying $50,000 but not senior",
      {
        sectors: { accepted: ["technology"], rejected: [] },
        workModes: { accepted: ["hybrid"], rejected: ["remote"] },
        goal: "make",
      },
    );

    // A confident rejection removes the parser's reading; acceptance adds.
    expect(intent.sectors).toEqual(["technology"]);
    expect(intent.workModes).toEqual(["hybrid"]);
    expect(intent.locations).toEqual(["amherst"]);
    expect(intent.minimumAnnualPay).toBe(50_000);
    expect(intent.excludedTerms).toEqual(["senior"]);
    expect(intent.roleTerms).toContain("design");
  });

  it("leaves the parser's reading alone when a decision is unsure", () => {
    const intent = normalizePublicSearchIntent("remote nursing jobs", {
      workModes: { accepted: [], rejected: [] },
      sectors: { accepted: [], rejected: ["technology"] },
    });

    expect(intent.workModes).toEqual(["remote"]);
    expect(intent.sectors).toEqual(["healthcare"]);
  });

  it("keeps a job request a find, whatever the goal decision says", () => {
    expect(
      normalizePublicSearchIntent("design jobs", { goal: "make" }).goal,
    ).toBe("find");
  });

  it("asks a posting to do the work named, not just its employer's sector", () => {
    const lab = items[0]!;
    const engineer = openingOf(lab, "engineer");
    const employer: PublicMapItem = {
      ...lab,
      openings: [
        engineer,
        {
          ...engineer,
          id: "hr",
          title: "HR Assistant",
          description: "Keeps records in our HR software.",
        },
        { ...engineer, id: "nurse", title: "Registered Nurse" },
      ],
    };
    const found = (query: string) =>
      rankPublicMapItems([employer], buildLocalSearchIntent(query), [
        "job",
      ]).map((hit) => hit.postingId);

    expect(found("software jobs that list pay")).toEqual(["engineer"]);
    expect(found("nursing jobs")).toEqual(["nurse"]);
    expect(found("technology jobs")).toHaveLength(3);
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
    ]).map((match) => match.itemId);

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

    expect(matches[0]?.postingId).toBe("engineer");
  });

  it("reads an hourly rate as a year of full-time hours", () => {
    const intent = buildLocalSearchIntent("full time $25/hr");

    expect(intent.minimumAnnualPay).toBe(52_000);
    expect(intent.employmentTypes).toEqual(["full_time"]);
    expect(buildLocalSearchIntent("$18 an hour").minimumAnnualPay).toBe(37_440);
    expect(buildLocalSearchIntent("40 hours").minimumAnnualPay).toBeNull();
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
    expect(matches.map((match) => match.postingId)).not.toContain("engineer");
  });

  it("does not return a known contradictory schedule", () => {
    const intent = buildLocalSearchIntent("part-time community design");
    const matches = rankPublicMapItems(items, intent, ["job"]);

    expect(intent.sectors).not.toContain("arts_culture");
    expect(matches.map((match) => match.postingId)).not.toContain("designer");
  });

  it("finds part-time and full-time openings by the schedule they state", () => {
    const lab = items[0]!;
    const partTime: PublicMapItem = {
      ...lab,
      openings: [
        openingOf(lab, "designer"),
        {
          ...openingOf(lab, "designer"),
          id: "clerk",
          employmentType: "part_time",
        },
      ],
    };
    const found = (query: string) =>
      rankPublicMapItems([partTime], buildLocalSearchIntent(query), [
        "job",
      ]).map((hit) => hit.postingId);

    expect(found("part-time jobs")).toEqual(["clerk"]);
    expect(found("full time jobs")).toEqual(["designer"]);
  });

  it.each([
    [
      "warehouse job near Tonawanda, no degree, over $20 an hour",
      ["tonawanda"],
    ],
    ["nurse near North Tonawanda no degree", ["north tonawanda"]],
    ["jobs near Amherst nursing", ["amherst"]],
    ["nursing jobs in the Buffalo area", ["buffalo"]],
    ["jobs in Buffalo or Amherst", ["buffalo", "amherst"]],
    // Not a listed place: taken as typed, up to the next criterion.
    ["welding jobs near Ransom Creek, no degree", ["ransom creek"]],
    ["jobs near Rochester no degree over $50k", ["rochester"]],
    ["in person jobs", []],
  ])("reads where in: %s", (query, locations) => {
    expect(buildLocalSearchIntent(query).locations).toEqual(locations);
  });

  it.each([
    ["I want a job in Buffalo.", "I want a job in Buffalo"],
    [
      "Jobs in Buffalo. No degree. Over $20/hr.",
      "Jobs in Buffalo, no degree, over $20/hr",
    ],
    [
      "Designer job. Part-time. Near Olean.",
      "designer job part-time near Olean",
    ],
    ["jobs at Community Lab.", "jobs at Community Lab"],
    ["Node.js jobs in Buffalo, N.Y.", "node.js jobs in Buffalo, NY"],
  ])(
    "reads a sentence as the same words without its periods (%#)",
    (query, bare) => {
      const read = (text: string) => {
        const intent = buildLocalSearchIntent(text);
        const { terms, roleTerms, locations, employmentTypes, noDegree } =
          intent;
        return {
          filters: { terms, roleTerms, locations, employmentTypes, noDegree },
          hits: rankPublicMapItems(items, intent, ["job"]),
        };
      };
      expect(read(query)).toEqual(read(bare));
    },
  );

  it("keeps the work named after a place as a search word", () => {
    expect(
      buildLocalSearchIntent("nursing jobs in the Buffalo area").roleTerms,
    ).toEqual(["nursing"]);
    expect(
      buildLocalSearchIntent("jobs near Amherst warehouse, over $20 an hour")
        .roleTerms,
    ).toEqual(["warehouse"]);
  });

  it.each([
    "jobs under $20 an hour",
    "jobs paying less than $50,000",
    "up to $25/hr",
    "at most $60k",
    "max $30 an hour",
    "$50k or less",
    "under about $20 an hour",
    "capped at $30 an hour",
    "as much as $50k",
  ])("never reads a most as a least: %s", (query) => {
    expect(readMinimumPay(query)).toBeNull();
    const intent = buildLocalSearchIntent(query);
    expect(intent.minimumAnnualPay).toBeNull();
    expect(intent.roleTerms).toEqual([]);
  });

  it("still reads a least amount beside a most, or said with a negative", () => {
    expect(
      readMinimumPay("at least $20 an hour, up to $30 an hour")?.annual,
    ).toBe(41_600);
    expect(readMinimumPay("no less than $50,000")?.annual).toBe(50_000);
    // Tops is a grocer here, not "at most".
    const tops = "over $18 an hour Tops Friendly Markets";
    expect(readMinimumPay(tops)?.annual).toBe(37_440);
    expect(buildLocalSearchIntent(tops).roleTerms).toContain("tops");
  });

  it("matches an apprenticeship by its title, not by a schedule none has", () => {
    const lab = items[0]!;
    const apprentice: PublicMapItem = {
      ...lab,
      openings: [
        openingOf(lab, "designer"),
        {
          ...openingOf(lab, "designer"),
          id: "app",
          title: "Apprentice Operator",
        },
      ],
    };
    const intent = buildLocalSearchIntent("apprenticeships near Buffalo");

    expect(intent.employmentTypes).toEqual([]);
    expect(
      rankPublicMapItems([apprentice, items[1]!], intent, ["job", "event"]).map(
        (hit) => hit.postingId,
      ),
    ).toEqual(["app"]);
  });

  it.each<[string, RemovableCriterion, string[]]>([
    ["part-time designer jobs", "employment", ["designer"]],
    ["hybrid designer jobs", "work-mode", ["designer"]],
    ["designer jobs paying over $90 an hour", "pay", ["designer"]],
    ["designer jobs near Olean", "location", ["designer"]],
    ["healthcare jobs", "sector", ["designer", "engineer"]],
    ["software engineer jobs with no degree", "no-degree", ["engineer"]],
    ["designer but not onsite", "exclude", ["designer"]],
  ])(
    "brings results back when a filter goes: %s without %s",
    (query, id, ids) => {
      const intent = removeCriteria(buildLocalSearchIntent(query), [id]);
      const lab = {
        ...items[0]!,
        openings: items[0]!.openings!.map((opening) => ({
          ...opening,
          skills: [],
        })),
      };

      expect(intent.criteria.map((criterion) => criterion.id)).not.toContain(
        id,
      );
      expect(
        rankPublicMapItems([lab], intent, ["job"]).flatMap((hit) =>
          hit.postingId === null
            ? lab.openings.map((opening) => opening.id)
            : [hit.postingId],
        ),
      ).toEqual(ids);
    },
  );

  it("leaves none of a removed filter's words in the search", () => {
    const intent = removeCriteria(
      buildLocalSearchIntent(
        "warehouse job near Tonawanda, no degree, over $20 an hour",
      ),
      ["location", "no-degree", "pay"],
    );

    expect(intent.terms).toEqual(["warehouse"]);
    expect(intent.semanticQuery).toBe("warehouse job");
    // Only "no degree" had asked for entry-level.
    expect(intent.entryLevel).toBe(false);
  });

  it("browses once the only filter typed is removed", () => {
    const intent = removeCriteria(buildLocalSearchIntent("remote"), [
      "work-mode",
    ]);

    expect(rankPublicMapItems(items, intent, ["job", "event"])).toHaveLength(2);
  });

  it("treats a generic layer noun as browsing that visible layer", () => {
    const intent = buildLocalSearchIntent("jobs");
    const matches = rankPublicMapItems(items, intent, ["job"]);
    const mixedLayerMatches = rankPublicMapItems(items, intent, [
      "job",
      "event",
    ]);

    expect(matches.map((match) => match.itemId)).toEqual([
      "organization:community-lab",
    ]);
    expect(matches[0]?.postingId).toBeNull();
    expect(mixedLayerMatches.map((match) => match.itemId)).toEqual([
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
        (match) => match.itemId,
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

    expect(aiEvents.map((match) => match.itemId)).toContain("event:ai-webinar");
    expect(constructionInAmherst.map((match) => match.itemId)).not.toContain(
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
      ]).map((match) => match.itemId);

      for (const id of include) {
        expect(ids, `expected ${id} for ${query}`).toContain(id);
      }
      for (const id of exclude) {
        expect(ids, `did not expect ${id} for ${query}`).not.toContain(id);
      }
    },
  );
});
