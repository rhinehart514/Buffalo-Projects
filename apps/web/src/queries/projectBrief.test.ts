import { describe, expect, it } from "vitest";

import {
  compileObjectInspector,
  compileProjectField,
  type CompileProjectFieldInput,
} from "./projectField";
import { compileProjectBrief } from "./projectBrief";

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
        rationale:
          "The verified inspection overlap makes this worth preparing.",
        impact: "high",
        effort: "low",
        timing: "now",
        evidenceSourceIds: ["source.acme-site"],
        uncertainty: "ACME has not publicly requested pilots.",
      },
    ],
  },
};

describe("Buffalo Project Brief delivery", () => {
  it("delivers the compiled field as one immutable Work Product", () => {
    const compiled = compileProjectField(INPUT);
    const selectedInspector = compileObjectInspector(
      compiled,
      "jobs.opening:acme-inspection-engineer",
    );
    const result = compileProjectBrief({ compiled, selectedInspector });

    expect(result.projectBrief).toMatchObject({
      id: "context.project-brief",
      kind: "project-brief",
      generatedAt: INPUT.generatedAt,
      scope: INPUT.scope,
      evidence: expect.arrayContaining([
        {
          sourceId: "source.acme-site",
          observedAt: "2026-08-31T14:00:00.000Z",
          claimIds: ["claim.acme-focus"],
        },
      ]),
      data: {
        contextSummary: INPUT.contextSummary,
        localPaths: [
          { candidate: { id: "jobs.opening:acme-inspection-engineer" } },
        ],
        meaningfulChanges: [{ change: { id: "change.acme-openings" } }],
        recommendations: [
          {
            status: "recommendation",
            title: "Inspect the source-owned opening",
          },
        ],
        selectedInspector: {
          object: { id: "jobs.opening:acme-inspection-engineer" },
        },
        boundary: {
          kind: "work-product",
          possession: "owner",
          actions: "not-performed",
          results: "not-claimed",
        },
      },
    });
    expect(Object.isFrozen(result.projectBrief.data.localPaths[0])).toBe(true);
    expect(JSON.parse(result.json)).toEqual(result.projectBrief);
  });

  it("renders a portable Markdown brief with freshness, uncertainty, and authority boundaries", () => {
    const compiled = compileProjectField(INPUT);
    const selectedInspector = compileObjectInspector(
      compiled,
      "jobs.opening:acme-inspection-engineer",
    );
    const { markdown } = compileProjectBrief({ compiled, selectedInspector });

    expect(markdown).toContain("# Buffalo Project Brief");
    expect(markdown).toContain(INPUT.contextSummary);
    expect(markdown).toContain("## Possible local paths from current sources");
    expect(markdown).toContain("### Inspection Engineer");
    expect(markdown).toContain(
      "Source `source.acme-site` — observed 2026-08-31T14:00:00.000Z",
    );
    expect(markdown).toContain(
      "Uncertainty: No public evidence that ACME wants a pilot.",
    );
    expect(markdown).toContain("## Meaningful changes");
    expect(markdown).toContain("ACME added 14 engineering openings.");
    expect(markdown).toContain("## Recommended next moves");
    expect(markdown).toContain("1. **Inspect the source-owned opening**");
    expect(markdown).toContain(
      "This is a recommendation. No Action has been performed and no Result is claimed.",
    );
    expect(markdown).toContain(
      "Source Owners and Decision Owners retain authority over their records and decisions.",
    );
    expect(markdown.endsWith("\n")).toBe(true);
  });

  it("fails closed instead of combining projections from different compilations", () => {
    const compiled = compileProjectField(INPUT);

    expect(() =>
      compileProjectBrief({
        compiled: {
          ...compiled,
          strongestMoves: {
            ...compiled.strongestMoves,
            generatedAt: "2026-08-31T17:00:00.000Z",
          },
        },
      }),
    ).toThrow(/must share generatedAt/u);
  });

  it("does not cross a working-context and owner-controlled Project scope", () => {
    const compiled = compileProjectField(INPUT);

    expect(() =>
      compileProjectBrief({
        compiled: {
          ...compiled,
          meaningfulChanges: {
            ...compiled.meaningfulChanges,
            scope: {
              kind: "project",
              projectId: "project.private",
              retention: "owner-controlled",
            },
          },
        },
      }),
    ).toThrow(/must share scope/u);
  });

  it("rejects an Inspector that is not selected from the compiled field", () => {
    const compiled = compileProjectField(INPUT);
    const inspector = compileObjectInspector(
      compiled,
      "jobs.opening:acme-inspection-engineer",
    );
    if (!inspector) {
      throw new Error("fixture Inspector is required");
    }

    expect(() =>
      compileProjectBrief({
        compiled,
        selectedInspector: {
          ...inspector,
          data: {
            ...inspector.data,
            object: { ...inspector.data.object, id: "organization.other" },
          },
        },
      }),
    ).toThrow(/selected Inspector/u);
  });

  it("rejects Inspector relevance that diverges from the compiled field", () => {
    const compiled = compileProjectField(INPUT);
    const inspector = compileObjectInspector(
      compiled,
      "jobs.opening:acme-inspection-engineer",
    );
    if (!inspector || !inspector.data.relevance) {
      throw new Error("fixture Inspector relevance is required");
    }

    expect(() =>
      compileProjectBrief({
        compiled,
        selectedInspector: {
          ...inspector,
          data: {
            ...inspector.data,
            relevance: {
              ...inspector.data.relevance,
              uncertainties: ["Invented private relationship."],
            },
          },
        },
      }),
    ).toThrow(/selected Inspector/u);
  });
});
