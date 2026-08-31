import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ProjectFieldWorkspace } from "./ProjectFieldWorkspace";
import type { JsonValue } from "./projectFieldResponse";

const baseResponse = {
  contextId: "context-1",
  projections: {
    projectField: {
      contractVersion: "1.0.0",
      id: "context.project-field",
      kind: "project-field",
      version: "1.0.0",
      generatedAt: "2026-08-31T15:00:00.000Z",
      scope: {
        kind: "working-context",
        contextId: "context-1",
        retention: "ephemeral",
      },
      evidence: [
        {
          sourceId: "source-job-board",
          observedAt: "2026-08-31T14:00:00.000Z",
        },
      ],
      data: {
        contextSummary: "Inspection software for local manufacturers",
        matches: [
          {
            candidate: {
              id: "job-1",
              moduleId: "jobs",
              recordId: "job-1",
              recordType: "Job",
              label: "Controls engineer",
              summary: "A source-published controls role in Buffalo.",
              detailPath: "/jobs/job-1",
              facts: [
                {
                  id: "fact-location",
                  label: "Location",
                  value: "Buffalo, NY",
                  evidenceSourceIds: ["source-job-board"],
                },
              ],
              evidence: [
                {
                  sourceId: "source-job-board",
                  observedAt: "2026-08-31T14:00:00.000Z",
                },
              ],
              capabilities: [
                {
                  id: "inspect-job",
                  kind: "inspect",
                  label: "Inspect role",
                  effect: "read",
                },
              ],
            },
            fit: "supporting",
            whyItMatters: "The role may reveal a current controls workflow.",
            evidenceSourceIds: ["source-job-board"],
            uncertainties: ["The employer has not expressed buying intent."],
          },
        ],
      },
    },
    meaningfulChanges: {
      contractVersion: "1.0.0",
      id: "context.meaningful-changes",
      kind: "meaningful-changes",
      version: "1.0.0",
      generatedAt: "2026-08-31T15:00:00.000Z",
      scope: {
        kind: "working-context",
        contextId: "context-1",
        retention: "ephemeral",
      },
      evidence: [],
      data: { changes: [] },
    },
    strongestMoves: {
      contractVersion: "1.0.0",
      id: "context.strongest-moves",
      kind: "strongest-moves",
      version: "1.0.0",
      generatedAt: "2026-08-31T15:00:00.000Z",
      scope: {
        kind: "working-context",
        contextId: "context-1",
        retention: "ephemeral",
      },
      evidence: [
        {
          sourceId: "source-job-board",
          observedAt: "2026-08-31T14:00:00.000Z",
        },
      ],
      data: {
        moves: [
          {
            rank: 1,
            subject: {
              id: "job-1",
              moduleId: "jobs",
              recordId: "job-1",
              recordType: "Job",
              label: "Controls engineer",
              detailPath: "/jobs/job-1",
            },
            capability: {
              id: "inspect-job",
              kind: "inspect",
              label: "Inspect role",
              effect: "read",
            },
            title: "Inspect the controls role",
            rationale:
              "Use the source-backed opening to understand the workflow.",
            impact: "medium",
            effort: "low",
            timing: "now",
            evidenceSourceIds: ["source-job-board"],
            uncertainty: "The opening may close without notice.",
            status: "recommendation",
          },
        ],
      },
    },
  },
  markdown:
    "# Inspection software for local manufacturers\n\n## Strongest move\nInspect the controls role.",
};

const response = {
  ...baseResponse,
  projections: {
    ...baseResponse.projections,
    projectBrief: {
      contractVersion: "1.0.0",
      id: "context.project-brief",
      kind: "project-brief",
      version: "1.0.0",
      generatedAt: "2026-08-31T15:00:00.000Z",
      scope: baseResponse.projections.projectField.scope,
      evidence: baseResponse.projections.projectField.evidence,
      data: {
        contextSummary:
          baseResponse.projections.projectField.data.contextSummary,
        localPaths: baseResponse.projections.projectField.data.matches,
        meaningfulChanges:
          baseResponse.projections.meaningfulChanges.data.changes,
        recommendations: baseResponse.projections.strongestMoves.data.moves,
        selectedInspector: null,
        boundary: {
          kind: "work-product",
          possession: "owner",
          actions: "not-performed",
          results: "not-claimed",
        },
      },
    },
  },
};

