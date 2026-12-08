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
