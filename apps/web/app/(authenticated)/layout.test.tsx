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
import * as managed from "@/components/workspace/ManagedResources";
import * as workspace from "@/components/workspace/WorkspaceShell";
import { useAuthStore } from "@/stores/authStore";
import AuthenticatedLayout from "./layout";

function renderAt(pathname: string, children: ReactNode) {
  return render(
    <AppRouterContext.Provider
      value={{
        back: vi.fn(),
        forward: vi.fn(),
        push: vi.fn(),
        replace: vi.fn(),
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
  useAuthStore.setState({ user, initialized: true, loading: false });
});
afterEach(() => {
  cleanup();
  Object.assign(getAuth().currentUser!, { emailVerified: true });
  useAuthStore.setState({ user: null, initialized: false, loading: true });
  vi.restoreAllMocks();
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
