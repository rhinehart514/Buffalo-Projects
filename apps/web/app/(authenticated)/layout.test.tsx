import { cleanup, render, screen } from "@testing-library/react";
import { getAuth } from "firebase/auth";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import {
  PathnameContext,
  SearchParamsContext,
} from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as providers from "../providers";
import { useAuthStore } from "@/stores/authStore";
import { teamClient, type MyTeam } from "@/teams/client";
import { agentRulesSchema } from "@/teams/contracts";
import AuthenticatedLayout from "./layout";

function renderAt(
  pathname: string,
  children: ReactNode,
  replace: (href: string) => void = vi.fn(),
) {
  return render(
    <AppRouterContext.Provider
      value={{
        back: vi.fn(),
        forward: vi.fn(),
        push: vi.fn(),
        replace,
        refresh: vi.fn(),
        prefetch: vi.fn(),
      }}
    >
      <PathnameContext.Provider value={pathname}>
        <SearchParamsContext.Provider value={new URLSearchParams()}>
          <AuthenticatedLayout>{children}</AuthenticatedLayout>
        </SearchParamsContext.Provider>
      </PathnameContext.Provider>
    </AppRouterContext.Provider>,
  );
}

beforeEach(() => {
  vi.spyOn(providers, "Providers").mockImplementation(
    ({ children }) => children,
  );
  const user = getAuth().currentUser;
  if (!user) {
    throw new Error("The test Auth fixture must supply a user");
  }
  Object.assign(user, { emailVerified: false });
  useAuthStore.setState({
    user,
    initialized: true,
    loading: false,
    builderHandle: null,
  });
});
afterEach(() => {
  cleanup();
  Object.assign(getAuth().currentUser!, { emailVerified: true });
  useAuthStore.setState({
    user: null,
    initialized: false,
    loading: true,
    builderHandle: null,
  });
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
function stubBuilderRead(
  response: Response,
  beta: { admitted: boolean; waiting?: boolean; place?: number | null } = {
    admitted: true,
  },
) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) =>
    String(input) === "/api/account/beta" ? Response.json(beta) : response,
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function stubObserver() {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
}

function stubTeams(organizationTeams: number) {
  vi.spyOn(teamClient, "mine").mockResolvedValue(
    Array.from(
      { length: organizationTeams },
      (_, index): MyTeam => ({
        id: `team-${index}`,
        name: "Example",
        createdAt: "2026-11-15T00:00:00.000Z",
        agent: agentRulesSchema.parse({}),
        organizationId: `organization-${index}`,
        role: "owner",
      }),
    ),
  );
}

describe("builder profile path", () => {
  it("makes the Builder for a signed-in account with none and opens the workspace, never bouncing", async () => {
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url === "/api/account/beta") {
          return Response.json({ admitted: true });
        }
        if (url === "/api/builder/me" && init?.method === "POST") {
          return Response.json({ created: true }, { status: 201 });
        }
        return Response.json({ builder: null });
      },
    );
    vi.stubGlobal("fetch", fetchMock);
    stubTeams(0);
    const replace = vi.fn();
    renderAt("/app", <p>Personal workspace</p>, replace);
    expect(await screen.findByText("Personal workspace")).toBeVisible();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/builder/me",
      expect.objectContaining({ method: "POST" }),
    );
    expect(replace).not.toHaveBeenCalled();
  });

  it("offers a retry, not a bounce, when the Builder can't be made", async () => {
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url === "/api/account/beta") {
          return Response.json({ admitted: true });
        }
        if (url === "/api/builder/me" && init?.method === "POST") {
          return Response.json({ error: "down" }, { status: 500 });
        }
        return Response.json({ builder: null });
      },
    );
    vi.stubGlobal("fetch", fetchMock);
    stubTeams(0);
    const replace = vi.fn();
    renderAt("/app", <p>Personal workspace</p>, replace);
    expect(
      await screen.findByRole("button", { name: "Try again" }),
    ).toBeVisible();
    expect(screen.queryByText("Personal workspace")).not.toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("opens the workspace for an account with a Builder", async () => {
    stubBuilderRead(Response.json({ builder: { handle: "mara" } }));
    stubTeams(0);
    const replace = vi.fn();
    renderAt("/app", <p>Personal workspace</p>, replace);
    expect(await screen.findByText("Personal workspace")).toBeVisible();
    expect(replace).not.toHaveBeenCalled();
  });

  it("does not force a person on an Organization\u2019s team through onboarding", async () => {
    Object.assign(getAuth().currentUser!, { emailVerified: true });
    stubBuilderRead(Response.json({ builder: null }));
    stubTeams(1);
    const replace = vi.fn();
    renderAt("/app", <p>Personal workspace</p>, replace);
    expect(await screen.findByText("Personal workspace")).toBeVisible();
    expect(replace).not.toHaveBeenCalled();
  });

  it("keeps the workspace open when the Builder read fails", async () => {
    stubBuilderRead(Response.json({ error: "down" }, { status: 500 }));
    stubTeams(0);
    const replace = vi.fn();
    renderAt("/app", <p>Personal workspace</p>, replace);
    expect(await screen.findByText("Personal workspace")).toBeVisible();
    expect(replace).not.toHaveBeenCalled();
  });

  it("never reads or requires a Builder at /admin, and leaves its frame to the admin layout's sidebar", () => {
    Object.assign(getAuth().currentUser!, { emailVerified: true });
    const fetchMock = stubBuilderRead(Response.json({ builder: null }));
    stubTeams(0);
    // restoreAllMocks() in the previous test emptied the shared observer mock.
    stubObserver();
    const replace = vi.fn();
    renderAt("/admin", <p>Operator tools</p>, replace);
    expect(screen.getByText("Operator tools")).toBeVisible();
    // admin/layout.tsx draws the site's sidebar; no second, bare bar here.
    expect(
      screen.queryByRole("link", { name: "Buffalo Projects home" }),
    ).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });

  it("leaves the profile's own screens without the standalone bar", async () => {
    stubBuilderRead(Response.json({ builder: { handle: "mara" } }));
    stubTeams(0);
    renderAt("/app/team", <p>Team</p>);
    expect(await screen.findByText("Team")).toBeVisible();
    expect(
      screen.queryByRole("link", { name: "Buffalo Projects home" }),
    ).not.toBeInTheDocument();
  });
});

