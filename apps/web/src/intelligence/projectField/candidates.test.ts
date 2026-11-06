import { describe, expect, it } from "vitest";

import {
  getBuffaloNowProjection,
  type BuffaloNowProjection,
} from "../../queries/buffaloNow";
import type { ProjectFieldCandidate } from "@/intelligence/projectField/compiler";
import {
  compileProjectFieldCandidates,
  selectProjectFieldCandidates,
  type ProjectFieldCapabilityCatalog,
} from "@/intelligence/projectField/candidates";

const CAPABILITY_CATALOG: ProjectFieldCapabilityCatalog = [
  {
    moduleId: "jobs",
    recordTypes: ["jobs.opening"],
    capability: {
      id: "jobs.find-opening",
      kind: "inspect",
      label: "Resolve one published opening by its stable public detail slug.",
      effect: "read",
    },
  },
  {
    moduleId: "events",
    recordTypes: ["events.event"],
    capability: {
      id: "events.find",
      kind: "inspect",
      label: "Resolve one published event by its stable identity.",
      effect: "read",
    },
  },
];

const PROJECTION: BuffaloNowProjection = {
  contractVersion: "1.0.0",
  id: "public.buffalo-now",
  kind: "buffalo-now",
  version: "1.0.0",
  generatedAt: "2026-08-31T16:00:00.000Z",
  scope: { kind: "public" },
  evidence: [
    {
      sourceId: "source:moog-careers",
      observedAt: "2026-08-31T14:00:00.000Z",
    },
    {
      sourceId: "source:techbuffalo-calendar",
      observedAt: "2026-08-30T12:00:00.000Z",
    },
  ],
  data: {
    asOf: "2026-08-31",
    activeDomains: ["jobs", "events"],
    counts: { currentOpenings: 1, upcomingEvents: 1 },
    jobs: [
      {
        id: "opening-41",
        title: "Controls Engineer",
        description: "Build control systems for aerospace manufacturing.",
        employer: "Moog",
        organizationId: "organization:moog",
        location: "East Aurora, NY",
        pay: "$92,000–$118,000 per year",
        deadline: "2026-09-15",
        applicationUrl: "https://careers.moog.com/controls-engineer-41",
        sourceUrl: "https://careers.moog.com/jobs",
        sourceId: "source:moog-careers",
        sourceName: "Moog Careers",
        checkedAt: "2026-08-31T14:00:00.000Z",
        detailPath: "/jobs/moog-controls-engineer-41",
        image: null,
        employerPath: "/jobs/employer/moog",
        opportunityKind: "job",
        sector: "manufacturing",
        workMode: "onsite",
        employmentType: "full_time",
        annualMinimumPay: 92_000,
      },
    ],
    events: [],
  },
};