function jsonResponse(body: JsonValue, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("ProjectFieldWorkspace", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it("turns unfinished intent into grounded moves and an inspectable match", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(response));
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();

    render(<ProjectFieldWorkspace />);

    await user.type(
      screen.getByRole("textbox", {
        name: "What are you trying to make happen?",
      }),
      "I am building inspection software for manufacturers",
    );
    await user.click(
      screen.getByRole("button", { name: "Find what can move this forward" }),
    );

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(fetchMock).toHaveBeenCalledWith("/api/project-field", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        intent: "I am building inspection software for manufacturers",
      }),
    });
    expect(
      await screen.findByRole("heading", {
        name: "Inspection software for local manufacturers",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Inspect the controls role")).toBeInTheDocument();
    expect(
      screen.getByText("The opening may close without notice."),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Change tracking needs another comparable source observation.",
      ),
    ).toBeInTheDocument();

    const inspectButton = screen.getByRole("button", {
      name: "Inspect Controls engineer",
    });
    await user.click(inspectButton);

    const inspector = screen.getByRole("complementary", {
      name: "Controls engineer details",
    });
    expect(inspector).toHaveFocus();
    expect(within(inspector).getByText("Buffalo, NY")).toBeInTheDocument();
    expect(
      within(inspector).getByText(
        "The employer has not expressed buying intent.",
      ),
    ).toBeInTheDocument();
    expect(within(inspector).getByText("source-job-board")).toBeInTheDocument();
    expect(
      within(inspector).getByRole("link", {
        name: "View source-backed details",
      }),
    ).toHaveAttribute("href", "/jobs/job-1");
    await user.click(
      within(inspector).getByRole("button", { name: "Close details" }),
    );
    await waitFor(() => expect(inspectButton).toHaveFocus());
  });

  it("announces work, prevents duplicate submission, and recovers from an API failure", async () => {
    let settle: ((value: Response) => void) | undefined;
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(
        () => new Promise<Response>((resolve) => (settle = resolve)),
      )
      .mockResolvedValueOnce(jsonResponse(response));
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();

    render(<ProjectFieldWorkspace />);
    await user.type(
      screen.getByRole("textbox", {
        name: "What are you trying to make happen?",
      }),
      "Find a local role",
    );
    await user.click(
      screen.getByRole("button", { name: "Find what can move this forward" }),
    );

    expect(screen.getByRole("status")).toHaveTextContent(
      "Checking current Buffalo sources",
    );
    expect(
      screen.getByRole("button", { name: "Finding grounded matches" }),
    ).toBeDisabled();
    settle?.(jsonResponse({ error: "private stack trace" }, 500));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn’t build a grounded field from the current sources",
    );
    expect(screen.queryByText("private stack trace")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("heading", {
        name: "Inspection software for local manufacturers",
      }),
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("distinguishes empty and partial grounded results", async () => {
    const empty = structuredClone(response);
    empty.projections.projectField.data.matches = [];
    empty.projections.strongestMoves.data.moves = [];
    const { markdown: omittedMarkdown, ...emptyWithoutMarkdown } = empty;
    expect(omittedMarkdown).toBe(response.markdown);
    const partial = structuredClone(response);
    partial.projections.strongestMoves.data.moves = [];
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(emptyWithoutMarkdown))
      .mockResolvedValueOnce(jsonResponse(partial));
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();

    render(<ProjectFieldWorkspace />);
    const input = screen.getByRole("textbox", {
      name: "What are you trying to make happen?",
    });
    await user.type(input, "A new kind of neighborhood workshop");
    await user.click(
      screen.getByRole("button", { name: "Find what can move this forward" }),
    );

    expect(
      await screen.findByText("No supported matches yet"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Copy brief" }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Refine intent" }));
    await waitFor(() => expect(input).toHaveFocus());
    await user.clear(input);
    await user.type(input, "A manufacturing inspection product");
    await user.click(
      screen.getByRole("button", { name: "Find what can move this forward" }),
    );

    expect(
      await screen.findByText("No supported next moves yet"),
    ).toBeInTheDocument();
    expect(screen.getByText("Controls engineer")).toBeInTheDocument();
  });

  it("copies and exposes a downloadable returned brief", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(response)));
    const user = userEvent.setup();
    const writeText = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockResolvedValue(undefined);

    render(<ProjectFieldWorkspace />);
    await user.type(
      screen.getByRole("textbox", {
        name: "What are you trying to make happen?",
      }),
      "Inspection software",
    );
    await user.click(
      screen.getByRole("button", { name: "Find what can move this forward" }),
    );
    await user.click(await screen.findByRole("button", { name: "Copy brief" }));

    expect(writeText).toHaveBeenCalledWith(response.markdown);
    expect(screen.getByRole("status")).toHaveTextContent("Brief copied");
    expect(
      screen.getByRole("link", { name: "Download brief" }),
    ).toHaveAttribute("download", "buffalo-project-brief.md");
  });
});
