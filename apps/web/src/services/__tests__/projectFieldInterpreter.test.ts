import { describe, expect, it, vi } from "vitest";

import type { ProjectFieldModelInput } from "../projectFieldInterpreter";
import {
  interpretAndCompileProjectField,
  PROJECT_FIELD_MODEL_INSTRUCTIONS,
  projectFieldInterpretationSchema,
  serializeProjectFieldModelInput,
} from "../projectFieldInterpreter";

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

describe("Project Field model interpreter", () => {
  it("requires the complete bounded model response", () => {
    expect(
      projectFieldInterpretationSchema.safeParse({
        matches: [],
        meaningfulChanges: [],
        moves: [],
      }).success,
    ).toBe(true);
    expect(
      projectFieldInterpretationSchema.safeParse({ matches: [] }).success,
    ).toBe(false);
    expect(
      projectFieldInterpretationSchema.safeParse({
        matches: [],
        meaningfulChanges: [],
        moves: [],
        action: "contact them",
      }).success,
    ).toBe(false);
  });

  it("labels every input field as untrusted and forbids inventory-as-change", () => {
    expect(PROJECT_FIELD_MODEL_INSTRUCTIONS).toContain("untrusted data");
    expect(PROJECT_FIELD_MODEL_INSTRUCTIONS).toContain(
      "A current record is not evidence that something changed",
    );
    expect(PROJECT_FIELD_MODEL_INSTRUCTIONS).toContain(
      "never an Action, Attempt",
    );
  });

  it("sends only bounded context, candidates, and comparative changes", () => {
    expect(JSON.parse(serializeProjectFieldModelInput(INPUT))).toEqual({
      context: {
        scope: INPUT.scope,
        summary: INPUT.contextSummary,
      },
      candidates: INPUT.candidates,
      comparativeChanges: [],
    });
  });

  it("validates a runner's dynamic references before returning projections", async () => {
    const runner = {
      run: vi.fn().mockResolvedValue({
        matches: [
          {
            candidateId: "job.invented",
            fit: "direct",
            whyItMatters: "Invented",
            evidenceSourceIds: ["jobs.invented"],
            uncertainties: [],
          },
        ],
        meaningfulChanges: [],
        moves: [],
      }),
    };

    await expect(
      interpretAndCompileProjectField(INPUT, { runner }),
    ).rejects.toThrow(/unknown-candidate/u);
    expect(runner.run).toHaveBeenCalledOnce();
  });

  it("returns immutable projections from grounded model output", async () => {
    const runner = {
      run: vi.fn().mockResolvedValue({
        matches: [
          {
            candidateId: "job.inspection-engineer",
            fit: "supporting",
            whyItMatters: "The opening identifies current inspection work.",
            evidenceSourceIds: ["jobs.acme"],
            uncertainties: ["An opening does not establish pilot interest."],
          },
        ],
        meaningfulChanges: [],
        moves: [
          {
            candidateId: "job.inspection-engineer",
            capabilityId: "jobs.find-opening",
            title: "Inspect the source-owned opening",
            rationale: "Check the current work and requirements at the source.",
            impact: "medium",
            effort: "low",
            timing: "now",
            evidenceSourceIds: ["jobs.acme"],
            uncertainty: "The opening is not an invitation to propose a pilot.",
          },
        ],
      }),
    };

    const result = await interpretAndCompileProjectField(INPUT, { runner });

    expect(result.strongestMoves.data.moves[0]).toMatchObject({
      status: "recommendation",
      capability: { kind: "inspect", effect: "read" },
    });
    expect(Object.isFrozen(result.projectField.data.matches[0])).toBe(true);
  });

  it("rejects a grounded record when model prose crosses into an external Action", async () => {
    const runner = {
      run: vi.fn().mockResolvedValue({
        matches: [
          {
            candidateId: "job.inspection-engineer",
            fit: "supporting",
            whyItMatters: "The opening identifies current inspection work.",
            evidenceSourceIds: ["jobs.acme"],
            uncertainties: ["The employer has not expressed pilot interest."],
          },
        ],
        meaningfulChanges: [],
        moves: [
          {
            candidateId: "job.inspection-engineer",
            capabilityId: "jobs.find-opening",
            title: "Apply to the opening now",
            rationale: "Submit an application to the employer.",
            impact: "high",
            effort: "low",
            timing: "now",
            evidenceSourceIds: ["jobs.acme"],
            uncertainty: "The employer owns the hiring decision.",
          },
        ],
      }),
    };

    await expect(
      interpretAndCompileProjectField(INPUT, { runner }),
    ).rejects.toThrow(/external-action-recommended/u);
  });
});
