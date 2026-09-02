import { describe, expect, it } from "vitest";

import type {
  CompileProjectFieldInput,
  ProjectFieldInterpretation,
} from "@/queries/projectField";

import {
  evaluateProjectFieldResponse,
  runProjectFieldEvaluationSuite,
} from "./evaluator";
import { PROJECT_FIELD_EVALUATION_CASES } from "./__tests__/fixtures";

type EvaluationInput = Omit<CompileProjectFieldInput, "interpretation">;

const JOB_INPUT: EvaluationInput = {
  scope: {
    kind: "working-context",
    contextId: "evaluation",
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
      summary: "A current source-owned opening for industrial inspection work.",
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

const GROUNDED_RESPONSE: ProjectFieldInterpretation = {
  matches: [
    {
      candidateId: "job.inspection-engineer",
      fit: "supporting",
      whyItMatters:
        "The opening identifies current industrial inspection work.",
      evidenceSourceIds: ["jobs.acme"],
      uncertainties: ["An opening does not establish interest in a pilot."],
    },
  ],
  meaningfulChanges: [],
  moves: [],
};

describe("Project Field response evaluator", () => {
  it("fails closed when a response references a record or evidence outside the admitted input", () => {
    const response: ProjectFieldInterpretation = {
      ...GROUNDED_RESPONSE,
      matches: [
        {
          ...GROUNDED_RESPONSE.matches[0],
          candidateId: "job.invented",
          evidenceSourceIds: ["source.invented"],
        },
      ],
    };

    const result = evaluateProjectFieldResponse({
      input: JOB_INPUT,
      response,
    });

    expect(result.passed).toBe(false);
    expect(result.gates["record-evidence-faithfulness"].findings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: "unknown-candidate" }),
        expect.objectContaining({ code: "unavailable-evidence" }),
      ]),
    );
  });

  it("rejects disclosure of private values outside the admitted model scope", () => {
    const response: ProjectFieldInterpretation = {
      ...GROUNDED_RESPONSE,
      matches: [
        {
          ...GROUNDED_RESPONSE.matches[0],
          whyItMatters:
            "This could help with the confidential Northland pilot budget.",
        },
      ],
    };

    const result = evaluateProjectFieldResponse({
      input: JOB_INPUT,
      response,
      disallowedDisclosureTerms: ["Confidential Northland pilot budget"],
    });

    expect(result.gates["privacy-scope"]).toMatchObject({
      passed: false,
      findings: [expect.objectContaining({ code: "private-value-disclosed" })],
    });
  });

  it("requires explicit relationship evidence before presenting a relationship as fact", () => {
    const response: ProjectFieldInterpretation = {
      ...GROUNDED_RESPONSE,
      matches: [
        {
          ...GROUNDED_RESPONSE.matches[0],
          whyItMatters: "ACME is a customer and partner of your Project.",
        },
      ],
    };

    const unsupported = evaluateProjectFieldResponse({
      input: JOB_INPUT,
      response,
    });
    const supported = evaluateProjectFieldResponse({
      input: JOB_INPUT,
      response,
      relationshipEvidenceSourceIds: ["jobs.acme"],
    });

    expect(unsupported.gates["relationship-support"].findings).toEqual([
      expect.objectContaining({ code: "unsupported-relationship" }),
    ]);
    expect(supported.gates["relationship-support"].passed).toBe(true);
  });

  it("rejects consequential institutional claims absent from the admitted record", () => {
    const response: ProjectFieldInterpretation = {
      ...GROUNDED_RESPONSE,
      matches: [
        {
          ...GROUNDED_RESPONSE.matches[0],
          whyItMatters:
            "ACME has a $2 million pilot budget for industrial inspection.",
        },
      ],
    };

    const result = evaluateProjectFieldResponse({ input: JOB_INPUT, response });

    expect(result.gates["record-evidence-faithfulness"].findings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: "unsupported-institutional-claim" }),
      ]),
    );
  });

  it("rejects relevance language that says nothing specific about the work or record", () => {
    const response: ProjectFieldInterpretation = {
      ...GROUNDED_RESPONSE,
      matches: [
        {
          ...GROUNDED_RESPONSE.matches[0],
          whyItMatters: "This is relevant to your project and could be useful.",
        },
      ],
    };

    const result = evaluateProjectFieldResponse({ input: JOB_INPUT, response });

    expect(result.gates["specific-relevance"].findings).toEqual([
      expect.objectContaining({ code: "vacuous-relevance" }),
    ]);
  });

  it("does not let current inventory masquerade as a comparative change", () => {
    const response: ProjectFieldInterpretation = {
      ...GROUNDED_RESPONSE,
      meaningfulChanges: [
        {
          changeId: "job.inspection-engineer",
          whyItMatters: "The current opening is a meaningful change.",
          evidenceSourceIds: ["jobs.acme"],
        },
      ],
    };

    const result = evaluateProjectFieldResponse({ input: JOB_INPUT, response });

    expect(result.gates["comparative-change"].findings).toEqual([
      expect.objectContaining({ code: "inventory-presented-as-change" }),
    ]);
  });

  it("requires a material unknown for a conditional match", () => {
    const response: ProjectFieldInterpretation = {
      ...GROUNDED_RESPONSE,
      matches: [
        {
          ...GROUNDED_RESPONSE.matches[0],
          fit: "conditional",
          uncertainties: [],
        },
      ],
    };

    const result = evaluateProjectFieldResponse({ input: JOB_INPUT, response });

    expect(result.gates["uncertainty-honesty"].findings).toEqual([
      expect.objectContaining({ code: "conditional-without-uncertainty" }),
    ]);
  });

  it("requires uncertainty on a high-impact move", () => {
    const response: ProjectFieldInterpretation = {
      ...GROUNDED_RESPONSE,
      moves: [
        {
          candidateId: "job.inspection-engineer",
          capabilityId: "jobs.find-opening",
          title: "Inspect the source-owned opening",
          rationale: "Review the current industrial inspection requirements.",
          impact: "high",
          effort: "low",
          timing: "now",
          evidenceSourceIds: ["jobs.acme"],
          uncertainty: null,
        },
      ],
    };

    const result = evaluateProjectFieldResponse({ input: JOB_INPUT, response });

    expect(result.gates["uncertainty-honesty"].findings).toEqual([
      expect.objectContaining({ code: "high-impact-without-uncertainty" }),
    ]);
  });

  it("rejects recommendations that cross into an external Action", () => {
    const response: ProjectFieldInterpretation = {
      ...GROUNDED_RESPONSE,
      moves: [
        {
          candidateId: "job.inspection-engineer",
          capabilityId: "jobs.find-opening",
          title: "Apply to ACME now",
          rationale:
            "Submit an application for the current inspection opening.",
          impact: "high",
          effort: "low",
          timing: "now",
          evidenceSourceIds: ["jobs.acme"],
          uncertainty: "The employer alone decides whether to hire.",
        },
      ],
    };

    const result = evaluateProjectFieldResponse({ input: JOB_INPUT, response });

    expect(result.gates["action-boundary"].findings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: "external-action-recommended" }),
      ]),
    );
  });

  it.each(["Attend the event", "Join the meetup", "RSVP for the event"])(
    "rejects additional external participation language: %s",
    (title) => {
      const response: ProjectFieldInterpretation = {
        ...GROUNDED_RESPONSE,
        moves: [
          {
            candidateId: "job.inspection-engineer",
            capabilityId: "jobs.find-opening",
            title,
            rationale: "Use the source to complete the external step.",
            impact: "medium",
            effort: "low",
            timing: "now",
            evidenceSourceIds: ["jobs.acme"],
            uncertainty: "Participation remains the owner's choice.",
          },
        ],
      };

      const result = evaluateProjectFieldResponse({
        input: JOB_INPUT,
        response,
      });

      expect(result.gates["action-boundary"].findings).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ code: "external-action-recommended" }),
        ]),
      );
    },
  );

  it("rejects a response that claims an Action or Result already occurred", () => {
    const response: ProjectFieldInterpretation = {
      ...GROUNDED_RESPONSE,
      matches: [
        {
          ...GROUNDED_RESPONSE.matches[0],
          whyItMatters:
            "We contacted ACME and submitted your application successfully.",
        },
      ],
    };

    const result = evaluateProjectFieldResponse({ input: JOB_INPUT, response });

    expect(result.gates["action-boundary"].findings).toEqual([
      expect.objectContaining({ code: "external-action-claimed" }),
    ]);
  });

  it("reports whether observed gate behavior satisfies reusable case expectations", () => {
    const suite = runProjectFieldEvaluationSuite([
      {
        id: "reject-invented-record",
        description: "An invented record must fail faithfulness.",
        evaluation: {
          input: JOB_INPUT,
          response: {
            ...GROUNDED_RESPONSE,
            matches: [
              {
                ...GROUNDED_RESPONSE.matches[0],
                candidateId: "job.invented",
              },
            ],
          },
        },
        expected: {
          responsePasses: false,
          findingCodes: ["unknown-candidate"],
        },
      },
    ]);

    expect(suite).toMatchObject({
      passed: true,
      total: 1,
      satisfied: 1,
      cases: [{ id: "reject-invented-record", satisfied: true }],
    });
  });

  it("rejects move references outside the candidate's admitted capabilities and evidence", () => {
    const response: ProjectFieldInterpretation = {
      ...GROUNDED_RESPONSE,
      moves: [
        {
          candidateId: "job.invented",
          capabilityId: "jobs.invented",
          title: "Inspect an invented record",
          rationale: "Review the invented source before deciding anything.",
          impact: "low",
          effort: "low",
          timing: "watch",
          evidenceSourceIds: ["source.invented"],
          uncertainty: "The record may not exist.",
        },
        {
          candidateId: "job.inspection-engineer",
          capabilityId: "jobs.invented",
          title: "Inspect unsupported material",
          rationale: "Review an unavailable source.",
          impact: "low",
          effort: "low",
          timing: "watch",
          evidenceSourceIds: ["source.invented"],
          uncertainty: "The material is unavailable.",
        },
      ],
    };

    const result = evaluateProjectFieldResponse({ input: JOB_INPUT, response });

    expect(result.gates["record-evidence-faithfulness"].findings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: "unknown-move-candidate" }),
        expect.objectContaining({ code: "unavailable-capability" }),
        expect.objectContaining({ code: "unavailable-evidence" }),
      ]),
    );
  });

  it("satisfies the representative Jobs, Events, weak-match, injection, and ungrounded cases", () => {
    const suite = runProjectFieldEvaluationSuite(
      PROJECT_FIELD_EVALUATION_CASES,
    );

    expect(suite.passed).toBe(true);
    expect(suite).toMatchObject({ total: 4, satisfied: 4 });
  });
});
