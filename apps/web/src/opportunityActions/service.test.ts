import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  createOpportunityActionService,
  outcomeReviewSchema,
  type JourneyRepository,
} from "./service";
import type {
  ActionJourney,
  ActionOpportunity,
  StarterArtifact,
} from "./contracts";

import { projectSchema } from "@buffalo/schema";
import {
  recordActionSchema,
  startActionSchema,
  type OpportunityVerification,
} from "./contracts";
import type { OpportunityActionDependencies } from "./service";

const opportunity: ActionOpportunity = {
  schemaVersion: 1,
  id: "public-project",
  revision: 1,
  title: "Build a useful regional tool",
  summary:
    "Published data provides a starting point; demand is not established.",
  region: "WNY",
  opportunityType: "Unexpected publisher-defined type",
  origin: "build-invitation",
  who: "A willing builder",
  actionLabel: "Start building",
  expectedOutput: "A working source-attributed tool",
  deadline: null,
  validUntil: "2027-01-01T00:00:00.000Z",
  eligibility: [],
  constraints: [],
  hypotheses: ["Someone might find it useful."],
  sources: [
    {
      id: "s",
      label: "Official source",
      url: "https://data.example.org/source",
      checks: [{ kind: "text-includes", expected: "Official public input" }],
      facts: ["Official public input"],
      limitations: [],
    },
  ],
  steps: [
    {
      id: "investigate",
      title: "Investigate",
      instruction: "Inspect source and record a concrete finding",
      evidenceRequired: "Your source-backed finding",
    },
  ],
  skills: ["mapping"],
  starter: {
    kind: "research-workbook",
    datasets: [],
    questions: [],
    notes: [],
  },
  discovery: {
    recordIds: [],
    observationIds: [],
    reasoning: "Direct input is available",
  },
};
const artifact: StarterArtifact = {
  filename: "starter.html",
  mimeType: "text/html",
  content: "<!doctype html><p>Working starting point</p>",
  sha256: "sha",
  generatedAt: "2026-11-04T00:00:00.000Z",
  sourceIds: ["s"],
};
const project = projectSchema.parse({
  id: "project-1",
  builderId: "owner",
  title: "My mapping Project",
  description: "Mapping with public data",
  privacy: "private",
  primarySkills: ["mapping"],
  createdAt: new Date("2026-11-04T00:00:00Z"),
  lastActiveAt: new Date("2026-11-04T00:00:00Z"),
});
let records: Map<
  string,
  {
    journey: ActionJourney;
    artifact: StarterArtifact;
    metricsEligible: boolean;
  }
