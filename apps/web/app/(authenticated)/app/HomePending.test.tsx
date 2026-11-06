import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { HomePending } from "./HomePending";
import {
  homePendingApi,
  waitingOnBuilder,
  waitingOnOrganization,
} from "./homePendingApi";

import {
  engagementFixture,
  ENGAGEMENT_NOW,
} from "@/projectEngagements/__tests__/fixtures";
import type { ManagedResource } from "@/components/workspace/ManagedResources";
import type { ProjectWorkProject } from "@/queries/projectWorkContract";

const project: ProjectWorkProject = {
  id: "p1",
  ownerId: "maker",
  title: "Room booking",
  description: "A booking page",
  slug: null,
  privacy: "public",
  access: "co_owner",
  canEdit: true,
  order: 0,
  projectUrl: null,
  githubRepoUrl: null,
  coverImageUrl: null,
  currentAsk: null,
  proofStatements: [],
  metricLabel: null,
  metricValue: null,
  lastActiveAt: ENGAGEMENT_NOW,
};
const reply = engagementFixture({
  proposal: {
    side: "organization",
    actorId: "steward",
    message: "Can you build this?",
    at: ENGAGEMENT_NOW,
  },
});
const link = {
  id: "link1",
  token: "bearer-secret",
  projectId: "p1",
  note: "Seen at the room",
  createdAt: ENGAGEMENT_NOW,
  expiresAt: "2026-11-07T15:00:00.000Z",
  redeemed: false,
  revoked: false,
};
const brief = {
  organizationId: "org",
  organizationName: "Community Hub",
  offeringId: "signup",
  title: "Event signup",
  description: "Build an event form",
  deadline: null,
  path: "/app/connect/org?offering=signup",
  projectId: "p1",
  projectTitle: "Room booking",
  because: ["event", "signup"],
};
const organization: ManagedResource = {
  type: "organization",
  id: "organization:hub",
  slug: "hub",
  name: "The Hub",
  role: "steward",
  lifecycle: "active",
  href: "/manage/organizations/organization%3Ahub",
  permissions: ["read", "edit-authored-fields"],
  canManage: true,
};

const request = vi.spyOn(globalThis, "fetch");
afterAll(() => request.mockRestore());
beforeEach(() => {
  request.mockReset();
  request.mockImplementation(async (input) => {
    const path = String(input);
    return Response.json(
      path.includes("vouch-tokens")
        ? { tokens: [link] }
        : path.includes("/briefs")
          ? { matches: [brief] }
          : { engagements: [reply] },
    );
  });
});

