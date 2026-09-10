import { fireEvent, render, screen } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CohortManagementDetail } from "../screen";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: AnchorHTMLAttributes<HTMLAnchorElement> & {
    href: string;
    children: ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@/lib/getIdToken", () => ({
  getIdToken: vi.fn(async () => "cohort-token"),
}));

const detail = {
  cohort: {
    id: "cohort-1",
    name: "Thursday builders",
    lifecycle: "active",
    purpose: "Keep shipping together.",
    cadence: "Every Thursday",
    revision: 4,
    nextMeeting: null,
  },
  participants: [
    {
      id: "participant-self",
      role: "participant",
      status: "active",
      publicDisplay: { enabled: false, name: null },
    },
  ],
  meetings: [
    {
      id: "meeting-1",
      title: "Weekly continuation",
      startsAt: "2099-09-10T22:00:00.000Z",
      endsAt: "2099-09-10T23:00:00.000Z",
      provider: "external",
      meetingUrl: "https://meet.example/private-room",
      status: "scheduled",
    },
  ],
  spaceRequests: [],
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("private Cohort room", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("gives a participant the private meeting without host-only controls", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/manage/cohorts/cohort-1")) {
        return json({ ok: true, data: detail });
      }
      if (url.endsWith("/api/manage/cohorts")) {
        return json({
          ok: true,
          data: [{ cohort: { id: "cohort-1" }, role: "participant" }],
        });
      }
      if (
        ["/space-requests", "/requests", "/work", "/sessions"].some((suffix) =>
          url.endsWith(suffix),
        )
      ) {
        return json({ ok: true, data: [] });
      }
      throw new Error(`Unexpected request: ${url}`);
    });

    render(<CohortManagementDetail cohortId="cohort-1" />);

    expect(
      await screen.findByRole("heading", {
        name: "Weekly continuation",
        level: 2,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Join private meeting" }),
    ).toHaveAttribute("href", "https://meet.example/private-room");
    expect(
      screen.queryByRole("heading", { name: "Invitations" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Request a Space" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Export my participation" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Leave Cohort" }),
    ).toBeInTheDocument();
  });

  it("does not distinguish a missing Cohort from revoked access", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/manage/cohorts/cohort-1")) {
        return json({ ok: false, error: "Cohort is unavailable" }, 404);
      }
      return json({ ok: true, data: [] });
    });

    render(<CohortManagementDetail cohortId="cohort-1" />);

    expect(
      await screen.findByRole("heading", { name: "Cohort unavailable" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/do not reveal which/i)).toBeInTheDocument();
  });

  it("turns stale writes into a reloadable conflict state", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (init?.method === "PATCH") {
        return json(
          { ok: false, error: "changed", code: "revision-conflict" },
          409,
        );
      }
      if (url.endsWith("/api/manage/cohorts/cohort-1")) {
        return json({ ok: true, data: detail });
      }
      if (url.endsWith("/api/manage/cohorts")) {
        return json({
          ok: true,
          data: [{ cohort: { id: "cohort-1" }, role: "convener" }],
        });
      }
      if (
        [
          "/space-requests",
          "/invitations",
          "/requests",
          "/work",
          "/sessions",
        ].some((suffix) => url.endsWith(suffix))
      ) {
        return json({ ok: true, data: [] });
      }
      throw new Error(`Unexpected request: ${url}`);
    });

    render(<CohortManagementDetail cohortId="cohort-1" />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Shared context" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Save shared context" }),
    );

    expect(await screen.findByText("This room changed")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Reload latest" }),
    ).toBeInTheDocument();
  });

  it("turns a one-time invitation token into a routable private link", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/invitations") && init?.method === "POST") {
        return json(
          {
            ok: true,
            data: {
              invitation: { id: "invitation:one" },
              token: "private token",
            },
          },
          201,
        );
      }
      if (url.endsWith("/api/manage/cohorts/cohort-1")) {
        return json({ ok: true, data: detail });
      }
      if (url.endsWith("/api/manage/cohorts")) {
        return json({
          ok: true,
          data: [{ cohort: { id: "cohort-1" }, role: "convener" }],
        });
      }
      if (
        [
          "/space-requests",
          "/invitations",
          "/requests",
          "/work",
          "/sessions",
        ].some((suffix) => url.endsWith(suffix))
      ) {
        return json({ ok: true, data: [] });
      }
      throw new Error(`Unexpected request: ${url}`);
    });

    render(<CohortManagementDetail cohortId="cohort-1" />);

    fireEvent.change(await screen.findByRole("textbox", { name: "Email" }), {
      target: { value: "participant@example.com" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Issue seven-day invitation" }),
    );

    expect(
      await screen.findByText(
        "http://localhost:3000/manage/cohorts/cohort-1/invitations/invitation%3Aone?token=private+token",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Copy invitation link" }),
    ).toBeInTheDocument();
  });
});
