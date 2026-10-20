import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { getAuth } from "firebase/auth";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import {
  PathnameContext,
  SearchParamsContext,
} from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as providers from "../providers";
import * as managed from "@/components/workspace/ManagedResources";
import * as workspace from "@/components/workspace/WorkspaceShell";
import { useAuthStore } from "@/stores/authStore";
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
  vi.spyOn(managed, "ManagedResourcesProvider").mockImplementation(
    ({ children }) => children,
  );
  vi.spyOn(workspace, "WorkspaceShell").mockImplementation(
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
describe("organization workspace email access", () => {
  it("mounts an unverified member's workspace so its grant-authorized reads can load", () => {
    renderAt(
      "/manage/organizations/organization%3Aexample",
      <p>Organization workspace</p>,
    );
    expect(screen.getByText("Organization workspace")).toBeVisible();
    expect(
      screen.queryByRole("heading", { name: "Verify your email to continue" }),
    ).not.toBeInTheDocument();
  });
  it.each([
    "/manage/spaces/example",
    "/manage/organizations/example/invitation",
  ])("keeps the verification boundary at %s", (path) => {
    renderAt(path, <p>Management workspace</p>);
    expect(
      screen.getByRole("heading", { name: "Verify your email to continue" }),
    ).toBeVisible();
    expect(screen.queryByText("Management workspace")).not.toBeInTheDocument();
  });
});

function stubBuilderRead(response: Response) {
  const fetchMock = vi.fn(async () => response);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function stubManagedResources(count: number) {
  vi.spyOn(managed, "useManagedResources").mockReturnValue({
    resources: Array.from({ length: count }, (_, index) => ({
      type: "organization",
      id: `organization-${index}`,
      slug: null,
      name: "Example",
      role: "steward",
      lifecycle: "active",
      href: "/manage/organizations/example",
      permissions: [],
      canManage: true,
    })) as ReturnType<typeof managed.useManagedResources>["resources"],
    status: "ready",
    refresh: vi.fn(),
  });
}

describe("builder profile path", () => {
  it("sends an account with no Builder to profile setup and returns it here", async () => {
    stubBuilderRead(Response.json({ builder: null }));
    stubManagedResources(0);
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
    stubManagedResources(0);
    const replace = vi.fn();
    renderAt("/app", <p>Personal workspace</p>, replace);
    expect(await screen.findByText("Personal workspace")).toBeVisible();
    expect(replace).not.toHaveBeenCalled();
  });

  it("does not force a steward with no Builder through onboarding", async () => {
    Object.assign(getAuth().currentUser!, { emailVerified: true });
    stubBuilderRead(Response.json({ builder: null }));
    stubManagedResources(1);
    const replace = vi.fn();
    renderAt("/app", <p>Personal workspace</p>, replace);
    expect(await screen.findByText("Personal workspace")).toBeVisible();
    expect(replace).not.toHaveBeenCalled();
  });

  it("keeps the workspace open when the Builder read fails", async () => {
    stubBuilderRead(Response.json({ error: "down" }, { status: 500 }));
    stubManagedResources(0);
    const replace = vi.fn();
    renderAt("/app", <p>Personal workspace</p>, replace);
    expect(await screen.findByText("Personal workspace")).toBeVisible();
    expect(replace).not.toHaveBeenCalled();
  });

  it("never reads or requires a Builder on management routes", () => {
    const fetchMock = stubBuilderRead(Response.json({ builder: null }));
    stubManagedResources(0);
    const replace = vi.fn();
    renderAt(
      "/manage/organizations/organization%3Aexample",
      <p>Organization workspace</p>,
      replace,
    );
    expect(screen.getByText("Organization workspace")).toBeVisible();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });
});