describe("Home waiting work", () => {
  it("shows both actor boundaries without dropping an organization decision", async () => {
    request.mockImplementation(async (input) => {
      const path = String(input);
      if (path.includes("/manage/organizations/")) {
        return Response.json({
          engagements: [
            engagementFixture(),
            engagementFixture({
              id: "delivery",
              state: "delivered",
              projectTitle: "Delivered board",
            }),
          ],
        });
      }
      return Response.json(
        path.includes("vouch-tokens")
          ? { tokens: [] }
          : path.includes("/briefs")
            ? { matches: [] }
            : { engagements: [reply] },
      );
    });
    render(<HomePending projects={[project]} organizations={[organization]} />);
    expect(
      await screen.findByRole("link", { name: /Review in Organizations/ }),
    ).toHaveAttribute("href", "/app/p1?section=organizations");
    expect(
      await screen.findByRole("link", { name: /Delivered board/ }),
    ).toHaveAttribute(
      "href",
      "/manage/organizations/organization%3Ahub?section=Projects",
    );
    const orgReply = await screen.findByRole("link", {
      name: /Room booking.*Review as the organization/,
    });
    expect(orgReply).toHaveAttribute(
      "href",
      "/manage/organizations/organization%3Ahub?section=Projects",
    );
  });

  it("works for an organization steward without a builder profile", async () => {
    request.mockResolvedValue(
      Response.json({ engagements: [engagementFixture()] }),
    );
    render(
      <HomePending
        projects={[]}
        organizations={[organization]}
        builderAvailable={false}
      />,
    );
    expect(
      await screen.findByRole("link", { name: /Review as the organization/ }),
    ).toBeVisible();
    expect(request).toHaveBeenCalledOnce();
    expect(
      screen.queryByRole("heading", { name: "Project briefs for you" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", {
        name: "Vouch requests waiting on a witness",
      }),
    ).not.toBeInTheDocument();
  });

  it("does not pretend an organization access failure means no pending decisions", async () => {
    const refresh = vi.fn();
    render(
      <HomePending
        projects={[]}
        organizationsStatus="error"
        onRetryOrganizations={refresh}
      />,
    );
    expect(
      await screen.findByText("Organization decisions couldn’t load."),
    ).toBeVisible();
    await userEvent.click(
      screen.getByRole("button", { name: "Try organization decisions again" }),
    );
    expect(refresh).toHaveBeenCalledOnce();
    expect(
      screen.queryByText(
        "No organization proposals or deliveries waiting for your reply.",
      ),
    ).not.toBeInTheDocument();
  });

  it("asks for verification without reading organization decisions before the account is verified", async () => {
    render(
      <HomePending
        projects={[]}
        organizations={[organization]}
        emailVerified={false}
      />,
    );
    expect(
      screen.getByRole("link", { name: "Verify your email" }),
    ).toHaveAttribute("href", "/app/settings");
    await screen.findByRole("link", { name: "Read brief" });
    expect(
      request.mock.calls.some(([input]) =>
        String(input).includes("/manage/organizations/"),
      ),
    ).toBe(false);
  });

  it("reads authenticated owner contracts, including a co-owned project, and links to the exact actions", async () => {
    render(
      <HomePending projects={[project]} nowMs={Date.parse(ENGAGEMENT_NOW)} />,
    );
    expect(screen.getByText("Loading engagement decisions…")).toBeVisible();
    expect(
      await screen.findByRole("link", { name: /The Hub · Room booking/ }),
    ).toHaveAttribute("href", "/app/p1?section=organizations");
    expect(
      await screen.findByRole("link", { name: /Seen at the room/ }),
    ).toHaveAttribute("href", "/app/profile/vouches");
    expect(screen.queryByText("bearer-secret")).not.toBeInTheDocument();
    expect(
      await screen.findByRole("link", { name: "Read brief" }),
    ).toHaveAttribute("href", brief.path);
    expect(
      screen.getByText(/Links you created that haven’t been answered/),
    ).toBeVisible();
    expect(request).toHaveBeenCalledWith(
      "/api/building/engagements?ownerId=maker&projectId=p1",
      expect.objectContaining({ cache: "no-store" }),
    );
    expect(
      request.mock.calls.every(
        ([, init]) =>
          new Headers(init?.headers).get("Authorization") ===
          "Bearer test-token",
      ),
    ).toBe(true);
  });

  it("does not call an unavailable project collection an empty decisions list", async () => {
    const retry = vi.fn();
    render(
      <HomePending projects={[]} projectsUnavailable onRetryProjects={retry} />,
    );
    expect(
      await screen.findByText("Engagement decisions couldn’t load."),
    ).toBeVisible();
    expect(
      screen.queryByText(
        "No proposals or requested changes waiting for your reply.",
      ),
    ).not.toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Try engagement decisions again" }),
    );
    expect(retry).toHaveBeenCalledOnce();
    expect(
      request.mock.calls.some(([input]) =>
        String(input).includes("/engagements"),
      ),
    ).toBe(false);
    expect(
      await screen.findByRole("link", { name: "Read brief" }),
    ).toBeVisible();
  });

  it("keeps other Home reads usable when one fails and retries that read", async () => {
    let failed = true;
    request.mockImplementation(async (input) => {
      const path = String(input);
      if (path.includes("/briefs")) {
        return failed
          ? Response.json({ error: "Unavailable" }, { status: 503 })
          : Response.json({ matches: [brief] });
      }
      return Response.json(
        path.includes("vouch-tokens")
          ? { tokens: [link] }
          : { engagements: [reply] },
      );
    });
    render(
      <HomePending projects={[project]} nowMs={Date.parse(ENGAGEMENT_NOW)} />,
    );
    expect(
      await screen.findByText("Project briefs couldn’t load."),
    ).toBeVisible();
    expect(
      await screen.findByRole("link", { name: /The Hub · Room booking/ }),
    ).toBeVisible();
    const before = request.mock.calls.filter(([input]) =>
      String(input).includes("engagements"),
    ).length;
    failed = false;
    await userEvent.click(
      screen.getByRole("button", { name: "Try project briefs again" }),
    );
    expect(
      await screen.findByRole("link", { name: "Read brief" }),
    ).toBeVisible();
    expect(
      request.mock.calls.filter(([input]) =>
        String(input).includes("engagements"),
      ),
    ).toHaveLength(before);
  });

  it("excludes closed, expired, redeemed, revoked requests and replies waiting on the organization", async () => {
    request.mockImplementation(async (input) =>
      Response.json(
        String(input).includes("vouch-tokens")
          ? {
              tokens: [
                { ...link, revoked: true },
                { ...link, id: "used", redeemed: true },
                {
                  ...link,
                  id: "expired",
                  expiresAt: "2026-01-01T00:00:00.000Z",
                },
              ],
            }
          : String(input).includes("/briefs")
            ? { matches: [] }
            : {
                engagements: [
                  engagementFixture(),
                  engagementFixture({ state: "accepted" }),
                ],
              },
      ),
    );
    render(
      <HomePending projects={[project]} nowMs={Date.parse(ENGAGEMENT_NOW)} />,
    );
    expect(await screen.findByText("No open vouch requests.")).toBeVisible();
    expect(
      await screen.findByText(
        "No proposals or requested changes waiting for your reply.",
      ),
    ).toBeVisible();
    expect(await screen.findByText(/No matching briefs yet/)).toBeVisible();
    expect(
      screen.queryByRole("link", { name: /The Hub/ }),
    ).not.toBeInTheDocument();
  });

  it("links a request for changes back to the builder’s project", async () => {
    request.mockImplementation(async (input) =>
      Response.json(
        String(input).includes("vouch-tokens")
          ? { tokens: [] }
          : String(input).includes("/briefs")
            ? { matches: [] }
            : {
                engagements: [
                  engagementFixture({
                    state: "active",
                    decision: {
                      kind: "changes_requested",
                      side: "organization",
                      actorId: "steward",
                      note: "Fix mobile",
                      at: ENGAGEMENT_NOW,
                    },
                  }),
                ],
              },
      ),
    );
    render(<HomePending projects={[project]} />);
    expect(
      await screen.findByRole("link", { name: /Review requested changes/ }),
    ).toHaveAttribute("href", "/app/p1?section=organizations");
  });

  it("fails closed on malformed server data rather than showing a false empty state", async () => {
    request.mockResolvedValue(Response.json({ engagements: [{ id: "bad" }] }));
    render(<HomePending projects={[project]} />);
    expect(
      await screen.findByText("Engagement decisions couldn’t load."),
    ).toBeVisible();
    expect(
      screen.queryByText(
        "No proposals or requested changes waiting for your reply.",
      ),
    ).not.toBeInTheDocument();
  });

  it("retains the confirmed skill’s work and brief wording", async () => {
    request.mockImplementation(async (input) =>
      Response.json(
        String(input).includes("vouch-tokens")
          ? { tokens: [] }
          : String(input).includes("/briefs")
            ? {
                matches: [
                  {
                    ...brief,
                    shownSkill: {
                      label: "CNC",
                      briefQuote: "CNC enclosure",
                      workLine: "CNC-routed the case",
                    },
                  },
                ],
              }
            : { engagements: [] },
      ),
    );
    render(<HomePending projects={[]} />);
    const section = await screen.findByRole("region", {
      name: "Project briefs for you",
    });
    expect(
      await within(section).findByText(
        /The brief names CNC: “CNC enclosure” Your work says: “CNC-routed the case”/,
      ),
    ).toBeVisible();
  });
});