describe("compileProjectFieldCandidates", () => {
  it("uses only explicitly composed registered capabilities", () => {
    const [candidate] = compileProjectFieldCandidates(PROJECTION, []);

    expect(candidate?.capabilities).toEqual([]);
    expect(JSON.stringify(candidate)).not.toContain("open-source");
  });

  it("adapts an admitted Job into a grounded read candidate", () => {
    expect(
      compileProjectFieldCandidates(PROJECTION, CAPABILITY_CATALOG),
    ).toEqual([
      {
        id: "jobs.opening:opening-41",
        moduleId: "jobs",
        recordId: "opening-41",
        recordType: "jobs.opening",
        payload: {
          kind: "job",
          record: PROJECTION.data.jobs[0],
        },
        label: "Controls Engineer",
        summary:
          "Controls Engineer at Moog. Build control systems for aerospace manufacturing.",
        detailPath: "/jobs/moog-controls-engineer-41",
        source: {
          id: "source:moog-careers",
          name: "Moog Careers",
          url: "https://careers.moog.com/jobs",
          observedAt: "2026-08-31T14:00:00.000Z",
        },
        facts: [
          {
            id: "employer",
            label: "Employer",
            value: "Moog",
            evidenceSourceIds: ["source:moog-careers"],
          },
          {
            id: "location",
            label: "Location",
            value: "East Aurora, NY",
            evidenceSourceIds: ["source:moog-careers"],
          },
          {
            id: "compensation",
            label: "Compensation",
            value: "$92,000–$118,000 per year",
            evidenceSourceIds: ["source:moog-careers"],
          },
          {
            id: "deadline",
            label: "Deadline",
            value: "2026-09-15",
            evidenceSourceIds: ["source:moog-careers"],
          },
          {
            id: "work-mode",
            label: "Work mode",
            value: "onsite",
            evidenceSourceIds: ["source:moog-careers"],
          },
          {
            id: "employment-type",
            label: "Employment type",
            value: "full_time",
            evidenceSourceIds: ["source:moog-careers"],
          },
          {
            id: "sector",
            label: "Sector",
            value: "manufacturing",
            evidenceSourceIds: ["source:moog-careers"],
          },
        ],
        evidence: [
          {
            sourceId: "source:moog-careers",
            observedAt: "2026-08-31T14:00:00.000Z",
          },
        ],
        capabilities: [
          {
            id: "jobs.find-opening",
            kind: "inspect",
            label:
              "Resolve one published opening by its stable public detail slug.",
            effect: "read",
          },
        ],
      },
    ]);
  });

  it("preserves Event host, occurrence, and attendance semantics", () => {
    const eventProjection: BuffaloNowProjection = {
      ...PROJECTION,
      data: {
        ...PROJECTION.data,
        counts: { currentOpenings: 0, upcomingEvents: 1 },
        jobs: [],
        events: [
          {
            id: "techbuffalo-founders-night-2026-09-03",
            seriesKey: "techbuffalo-founders-night",
            name: "Founders Night",
            host: "TechBuffalo",
            organizationId: "organization:techbuffalo",
            venue: "Seneca One",
            placeId: "place:seneca-one",
            audience: "Builders and startup teams",
            type: "Meetup",
            dateOrCadence: "September 3, 2026 at 6:00 PM",
            startDate: "2026-09-03",
            upcomingDate: "2026-09-03",
            timing: null,
            isRecurring: true,
            sourceId: "source:techbuffalo-calendar",
            sourceUrl: "https://techbuffalo.org/events/founders-night",
            checkedAt: "2026-08-30T12:00:00.000Z",
            detailPath: "/events/techbuffalo-founders-night-2026-09-03",
            imagePath: null,
            imageAlt: null,
            imageSourceUrl: null,
          },
        ],
      },
    };

    expect(
      compileProjectFieldCandidates(eventProjection, CAPABILITY_CATALOG),
    ).toEqual([
      {
        id: "events.event:techbuffalo-founders-night-2026-09-03",
        moduleId: "events",
        recordId: "techbuffalo-founders-night-2026-09-03",
        recordType: "events.event",
        payload: {
          kind: "event",
          record: eventProjection.data.events[0],
        },
        label: "Founders Night",
        summary: "Founders Night, hosted by TechBuffalo at Seneca One.",
        detailPath: "/events/techbuffalo-founders-night-2026-09-03",
        source: {
          id: "source:techbuffalo-calendar",
          name: "TechBuffalo",
          url: "https://techbuffalo.org/events/founders-night",
          observedAt: "2026-08-30T12:00:00.000Z",
        },
        facts: [
          {
            id: "host",
            label: "Host",
            value: "TechBuffalo",
            evidenceSourceIds: ["source:techbuffalo-calendar"],
          },
          {
            id: "venue",
            label: "Venue",
            value: "Seneca One",
            evidenceSourceIds: ["source:techbuffalo-calendar"],
          },
          {
            id: "audience",
            label: "Audience",
            value: "Builders and startup teams",
            evidenceSourceIds: ["source:techbuffalo-calendar"],
          },
          {
            id: "event-type",
            label: "Event type",
            value: "Meetup",
            evidenceSourceIds: ["source:techbuffalo-calendar"],
          },
          {
            id: "schedule",
            label: "Schedule",
            value: "September 3, 2026 at 6:00 PM",
            evidenceSourceIds: ["source:techbuffalo-calendar"],
          },
          {
            id: "next-occurrence",
            label: "Next occurrence",
            value: "2026-09-03",
            evidenceSourceIds: ["source:techbuffalo-calendar"],
          },
          {
            id: "recurrence",
            label: "Recurrence",
            value: "Recurring series",
            evidenceSourceIds: ["source:techbuffalo-calendar"],
          },
        ],
        evidence: [
          {
            sourceId: "source:techbuffalo-calendar",
            observedAt: "2026-08-30T12:00:00.000Z",
          },
        ],
        capabilities: [
          {
            id: "events.find",
            kind: "inspect",
            label: "Resolve one published event by its stable identity.",
            effect: "read",
          },
        ],
      },
    ]);
  });

  it("exposes current inventory only as source-backed reads, never as changes or Actions", () => {
    const candidates = compileProjectFieldCandidates(
      PROJECTION,
      CAPABILITY_CATALOG,
    );

    expect(
      candidates
        .flatMap((candidate) => candidate.capabilities)
        .every(
          (capability) =>
            capability.effect === "read" &&
            (capability.kind === "inspect" ||
              capability.kind === "open-source"),
        ),
    ).toBe(true);
    const serialized = JSON.stringify(candidates);
    expect(serialized).not.toContain("meaningfulChanges");
    expect(serialized).not.toContain('"kind":"watch"');
    expect(serialized).not.toContain('"kind":"prepare"');
    expect(serialized).not.toContain('"status":"action"');
  });

  it("keeps every live candidate tied to admitted evidence and stable record identity", () => {
    const projection = getBuffaloNowProjection(
      "2026-08-24",
      "2026-08-24T18:00:00.000Z",
    );
    const candidates = compileProjectFieldCandidates(
      projection,
      CAPABILITY_CATALOG,
    );
    const repeated = compileProjectFieldCandidates(
      projection,
      CAPABILITY_CATALOG,
    );
    const admittedEvidence = new Set(
      projection.evidence.map(
        (entry) => `${entry.sourceId}:${entry.observedAt}`,
      ),
    );

    expect(candidates).toHaveLength(
      projection.data.jobs.length + projection.data.events.length,
    );
    expect(new Set(candidates.map((candidate) => candidate.id)).size).toBe(
      candidates.length,
    );
    expect(repeated.map((candidate) => candidate.id)).toEqual(
      candidates.map((candidate) => candidate.id),
    );
    expect(
      candidates.every((candidate) =>
        candidate.evidence.every((entry) =>
          admittedEvidence.has(`${entry.sourceId}:${entry.observedAt}`),
        ),
      ),
    ).toBe(true);
  });
});

