// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { listCatalog } from "../catalog";
import type { ActionJourney, OpportunityVerification } from "../contracts";

import { StartAction } from "./StartAction";

import type { authenticatedJsonRequest as buildingRequest } from "@/lib/http/authenticatedJsonRequest";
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
      <StartAction opportunity={opportunity} verification={verification} />,
    );
    expect(
      screen.getByRole("link", { name: "Download the starter" }),
    ).toHaveAttribute("href", `/api/action-starters/${opportunity.id}/starter`);
    expect(
      screen.getByRole("link", { name: "Sign in to start a project" }),
    ).toHaveAttribute(
      "href",
      `/signin?redirect=${encodeURIComponent(`/start/${opportunity.id}`)}`,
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
        <StartAction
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
      <StartAction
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
    ).toHaveAttribute("href", "/app");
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
});
