// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { listCatalog } from "../catalog";
import type { ActionJourney, OpportunityVerification } from "../contracts";

import { OpportunityWorkspace } from "./OpportunityWorkspace";
import { StartOpportunity } from "./StartOpportunity";

import type { buildingRequest } from "@/building/ui/client";
import { useAuthStore } from "@/stores/authStore";

function setActor(uid?: string) {
  act(() =>
    useAuthStore.setState({
      user: uid
        ? {
            uid,
            email: `${uid}@example.test`,
            displayName: uid,
            photoURL: null,
            emailVerified: true,
          }
        : null,
    }),
  );
}

const opportunity = listCatalog()[0]!;
const verification: OpportunityVerification = {
  status: "verified",
  checkedAt: "2026-11-04T16:00:00.000Z",
  reasons: [],
  sources: [],
};
const journey: ActionJourney = {
  id: "journey-one",
  ownerId: "owner-one",
  opportunityId: opportunity.id,
  opportunityRevision: 1,
  projectId: "project-one",
  createdAt: verification.checkedAt,
  updatedAt: verification.checkedAt,
  starter: {
    filename: "starter.html",
    sha256: "abc",
    generatedAt: verification.checkedAt,
  },
  events: [],
};
afterEach(() => {
  cleanup();
  setActor();
});
describe("evidence to owner-authorized action", () => {
  it("lets visitors download a starter without claiming or publishing a project", () => {
    render(
      <StartOpportunity
        opportunity={opportunity}
        verification={verification}
      />,
    );
    expect(
      screen.getByRole("link", { name: "Download the starter" }),
    ).toHaveAttribute("href", `/api/opportunities/${opportunity.id}/starter`);
    expect(
      screen.getByRole("link", { name: "Sign in to start a project" }),
    ).toHaveAttribute(
      "href",
      `/join?redirect=${encodeURIComponent(`/opportunities/${opportunity.id}`)}`,
    );
    expect(
      screen.queryByRole("button", { name: "Start my private project" }),
    ).not.toBeInTheDocument();
  });
  it.each(["expired", "unavailable", "needs-review"] as const)(
    "blocks source-dependent actions when evidence is %s",
    (status) => {
      setActor("owner-one");
      render(
        <StartOpportunity
          opportunity={opportunity}
          verification={{
            ...verification,
            status,
            reasons: ["The authoritative source changed."],
          }}
        />,
      );
      expect(
        screen.queryByRole("link", { name: "Download the starter" }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Start my private project" }),
      ).not.toBeInTheDocument();
      expect(
        screen.getByText("The authoritative source changed."),
      ).toBeVisible();
    },
  );
  it("requires consent and preserves edits through an actionable retry", async () => {
    setActor("owner-one");
    let starts = 0;
    const bodies: unknown[] = [];
    const send: typeof buildingRequest = async (path, schema, body) => {
      if (path.endsWith("/matches")) {
        return schema.parse({ matches: [] });
      }
      bodies.push(JSON.parse(body ?? "{}"));
      starts++;
      if (starts === 1) {
        throw new Error(
          "Source verification is temporarily unavailable. Try again.",
        );
      }
      return schema.parse({ journey });
    };
    render(
      <StartOpportunity
        opportunity={opportunity}
        verification={verification}
        send={send}
      />,
    );
    expect(
      screen.getByRole("button", { name: "Start my private project" }),
    ).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Project title"), {
      target: { value: "An accessible walking route" },
    });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(
      screen.getByRole("button", { name: "Start my private project" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Source verification is temporarily unavailable. Try again.",
    );
    expect(screen.getByLabelText("Project title")).toHaveValue(
      "An accessible walking route",
    );
    fireEvent.click(screen.getByRole("button", { name: "Try starting again" }));
    expect(
      await screen.findByRole("link", { name: "Continue your project" }),
    ).toHaveAttribute("href", "/app/opportunities?journey=journey-one");
    expect(bodies).toEqual([
      {
        opportunityId: opportunity.id,
        projectTitle: "An accessible walking route",
        consent: true,
      },
      {
        opportunityId: opportunity.id,
        projectTitle: "An accessible walking route",
        consent: true,
      },
    ]);
  });
  it("saves meaningful work only after the server confirms it, and labels outcome claims", async () => {
    setActor("owner-one");
    let resolveSave: ((value: { journey: ActionJourney }) => void) | undefined;
    const send: typeof buildingRequest = async (path, schema) => {
      if (path === "/api/opportunity-actions") {
        return schema.parse({ journeys: [journey] });
      }
      return schema.parse(
        await new Promise<{ journey: ActionJourney }>((resolve) => {
          resolveSave = resolve;
        }),
      );
    };
    render(<OpportunityWorkspace opportunities={[opportunity]} send={send} />);
    expect(
      await screen.findByRole("link", { name: "Open project" }),
    ).toHaveAttribute("href", "/app/project-one");
    fireEvent.change(
      screen.getByLabelText("What did you do, and what did you learn?"),
      {
        target: {
          value:
            "I tested the source data and wrote down the missing evidence.",
        },
      },
    );
    fireEvent.click(screen.getByRole("button", { name: "Save this work" }));
    expect(screen.queryByText("Progress recorded")).not.toBeInTheDocument();
    resolveSave?.({
      journey: {
        ...journey,
        events: [
          {
            id: "event-one",
            kind: "progress",
            createdAt: verification.checkedAt,
            note: "I tested the source data and wrote down the missing evidence.",
            stepId: opportunity.steps[0]!.id,
            verification: "self-reported",
          },
        ],
      },
    });
    expect(await screen.findByText("Progress recorded")).toBeVisible();
    fireEvent.change(screen.getByLabelText("What are you recording?"), {
      target: { value: "outcome" },
    });
    expect(
      screen.getByText(
        "This records your report. It won’t become a verified outcome without a separate evidence review.",
      ),
    ).toBeVisible();
  });
  it("makes a failed workspace load recoverable", async () => {
    setActor("owner-one");
    let attempts = 0;
    const send: typeof buildingRequest = async (_path, schema) => {
      attempts++;
      if (attempts === 1) {
        throw new Error("Your work is temporarily unavailable.");
      }
      return schema.parse({ journeys: [] });
    };
    render(<OpportunityWorkspace opportunities={[opportunity]} send={send} />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your work is temporarily unavailable.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Try loading again" }));
    await waitFor(() =>
      expect(screen.getByText("A starting point is waiting.")).toBeVisible(),
    );
  });
});

describe("internal outcome measurements and agent drafts", () => {
  it("preserves the agent actor and presents a returned result as a draft", async () => {
    setActor("owner-one");
    const send: typeof buildingRequest = async (_path, schema) =>
      schema.parse({
        journeys: [
          {
            ...journey,
            events: [
              {
                id: "agent-draft",
                actor: "agent",
                kind: "artifact",
                createdAt: verification.checkedAt,
                note: "Prepared a source-backed draft for the project owner to review.",
                verification: "self-reported",
              },
            ],
          },
        ],
      });
    render(<OpportunityWorkspace opportunities={[opportunity]} send={send} />);
    expect(await screen.findByText("Agent draft")).toBeVisible();
    expect(
      screen.getByText(
        "Prepared by your agent; review the evidence before treating it as completed work or an outcome.",
      ),
    ).toBeVisible();
    expect(screen.queryByText("Created work")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Download agent task" }),
    ).toBeInTheDocument();
  });
});