describe("selectProjectFieldCandidates", () => {
  it("ranks grounded lexical matches and breaks equal scores by stable identity", () => {
    const opening = compileProjectFieldCandidates(
      PROJECTION,
      CAPABILITY_CATALOG,
    )[0]!;
    const event: ProjectFieldCandidate = {
      ...opening,
      id: "events.event:manufacturing-meetup",
      moduleId: "events",
      recordId: "manufacturing-meetup",
      recordType: "events.event",
      payload: {
        kind: "event",
        record: {
          id: "manufacturing-meetup",
          seriesKey: "manufacturing-meetup",
          name: "Manufacturing meetup",
          host: "Local manufacturers",
          organizationId: "organization:local-manufacturers",
          venue: "Buffalo",
          placeId: null,
          audience: "Manufacturers",
          type: "Meetup",
          dateOrCadence: "September 2026",
          startDate: "2026-09-01",
          upcomingDate: "2026-09-01",
          timing: null,
          isRecurring: false,
          sourceId: "source:manufacturing-meetup",
          sourceUrl: "https://example.com/manufacturing-meetup",
          checkedAt: "2026-08-31T14:00:00.000Z",
          detailPath: "/events/manufacturing-meetup",
          imagePath: null,
          imageAlt: null,
          imageSourceUrl: null,
        },
      },
      label: "Manufacturing meetup",
      summary: "A gathering for local manufacturers.",
    };
    const unrelated: ProjectFieldCandidate = {
      ...opening,
      id: "jobs.opening:staff-accountant",
      recordId: "staff-accountant",
      label: "Staff Accountant",
      summary: "Staff Accountant at a regional bank.",
      facts: [],
    };

    expect(
      selectProjectFieldCandidates(
        [unrelated, event, opening],
        "manufacturing controls",
      ).map((candidate) => candidate.id),
    ).toEqual(["jobs.opening:opening-41", "events.event:manufacturing-meetup"]);
  });

  it("returns no candidates when intent has no meaningful grounded match", () => {
    const candidates = compileProjectFieldCandidates(
      PROJECTION,
      CAPABILITY_CATALOG,
    );

    expect(
      selectProjectFieldCandidates(candidates, "what are you working on"),
    ).toEqual([]);
    expect(
      selectProjectFieldCandidates(candidates, "ceramics residency"),
    ).toEqual([]);
  });

  it("matches bounded morphological variants in ordinary Project intent", () => {
    const opening = compileProjectFieldCandidates(
      PROJECTION,
      CAPABILITY_CATALOG,
    )[0]!;
    const candidates: readonly ProjectFieldCandidate[] = [
      {
        ...opening,
        id: "jobs.opening:control-systems",
        recordId: "control-systems",
        label: "Control systems",
        summary: "Control systems role.",
        facts: [],
      },
      {
        ...opening,
        id: "jobs.opening:manufacturing-process",
        recordId: "manufacturing-process",
        label: "Manufacturing process",
        summary: "Manufacturing process role.",
        facts: [],
      },
    ];

    expect(
      selectProjectFieldCandidates(
        candidates,
        "controls software for small manufacturers",
      ).map((candidate) => candidate.id),
    ).toEqual([
      "jobs.opening:control-systems",
      "jobs.opening:manufacturing-process",
    ]);
  });

  it("admits domain records for ordinary job-seeking intent", () => {
    const candidates = compileProjectFieldCandidates(
      PROJECTION,
      CAPABILITY_CATALOG,
    );

    expect(
      selectProjectFieldCandidates(candidates, "find a job").map(
        (candidate) => candidate.id,
      ),
    ).toEqual(["jobs.opening:opening-41"]);
    expect(
      selectProjectFieldCandidates(candidates, "I need work").map(
        (candidate) => candidate.id,
      ),
    ).toEqual(["jobs.opening:opening-41"]);
  });

  it("never exceeds the 24-candidate model packet limit", () => {
    const opening = compileProjectFieldCandidates(
      PROJECTION,
      CAPABILITY_CATALOG,
    )[0]!;
    const candidates = Array.from({ length: 40 }, (_, index) => ({
      ...opening,
      id: `jobs.opening:manufacturing-${String(index).padStart(2, "0")}`,
      recordId: `manufacturing-${index}`,
      label: `Manufacturing role ${index}`,
    }));

    const selected = selectProjectFieldCandidates(
      candidates.toReversed(),
      "manufacturing",
      100,
    );

    expect(selected).toHaveLength(24);
    expect(selected.map((candidate) => candidate.id)).toEqual(
      candidates.slice(0, 24).map((candidate) => candidate.id),
    );
  });
});
