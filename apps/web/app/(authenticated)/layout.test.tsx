import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { getAuth } from "firebase/auth";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import {
  PathnameContext,
  SearchParamsContext,
} from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { ViewTransitions } from "next-view-transitions";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as providers from "../providers";
import { useAuthStore } from "@/stores/authStore";
import { teamClient, type MyTeam } from "@/teams/client";
import { agentRulesSchema } from "@/teams/contracts";
import { WaitingBand } from "@/waitlist/ui/WaitingBand";
import { useWaiting } from "@/waitlist/ui/WaitingContext";
import AuthenticatedLayout from "./layout";

/** Stands in for the board: draws the band when the layout says the person is waiting. */
function BoardProbe() {
  const waiting = useWaiting();
  return waiting ? (
    <WaitingBand place={waiting.place} />
  ) : (
    <p>Personal workspace</p>
  );
}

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
          <ViewTransitions>
            <AuthenticatedLayout>{children}</AuthenticatedLayout>
          </ViewTransitions>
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
  it("sends an account with no Builder to profile setup and returns it here", async () => {
    stubBuilderRead(Response.json({ builder: null }));
    stubTeams(0);
    const replace = vi.fn();
    renderAt("/app", <p>Personal workspace</p>, replace);
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith(
        "/join?start=account&redirect=%2Fapp",
      ),
    );
    expect(screen.queryByText("Personal workspace")).not.toBeInTheDocument();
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

  it("never reads or requires a Builder at /admin, and gives it a way home", () => {
    Object.assign(getAuth().currentUser!, { emailVerified: true });
    const fetchMock = stubBuilderRead(Response.json({ builder: null }));
    stubTeams(0);
    // restoreAllMocks() in the previous test emptied the shared observer mock.
    stubObserver();
    const replace = vi.fn();
    renderAt("/admin", <p>Operator tools</p>, replace);
    expect(screen.getByText("Operator tools")).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Buffalo Projects home" }),
    ).toHaveAttribute("href", "/app");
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

  it("opens the board to a person waiting in line, with their place over it", async () => {
    stubObserver();
    stubBuilderRead(Response.json({ builder: { handle: "mara" } }), {
      admitted: false,
      waiting: true,
      place: 4,
    });
    stubTeams(0);
    renderAt("/app", <BoardProbe />);
    expect(
      await screen.findByRole("region", {
        name: "Your place on the waitlist",
      }),
    ).toBeVisible();
    expect(
      screen.getByText("You’re on the waitlist, 4th in line."),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Leave the list" }),
    ).toHaveAttribute("href", "/beta");
    expect(
      screen.queryByRole("heading", {
        name: "Profiles and organizations are still being built.",
      }),
    ).not.toBeInTheDocument();
  });

  it("lets a person waiting in line bring work in from GitHub", async () => {
    stubObserver();
    stubBuilderRead(Response.json({ builder: { handle: "mara" } }), {
      admitted: false,
      waiting: true,
      place: 9,
    });
    stubTeams(0);
    renderAt("/app/import", <p>From GitHub</p>);
    expect(await screen.findByText("From GitHub")).toBeVisible();
  });

  it("tells a person waiting in line that Team opens when they are let in", async () => {
    stubObserver();
    stubBuilderRead(Response.json({ builder: { handle: "mara" } }), {
      admitted: false,
      waiting: true,
      place: 4,
    });
    stubTeams(0);
    renderAt("/app/team", <p>Team page</p>);
    expect(
      await screen.findByRole("heading", {
        name: "Team opens when you’re let in.",
      }),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Go to your board" }),
    ).toHaveAttribute("href", "/app");
    expect(
      screen.getByText("You’re on the waitlist, 4th in line."),
    ).toBeVisible();
    expect(screen.queryByText("Team page")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", {
        name: "Profiles and organizations are still being built.",
      }),
    ).not.toBeInTheDocument();
  });

  it("keeps a project's own page closed while its owner waits in line", async () => {
    stubObserver();
    stubBuilderRead(Response.json({ builder: { handle: "mara" } }), {
      admitted: false,
      waiting: true,
      place: null,
    });
    stubTeams(0);
    renderAt("/app/project/mara/shop", <p>Project page</p>);
    expect(
      await screen.findByRole("heading", {
        name: "This project’s page opens when you’re let in.",
      }),
    ).toBeVisible();
    expect(screen.getByText("You’re on the waitlist.")).toBeVisible();
    expect(screen.queryByText("Project page")).not.toBeInTheDocument();
  });

  it("opens everything as before to a person let in, with no waiting band", async () => {
    stubObserver();
    stubBuilderRead(Response.json({ builder: { handle: "mara" } }), {
      admitted: true,
      waiting: false,
      place: null,
    });
    stubTeams(0);
    renderAt("/app", <BoardProbe />);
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