describe("authorized Home read projection", () => {
  it("never fetches collaborator-only projects and deduplicates matching records", async () => {
    const result = await homePendingApi.listEngagements([
      project,
      { ...project, access: "collaborator", canEdit: false },
    ]);
    expect(result).toEqual([reply]);
    expect(request).toHaveBeenCalledOnce();
  });
  it("reads only manageable organizations and filters mismatched records", async () => {
    request.mockResolvedValueOnce(
      Response.json({
        engagements: [
          engagementFixture(),
          engagementFixture({ id: "other", organizationId: "other" }),
        ],
      }),
    );
    expect(
      await homePendingApi.listOrganizationEngagements([
        organization,
        { ...organization, canManage: false, role: "viewer", id: "viewer" },
      ]),
    ).toEqual([engagementFixture()]);
    expect(request).toHaveBeenCalledOnce();
    expect(request).toHaveBeenCalledWith(
      "/api/manage/organizations/organization%3Ahub/engagements",
      expect.objectContaining({ cache: "no-store" }),
    );
    expect(
      waitingOnOrganization(engagementFixture({ state: "accepted" })),
    ).toBeNull();
    expect(waitingOnOrganization(reply)).toBeNull();
  });

  it("returns empty without accessing the engagement API when no editable projects exist", async () => {
    expect(await homePendingApi.listEngagements([])).toEqual([]);
    expect(request).not.toHaveBeenCalled();
  });
  it("rejects failed permission reads and excludes records from a different project", async () => {
    request.mockResolvedValueOnce(
      Response.json({ error: "Unavailable" }, { status: 403 }),
    );
    await expect(homePendingApi.listEngagements([project])).rejects.toThrow(
      "Unavailable",
    );
    request.mockResolvedValueOnce(
      Response.json({
        engagements: [engagementFixture({ projectId: "other" })],
      }),
    );
    expect(await homePendingApi.listEngagements([project])).toEqual([]);
  });
  it("classifies only actionable replies and changes", () => {
    expect(waitingOnBuilder(reply)).toBe("Reply to their proposal");
    expect(waitingOnBuilder(engagementFixture())).toBeNull();
    expect(
      waitingOnBuilder(engagementFixture({ state: "delivered" })),
    ).toBeNull();
  });
});