describe("profiles and organizations beta", () => {
  it("shows the beta screen to an account outside the beta, and not the workspace", async () => {
    stubObserver();
    stubBuilderRead(Response.json({ builder: { handle: "mara" } }), {
      admitted: false,
    });
    stubTeams(0);
    const replace = vi.fn();
    renderAt("/app/team", <p>Team</p>, replace);
    expect(
      await screen.findByRole("heading", {
        name: "Profiles and organizations are still being built.",
      }),
    ).toBeVisible();
    // Its main move is joining the waitlist; jobs and events stay open.
    expect(
      screen.getByRole("link", { name: "Join the waitlist" }),
    ).toHaveAttribute("href", "/beta");
    expect(screen.getByRole("link", { name: "Browse jobs" })).toHaveAttribute(
      "href",
      "/jobs",
    );
    expect(screen.getByRole("link", { name: "See events" })).toHaveAttribute(
      "href",
      "/events",
    );
    expect(screen.queryByText("Team")).not.toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("shows a person waiting in line their place on every part of the profile", async () => {
    for (const [path, page] of [
      ["/app", "Owner home probe"],
      ["/app/sources", "Sources probe"],
      ["/app/team", "Team probe"],
      ["/app/project/mara/shop", "Project probe"],
    ] as const) {
      stubObserver();
      stubBuilderRead(Response.json({ builder: { handle: "mara" } }), {
        admitted: false,
        waiting: true,
        place: 4,
      });
      stubTeams(0);
      renderAt(path, <p>{page}</p>);
      expect(
        await screen.findByRole("heading", {
          name: "Your profile opens when you’re let in.",
        }),
      ).toBeVisible();
      expect(
        screen.getByText("You’re on the waitlist, 4th in line."),
      ).toBeVisible();
      expect(
        screen.getByRole("link", { name: "Leave the list" }),
      ).toHaveAttribute("href", "/beta");
      expect(screen.queryByText(page)).not.toBeInTheDocument();
      expect(screen.queryByText(/board/u)).not.toBeInTheDocument();
      expect(
        screen.queryByRole("heading", {
          name: "Profiles and organizations are still being built.",
        }),
      ).not.toBeInTheDocument();
      cleanup();
    }
  });

  it("says nothing about a place it couldn't read", async () => {
    stubObserver();
    stubBuilderRead(Response.json({ builder: { handle: "mara" } }), {
      admitted: false,
      waiting: true,
      place: null,
    });
    stubTeams(0);
    renderAt("/app", <p>Owner home probe</p>);
    expect(await screen.findByText("You’re on the waitlist.")).toBeVisible();
    expect(screen.queryByText(/in line/u)).not.toBeInTheDocument();
  });

  it("opens everything as before to a person let in, with no waiting band", async () => {
    stubObserver();
    stubBuilderRead(Response.json({ builder: { handle: "mara" } }), {
      admitted: true,
      waiting: false,
      place: null,
    });
    stubTeams(0);
    renderAt("/app", <p>Personal workspace</p>);
    expect(await screen.findByText("Personal workspace")).toBeVisible();
    cleanup();
    renderAt("/app/team", <p>Team page</p>);
    expect(await screen.findByText("Team page")).toBeVisible();
    expect(
      screen.queryByRole("region", { name: "Your place on the waitlist" }),
    ).not.toBeInTheDocument();
  });

  it("keeps account settings open to every account", async () => {
    stubObserver();
    const fetchMock = stubBuilderRead(Response.json({ builder: null }), {
      admitted: false,
    });
    stubTeams(0);
    renderAt("/app/settings", <p>Settings</p>);
    expect(await screen.findByText("Settings")).toBeVisible();
    expect(fetchMock).not.toHaveBeenCalledWith(
      "/api/account/beta",
      expect.anything(),
    );
  });

  it("shows a signed-out visitor the beta screen with a way back in", async () => {
    stubObserver();
    useAuthStore.setState({ user: null });
    const replace = vi.fn();
    renderAt("/app", <p>Personal workspace</p>, replace);
    expect(
      await screen.findByRole("link", { name: "Sign in" }),
    ).toHaveAttribute("href", "/signin?redirect=%2Fapp");
    expect(replace).not.toHaveBeenCalled();
  });
});
