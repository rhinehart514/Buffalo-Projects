import { describe, expect, it } from "vitest";

import {
  compileObjectInspector,
  compileProjectField,
  InvalidProjectFieldInterpretationError,
  type CompileProjectFieldInput,
} from "./projectField";

const INPUT: CompileProjectFieldInput = {
  scope: {
    kind: "working-context",
    contextId: "ctx-building-inspection",
    retention: "ephemeral",
  },
  generatedAt: "2026-08-31T16:00:00.000Z",
  contextSummary: "Building inspection software for small manufacturers",
  candidates: [
    {
      id: "jobs.opening:acme-inspection-engineer",
      moduleId: "jobs",
      recordId: "acme-inspection-engineer",
      recordType: "jobs.opening",
      payload: {
        kind: "job",
        record: {
          id: "acme-inspection-engineer",
          title: "Inspection Engineer",
          employer: "ACME Robotics",
          organizationId: "organization:acme",
          location: "Cheektowaga, NY",
          city: "Cheektowaga",
          pay: null,
          deadline: null,
          applicationUrl: "https://example.com/jobs/acme-inspection-engineer",
          sourceId: "source.acme-site",
          sourceUrl: "https://example.com/jobs/acme-inspection-engineer",
          sourceName: "ACME Careers",
          checkedAt: "2026-08-31T14:00:00.000Z",
          detailPath: "/jobs/acme-inspection-engineer",
          image: null,
          employerPath: "/jobs/employer/acme-robotics",
          locationPath: "/jobs/location/cheektowaga",
          sectorPath: "/jobs/sector/manufacturing",
        },
      },
      label: "Inspection Engineer",
      summary: "Inspection Engineer at ACME Robotics.",
      detailPath: "/jobs/acme-inspection-engineer",
      facts: [
        {
          id: "focus",
          label: "Focus",
          value: "Robotic inspection",
          evidenceSourceIds: ["source.acme-site"],
        },
      ],
      evidence: [
        {
          sourceId: "source.acme-site",
          observedAt: "2026-08-31T14:00:00.000Z",
          claimIds: ["claim.acme-focus"],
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
  changes: [
    {
      id: "change.acme-openings",
      subjectCandidateId: "jobs.opening:acme-inspection-engineer",
      kind: "openings-added",
      summary: "ACME added 14 engineering openings.",
      observedAt: "2026-08-31T14:00:00.000Z",
      evidenceSourceIds: ["source.acme-site"],
    },
  ],
  interpretation: {
    matches: [
      {
        candidateId: "jobs.opening:acme-inspection-engineer",
        fit: "direct",
        whyItMatters: "Its inspection focus overlaps the project problem.",
        evidenceSourceIds: ["source.acme-site"],
        uncertainties: ["No public evidence that ACME wants a pilot."],
      },
    ],
    meaningfulChanges: [
      {
        changeId: "change.acme-openings",
        whyItMatters: "The openings suggest current engineering activity.",
        evidenceSourceIds: ["source.acme-site"],
      },
    ],
    moves: [
      {
        candidateId: "jobs.opening:acme-inspection-engineer",
        capabilityId: "jobs.find-opening",
        title: "Inspect the source-owned opening",
        rationale: "The inspection overlap makes the source worth reviewing.",
        impact: "high",
        effort: "low",
        timing: "now",
        evidenceSourceIds: ["source.acme-site"],
        uncertainty: "ACME has not publicly requested pilots.",
      },
    ],
  },
};

describe("Project Field query projections", () => {
  it("compiles contextual relevance, changes, and moves without creating Actions", () => {
    const compiled = compileProjectField(INPUT);

    expect(compiled.projectField).toMatchObject({
      kind: "project-field",
      scope: { kind: "working-context", retention: "ephemeral" },
      data: {
        matches: [
          {
            candidate: { id: "jobs.opening:acme-inspection-engineer" },
            fit: "direct",
          },
        ],
      },
    });
    expect(compiled.meaningfulChanges.data.changes[0]).toMatchObject({
      change: { id: "change.acme-openings" },
      subject: { id: "jobs.opening:acme-inspection-engineer" },
    });
    expect(compiled.strongestMoves.data.moves[0]).toMatchObject({
      rank: 1,
      status: "recommendation",
      capability: {
        id: "jobs.find-opening",
        effect: "read",
      },
    });
    expect(Object.isFrozen(compiled.strongestMoves.data.moves[0])).toBe(true);
  });

  it("builds the selected Object Inspector from the same compiled truth", () => {
    const compiled = compileProjectField(INPUT);
    const inspector = compileObjectInspector(
      compiled,
      "jobs.opening:acme-inspection-engineer",
    );

    expect(inspector).toMatchObject({
      kind: "object-inspector",
      data: {
        object: { label: "Inspection Engineer" },
        relevance: { fit: "direct" },
        recentChanges: [{ change: { id: "change.acme-openings" } }],
      },
    });
    expect(compileObjectInspector(compiled, "missing")).toBeNull();
  });

  it("fails closed when a model invents evidence or a capability", () => {
    expect(() =>
      compileProjectField({
        ...INPUT,
        interpretation: {
          ...INPUT.interpretation,
          moves: [
            {
              ...INPUT.interpretation.moves[0]!,
              capabilityId: "jobs.contact-directly",
              evidenceSourceIds: ["source.invented"],
            },
          ],
        },
      }),
    ).toThrow(InvalidProjectFieldInterpretationError);
  });

  it("fails closed on vacuous interpretation even behind a typed runner", () => {
    expect(() =>
      compileProjectField({
        ...INPUT,
        interpretation: {
          ...INPUT.interpretation,
          matches: [
            {
              ...INPUT.interpretation.matches[0]!,
              whyItMatters: "   ",
            },
          ],
        },
      }),
    ).toThrow(/requires whyItMatters/u);
  });

  it("does not rank a move for an object omitted from the Project Field", () => {
    expect(() =>
      compileProjectField({
        ...INPUT,
        interpretation: {
          ...INPUT.interpretation,
          matches: [],
        },
      }),
    ).toThrow(
      /move references unmatched candidate jobs\.opening:acme-inspection-engineer/u,
    );
  });

  it("does not duplicate one observed change in a return brief", () => {
    expect(() =>
      compileProjectField({
        ...INPUT,
        interpretation: {
          ...INPUT.interpretation,
          meaningfulChanges: [
            INPUT.interpretation.meaningfulChanges[0]!,
            INPUT.interpretation.meaningfulChanges[0]!,
          ],
        },
      }),
    ).toThrow(/meaningful changes repeat change\.acme-openings/u);
  });

  it("rejects public scope for private Project-conditioned relevance", () => {
    // SAFETY: This deliberately crosses the compile-time scope boundary to verify the runtime fail-closed contract.
    expect(() =>
      compileProjectField({
        ...INPUT,
        scope: { kind: "public" } as never,
      }),
    ).toThrow(/project-field requires working-context or Project scope/u);
  });
});
