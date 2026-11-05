import { describe, expect, it } from "vitest";
import { z } from "zod";

import { choiceAnswer, fakeJev, scoreAnswer } from "@/test/fakeJev";

import type { ProjectFieldModelInput } from "@/intelligence/projectField/interpreter";
import {
  FIT_CHOICES,
  interpretAndCompileProjectField,
  interpretProjectField,
  recordTiming,
} from "@/intelligence/projectField/interpreter";

const INPUT: ProjectFieldModelInput = {
  scope: {
    kind: "working-context",
    contextId: "ctx-1",
    retention: "ephemeral",
  },
  generatedAt: "2026-08-31T18:00:00.000Z",
  contextSummary: "Build inspection software for manufacturers",
  candidates: [
    {
      id: "job.inspection-engineer",
      moduleId: "jobs",
      recordId: "inspection-engineer",
      recordType: "jobs.opening",
      payload: {
        kind: "job",
        record: {
          id: "inspection-engineer",
          title: "Inspection engineer",
          employer: "ACME",
          organizationId: "organization:acme",
          location: "Cheektowaga, NY",
          city: "Cheektowaga",
          pay: null,
          deadline: null,
          applicationUrl: "https://example.com/jobs/inspection-engineer",
          sourceId: "jobs.acme",
          sourceUrl: "https://example.com/jobs/inspection-engineer",
          sourceName: "ACME Careers",
          checkedAt: "2026-08-31T17:00:00.000Z",
          detailPath: "/jobs/inspection-engineer",
          image: null,
          employerPath: "/jobs/employer/acme",
          locationPath: "/jobs/location/cheektowaga",
          sectorPath: "/jobs/sector/manufacturing",
        },
      },
      label: "Inspection engineer",
      summary: "A current source-owned opening.",
      detailPath: "/jobs/inspection-engineer",
      facts: [],
      evidence: [
        {
          sourceId: "jobs.acme",
          observedAt: "2026-08-31T17:00:00.000Z",
        },
      ],
      capabilities: [
        {
          id: "jobs.find-opening",
          kind: "inspect",
          label: "Resolve one published opening",
          effect: "read",
        },
      ],
    },
  ],
  changes: [],
};

type Rating = [
  fit: (typeof FIT_CHOICES)[number],
  impact: number,
  confidence?: number,
];

/** Jev's answers by record name. */
function jevRating(ratings: ReadonlyMap<string, Rating>) {
  return fakeJev((request) => {
    const { record } = z
      .object({ record: z.object({ name: z.string() }) })
      .parse(request.state);
    const [fit, impact, confidence = 0.9] = ratings.get(record.name) ?? [
      "unrelated",
      0,
    ];
    return {
      fit: { ...choiceAnswer(FIT_CHOICES, fit), confidence },
      impact: scoreAnswer(impact),
      effort: scoreAnswer(0.3),
    };
  });
}

function withCandidates(names: readonly string[]): ProjectFieldModelInput {
  const [template] = INPUT.candidates;
  return {
    ...INPUT,
    candidates: names.map((name, index) => ({
      ...template!,
      id: `job.${index}`,
      recordId: `job-${index}`,
      label: name,
    })),
  };
}

describe("Project Field decisions by Jev", () => {
  it("matches by the fit gate and orders at most three moves by expected impact", async () => {
    const input = withCandidates([
      "Unrelated",
      "Unsure",
      "Direct 1.2",
      "Direct 0.9",
      "Supporting 1.8",
      "Conditional 1.5",
      "Supporting 0.2",
    ]);
    const jev = jevRating(
      new Map<string, Rating>([
        ["Unsure", ["direct", 2, 0.4]],
        ["Direct 1.2", ["direct", 1.2]],
        ["Direct 0.9", ["direct", 0.9]],
        ["Supporting 1.8", ["supporting", 1.8]],
        ["Conditional 1.5", ["conditional", 1.5]],
        ["Supporting 0.2", ["supporting", 0.2]],
      ]),
    );

    const interpretation = await interpretProjectField(input, jev.run);

    expect(jev.calls).toHaveBeenCalledTimes(7);
    expect(
      interpretation.matches.map((match) => [match.candidateId, match.fit]),
    ).toEqual([
      ["job.2", "direct"],
      ["job.3", "direct"],
      ["job.4", "supporting"],
      ["job.5", "conditional"],
      ["job.6", "supporting"],
    ]);
    expect(
      interpretation.moves.map((move) => [move.candidateId, move.impact]),
    ).toEqual([
      ["job.4", "high"],
      ["job.5", "high"],
      ["job.2", "medium"],
    ]);
    // Timing is code's: this opening states no deadline.
    expect(interpretation.moves[0]).toEqual({
      candidateId: "job.4",
      capabilityId: "jobs.find-opening",
      impact: "high",
      effort: "low",
      timing: "soon",
      evidenceSourceIds: ["jobs.acme"],
    });
  });

  it("shows Jev the work and the record's own words, and asks about capability only when there is a choice", async () => {
    const jev = jevRating(new Map());
    await interpretProjectField(INPUT, jev.run);
    const [request] = jev.calls.mock.calls[0]!;

    expect(request.state).toEqual({
      work: INPUT.contextSummary,
      record: {
        kind: "job opening",
        name: "Inspection engineer",
        summary: "A current source-owned opening.",
        facts: {},
      },
    });
    expect(Object.keys(request.questions)).toEqual(["fit", "impact", "effort"]);
  });

  it("returns immutable projections that carry decisions, not prose", async () => {
    const jev = jevRating(
      new Map<string, Rating>([["Inspection engineer", ["supporting", 1]]]),
    );

    const result = await interpretAndCompileProjectField(INPUT, jev.run);

    expect(result.projectField.data.matches[0]).toMatchObject({
      fit: "supporting",
      evidenceSourceIds: ["jobs.acme"],
    });
    expect(result.strongestMoves.data.moves[0]).toMatchObject({
      status: "recommendation",
      impact: "medium",
      capability: { kind: "inspect", effect: "read" },
    });
    expect(Object.isFrozen(result.projectField.data.matches[0])).toBe(true);
  });

  it("rejects an answer outside the decision enums", async () => {
    const jev = fakeJev(() => ({
      fit: { ...choiceAnswer(FIT_CHOICES, "direct"), choice: "perfect" },
      impact: scoreAnswer(2),
      effort: scoreAnswer(0),
    }));

    await expect(interpretProjectField(INPUT, jev.run)).rejects.toThrow();
  });

  it("computes timing from the record's own date", () => {
    const [job] = INPUT.candidates;
    if (job?.moduleId !== "jobs") {
      throw new Error("the fixture candidate is a job");
    }
    const withDeadline = (deadline: string | null) => ({
      ...job,
      payload: { ...job.payload, record: { ...job.payload.record, deadline } },
    });
    expect(recordTiming(withDeadline("2026-09-05"), "2026-08-31")).toBe("now");
    expect(recordTiming(withDeadline("2026-10-15"), "2026-08-31")).toBe("soon");
    expect(recordTiming(withDeadline("2027-01-15"), "2026-08-31")).toBe(
      "watch",
    );
    expect(recordTiming(withDeadline(null), "2026-08-31")).toBe("soon");
  });
});