>;
function setup(overrides: Partial<OpportunityActionDependencies> = {}) {
  const repository: JourneyRepository = {
    get: async (owner, id) => records.get(`${owner}/${id}`) ?? null,
    list: async (owner) =>
      [...records.values()].filter((r) => r.journey.ownerId === owner),
    create: async (owner, record) => {
      const key = `${owner}/${record.journey.id}`;
      if (!records.has(key)) {
        records.set(key, structuredClone(record));
      }
      return records.get(key)!;
    },
    append: async (owner, id, event) => {
      const record = records.get(`${owner}/${id}`)!;
      if (!record.journey.events.some((e) => e.id === event.id)) {
        record.journey.events.push(event);
      }
      return record.journey;
    },
    reviewOutcome: async (owner, id, eventId, receipt) => {
      const record = records.get(`${owner}/${id}`)!;
      record.journey.events = record.journey.events.map((event) =>
        event.id === eventId
          ? {
              ...event,
              verification:
                receipt.decision === "verify"
                  ? "operator-verified"
                  : "self-reported",
            }
          : event,
      );
      return record.journey;
    },
    scoreboardRecords: async () => [...records.values()],
  };
  const createProject = vi.fn<OpportunityActionDependencies["createProject"]>(
    async () => project,
  );
  const workEntry = vi.fn<OpportunityActionDependencies["workEntry"]>(
    async () => ({ id: "entry", created: true }),
  );
  const verify = vi.fn<OpportunityActionDependencies["verify"]>(
    async (): Promise<OpportunityVerification> => ({
      status: "verified",
      checkedAt: "2026-11-04T00:00:00.000Z",
      reasons: [],
      sources: [],
    }),
  );
  const checkArtifact = vi.fn(async () => true);
  const readProject = vi.fn(async (owner: string, id: string) =>
    owner === "owner" && id === project.id ? project : null,
  );
  const service = createOpportunityActionService({
    repository,
    getOpportunity: (id) => (id === opportunity.id ? opportunity : undefined),
    listCatalog: () => [opportunity],
    verify,
    artifact: async () => artifact,
    readProject,
    listProjects: async () => [project],
    createProject,
    workEntry,
    checkArtifact,
    metricsEligible: async (owner) => owner === "owner",
    now: () => new Date("2026-11-04T00:00:00.000Z"),
    ...overrides,
  });
  return {
    service,
    createProject,
    workEntry,
    verify,
    checkArtifact,
    readProject,
  };
}
beforeEach(() => {
  records = new Map();
});
describe("owner-authorized opportunity work", () => {
  it("counts current published offers without promoting build hypotheses or unavailable offers", async () => {
    const { service } = setup({
      listCatalog: () => [
        { ...opportunity, id: "published", origin: "published-offer" },
        opportunity,
        { ...opportunity, id: "unavailable", origin: "published-offer" },
      ],
      verify: async (item) => ({
        status: item.id === "unavailable" ? "unavailable" : "verified",
        checkedAt: "2026-11-04T00:00:00.000Z",
        reasons: [],
        sources: [],
      }),
    });
    expect((await service.getActionScoreboard()).verifiedOpportunities).toBe(1);
  });
  it("creates a private Project and a private agent draft, retaining a usable artifact without counting activation", async () => {
    const { service, createProject, workEntry } = setup();
    const result = await service.startAction("owner", {
      opportunityId: opportunity.id,
      consent: true,
    });
    expect(createProject.mock.calls[0]?.[1]).toMatchObject({
      privacy: "private",
    });
    expect(workEntry.mock.calls[0]?.[2]).toMatchObject({
      source: "agent",
      visibility: "private",
      agentDrafted: true,
    });
    expect(await service.readStarter("owner", result.journey.id)).toEqual(
      artifact,
    );
    expect(await service.getActionScoreboard()).toMatchObject({
      verifiedOpportunities: 0,
      buildersActivated: 0,
      thingsCreated: 0,
      realOutcomes: 0,
    });
  });
  it("requires explicit consent and fresh evidence before any Project or WorkEntry is created", async () => {
    const { service, createProject, verify } = setup();
    expect(
      startActionSchema.safeParse({
        opportunityId: opportunity.id,
        consent: false,
      }).success,
    ).toBe(false);
    verify.mockResolvedValueOnce({
      status: "expired",
      checkedAt: "",
      reasons: [],
      sources: [],
    });
    await expect(
      service.startAction("owner", {
        opportunityId: opportunity.id,
        consent: true,
      }),
    ).rejects.toThrow("fresh evidence");
    expect(createProject).not.toHaveBeenCalled();
  });
  it("retries the same operation without duplicating Project, draft or journey", async () => {
    const { service, createProject, workEntry } = setup();
    const a = await service.startAction("owner", {
      opportunityId: opportunity.id,
      consent: true,
    });
    const b = await service.startAction("owner", {
      opportunityId: opportunity.id,
      consent: true,
    });
    expect(a.journey.id).toBe(b.journey.id);
    expect(createProject).toHaveBeenCalledTimes(1);
    expect(workEntry).toHaveBeenCalledTimes(1);
    expect(records.size).toBe(1);
  });
  it("does not use another owner Project or expose another owner starter/journey", async () => {
    const { service, createProject } = setup();
    await expect(
      service.startAction("outsider", {
        opportunityId: opportunity.id,
        consent: true,
        projectId: project.id,
      }),
    ).rejects.toThrow("own Project");
    expect(createProject).not.toHaveBeenCalled();
    const started = await service.startAction("owner", {
      opportunityId: opportunity.id,
      consent: true,
    });
    expect(await service.listActionJourneys("outsider")).toEqual([]);
    await expect(
      service.readStarter("outsider", started.journey.id),
    ).rejects.toThrow("unavailable");
    await expect(
      service.recordActionProgress("outsider", started.journey.id, {
        kind: "progress",
        stepId: "investigate",
        note: "I performed meaningful research with evidence.",
      }),
    ).rejects.toThrow("unavailable");
  });
  it("rejects unknown steps, short notes and unreachable artifact links", async () => {
    const { service, checkArtifact } = setup();
    const { journey } = await service.startAction("owner", {
      opportunityId: opportunity.id,
      consent: true,
    });
    await expect(
      service.recordActionProgress("owner", journey.id, {
        kind: "progress",
        stepId: "fake",
        note: "This is long enough but not a real step.",
      }),
    ).rejects.toThrow("Unknown work step");
    await expect(
      service.recordActionProgress("owner", journey.id, {
        kind: "progress",
        stepId: "investigate",
        note: "click",
      }),
    ).rejects.toThrow();
    checkArtifact.mockResolvedValueOnce(false);
    await expect(
      service.recordActionProgress("owner", journey.id, {
        kind: "artifact",
        url: "https://example.org/project",
        note: "I created a real working public prototype.",
      }),
    ).rejects.toThrow("reachable");
    expect((await service.listActionJourneys("owner"))[0]?.events).toHaveLength(
      0,
    );
  });
  it("counts meaningful owner progress once and treats identical retries idempotently", async () => {
    const { service } = setup();
    const { journey } = await service.startAction("owner", {
      opportunityId: opportunity.id,
      consent: true,
    });
    const input = {
      kind: "progress" as const,
      stepId: "investigate",
      note: "I inspected the source and documented its actual limitations.",
    };
    await service.recordActionProgress("owner", journey.id, input);
    await service.recordActionProgress("owner", journey.id, input);
    expect((await service.listActionJourneys("owner"))[0]?.events).toHaveLength(
      1,
    );
    expect(await service.getActionScoreboard()).toMatchObject({
      buildersActivated: 1,
      thingsCreated: 0,
      realOutcomes: 0,
    });
  });
  it("counts movement only from events inside the 30-day window", async () => {
    let clock = new Date("2026-11-04T00:00:00.000Z");
    const { service } = setup({ now: () => clock });
    const { journey } = await service.startAction("owner", {
      opportunityId: opportunity.id,
      consent: true,
    });
    await service.recordActionProgress("owner", journey.id, {
      kind: "progress",
      stepId: "investigate",
      note: "I inspected the source and documented its actual limitations.",
    });
    expect(await service.getActionScoreboard()).toMatchObject({
      buildersActivated: 1,
      recent: { windowDays: 30, buildersActivated: 1 },
    });
    clock = new Date("2026-12-14T00:00:00.000Z");
    expect(await service.getActionScoreboard()).toMatchObject({
      buildersActivated: 1,
      recent: { windowDays: 30, buildersActivated: 0 },
    });
  });
  it("distinguishes reachable artifacts, reported outcomes and operator-verified outcomes", async () => {
    const { service } = setup();
    const { journey } = await service.startAction("owner", {
      opportunityId: opportunity.id,
      consent: true,
    });
    await service.recordActionProgress("owner", journey.id, {
      kind: "artifact",
      url: "https://example.org/project",
      note: "I tested and published this useful prototype.",
    });
    await service.recordActionProgress("owner", journey.id, {
      kind: "outcome",
      outcome: "First user",
      note: "Someone told me they tried the working tool.",
    });
    expect(await service.getActionScoreboard()).toMatchObject({
      buildersActivated: 1,
      thingsCreated: 1,
      realOutcomes: 0,
      selfReportedOutcomes: 1,
    });
    expect(
      recordActionSchema.safeParse({
        kind: "outcome",
        outcome: "Funding",
        note: "I claim this funding outcome is verified.",
        verification: "operator-verified",
      }).success,
    ).toBe(false);
  });
  it("matches only the signed-in owner Projects with lexical reasons and no eligibility claim", async () => {
    const { service } = setup();
    expect(await service.matches("owner")).toEqual([
      {
        opportunityId: opportunity.id,
        projectId: project.id,
        projectTitle: project.title,
        reasons: ["Your Project mentions mapping"],
        eligibility: "Not determined. Check the published conditions.",
      },
    ]);
    expect(await service.matches("outsider")).toEqual([]);
  });
  it("keeps excluded fixture/admin events out of business outcome counts", async () => {
    const { service } = setup();
    const { journey } = await service.startAction("owner", {
      opportunityId: opportunity.id,
      consent: true,
    });
    await service.recordActionProgress("owner", journey.id, {
      kind: "progress",
      stepId: "investigate",
      note: "This is only synthetic acceptance evidence.",
    });
    for (const record of records.values()) {
      record.metricsEligible = false;
    }
    expect(await service.getActionScoreboard()).toMatchObject({
      buildersActivated: 0,
      thingsCreated: 0,
      realOutcomes: 0,
    });
  });
  it("allows explicit operator review and revocation while preserving separately reported outcomes", async () => {
    const { service, checkArtifact } = setup();
    const { journey } = await service.startAction("owner", {
      opportunityId: opportunity.id,
      consent: true,
    });
    const reported = await service.recordActionProgress("owner", journey.id, {
      kind: "outcome",
      outcome: "Funding awarded",
      note: "The institution sent a documented grant award notice.",
    });
    const eventId = reported.events[0]!.id;
    const review = {
      ownerId: "owner",
      journeyId: journey.id,
      eventId,
      decision: "verify" as const,
      evidenceUrl: "https://example.org/award",
      note: "Reviewed the actual award notice and its named recipient.",
    };
    checkArtifact.mockResolvedValueOnce(false);
    await expect(
      service.reviewActionOutcome("operator", review),
    ).rejects.toThrow("reachable evidence");
    expect((await service.getActionScoreboard()).realOutcomes).toBe(0);
    await service.reviewActionOutcome("operator", review);
    expect(await service.getActionScoreboard()).toMatchObject({
      realOutcomes: 1,
      selfReportedOutcomes: 0,
    });
    await service.reviewActionOutcome("operator", {
      ...review,
      decision: "revoke",
      note: "The cited award has been withdrawn by the institution.",
    });
    expect(await service.getActionScoreboard()).toMatchObject({
      realOutcomes: 0,
      selfReportedOutcomes: 1,
    });
  });
  it("keeps API-key work agent-drafted and out of activation until the owner confirms", async () => {
    const { service, workEntry } = setup();
    const { journey } = await service.startAction("owner", {
      opportunityId: opportunity.id,
      consent: true,
    });
    const action = {
      kind: "progress" as const,
      stepId: "investigate",
      note: "The agent researched source constraints and prepared this finding.",
    };
    await service.recordActionProgress("owner", journey.id, action, "agent");
    await service.recordActionProgress(
      "owner",
      journey.id,
      {
        kind: "artifact",
        url: "https://example.org/agent-draft",
        note: "The agent built a working draft that awaits owner acceptance.",
      },
      "agent",
    );
    await service.recordActionProgress(
      "owner",
      journey.id,
      {
        kind: "outcome",
        outcome: "A possible user",
        note: "The agent suspects this may have reached a potential user.",
      },
      "agent",
    );
    expect(workEntry.mock.calls.at(-1)?.[2]).toMatchObject({
      source: "agent",
      agentDrafted: true,
      visibility: "private",
    });
    expect(await service.getActionScoreboard()).toMatchObject({
      buildersActivated: 0,
      thingsCreated: 0,
      selfReportedOutcomes: 0,
      realOutcomes: 0,
    });
    await service.recordActionProgress("owner", journey.id, action, "owner");
    expect(await service.getActionScoreboard()).toMatchObject({
      buildersActivated: 1,
      thingsCreated: 0,
    });
    expect(
      (await service.listActionJourneys("owner"))[0]?.events.filter(
        (e) => e.kind === "progress",
      ),
    ).toHaveLength(2);
  });
  it("provides a scoped private brief without exposing other owner project context", async () => {
    const { service } = setup();
    const { journey } = await service.startAction("owner", {
      opportunityId: opportunity.id,
      consent: true,
    });
    expect(await service.readActionBrief("owner", journey.id)).toMatchObject({
      project: { title: project.title, description: project.description },
      authorization: {
        ownerId: "owner",
        scope: ["research", "prepare-artifact"],
        forbidden: expect.arrayContaining([
          "outreach",
          "submit-applications",
          "spend-money",
          "publish",
        ]),
      },
    });
    await expect(
      service.readActionBrief("outsider", journey.id),
    ).rejects.toThrow("unavailable");
  });
  it("rejects non-HTTP, credential-bearing and oversized evidence before any history or WorkEntry mutation", async () => {
    const { service, workEntry, checkArtifact } = setup();
    const { journey } = await service.startAction("owner", {
      opportunityId: opportunity.id,
      consent: true,
    });
    const baseline = structuredClone(
      (await service.listActionJourneys("owner"))[0],
    );
    const existingWrites = workEntry.mock.calls.length;
    for (const url of [
      "mailto:person@example.com",
      "javascript:alert(1)",
      "ftp://example.org/file",
      "https://user:secret@example.org/evidence",
      `https://example.org/${"a".repeat(2050)}`,
    ]) {
      await expect(
        service.recordActionProgress("owner", journey.id, {
          kind: "outcome",
          outcome: "Funding",
          note: "I received a funding notice with supporting evidence.",
          evidenceUrl: url,
        }),
      ).rejects.toThrow();
      await expect(
        service.recordActionProgress("owner", journey.id, {
          kind: "artifact",
          url,
          note: "I built a working artifact and published the result.",
        }),
      ).rejects.toThrow();
      expect(
        outcomeReviewSchema.safeParse({
          ownerId: "owner",
          journeyId: journey.id,
          eventId: "a".repeat(40),
          decision: "verify",
          evidenceUrl: url,
          note: "Reviewed the supporting evidence for this outcome.",
        }).success,
      ).toBe(false);
    }
    expect((await service.listActionJourneys("owner"))[0]).toEqual(baseline);
    expect(workEntry).toHaveBeenCalledTimes(existingWrites);
    expect(checkArtifact).not.toHaveBeenCalled();
  });
});
