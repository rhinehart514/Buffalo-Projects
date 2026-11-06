import { render, screen, waitFor } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CohortManagementList } from "../screen";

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

vi.mock("@/lib/http/getIdToken", () => ({
  getIdToken: vi.fn(async () => "cohort-token"),
}));

describe("Cohort management list", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.history.replaceState(null, "", "/manage/cohorts");
  });

  it("explains the private, virtual-first empty state", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ ok: true, data: [] }), { status: 200 }),
    );

    render(<CohortManagementList />);

    expect(screen.getByText("Loading Cohorts…")).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "No Cohorts yet" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/own private room, invitations, and meeting plans/i),
    ).toBeInTheDocument();
  });

  it("carries the selected Space through a convener’s group choice", async () => {
    window.history.replaceState(
      null,
      "",
      "/manage/cohorts?space=space%3Astudio",
    );
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          data: [
            {
              cohort: {
                id: "group-1",
                name: "Workshop group",
                lifecycle: "active",
                purpose: null,
                cadence: null,
                nextMeeting: null,
              },
              role: "convener",
            },
          ],
        }),
        { status: 200 },
      ),
    );
    render(<CohortManagementList />);
    expect(
      await screen.findByRole("heading", { name: "Which group is coming?" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("link", {
        name: /Workshop group.*Prepare Space request/,
      }),
    ).toHaveAttribute("href", "/manage/cohorts/group-1?space=space%3Astudio");
    window.history.replaceState(null, "", "/manage/cohorts");
  });

  it("makes the next meeting the return point for an existing Cohort", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          data: [
            {
              cohort: {
                id: "cohort-1",
                name: "Thursday builders",
                lifecycle: "active",
                purpose: "Keep shipping together.",
                cadence: "Every Thursday",
                nextMeeting: {
                  startsAt: "2026-09-10T22:00:00.000Z",
                  endsAt: "2026-09-10T23:00:00.000Z",
                },
              },
              role: "participant",
            },
          ],
        }),
        { status: 200 },
      ),
    );

    render(<CohortManagementList />);

    expect(
      await screen.findByRole("heading", { name: "Thursday builders" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Every Thursday", { exact: false }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByText("Open room →")).toBeInTheDocument(),
    );
  });
});
