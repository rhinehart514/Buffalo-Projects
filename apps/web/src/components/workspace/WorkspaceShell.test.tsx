import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LazyMotion, domAnimation } from "motion/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WorkspaceShell } from "./WorkspaceShell";

const route = vi.hoisted(() => ({ pathname: "/app" }));
vi.mock("next/navigation", () => ({
  usePathname: () => route.pathname,
  useRouter: () => ({ prefetch: vi.fn(), replace: vi.fn() }),
}));
vi.mock("./useWorkspaceScroll", () => ({ useWorkspaceScroll: vi.fn() }));
vi.mock("@/stores/authStore", () => ({
  useAuthStore: (selector: (state: unknown) => unknown) =>
    selector({
      user: { displayName: "Jacob", email: "jacob@example.com" },
      signOut: vi.fn(),
    }),
}));
function renderShell() {
  return render(
    <LazyMotion features={domAnimation}>
      <WorkspaceShell>
        <p>Workspace content</p>
      </WorkspaceShell>
    </LazyMotion>,
  );
}
beforeEach(() => {
  route.pathname = "/app";
});
describe("personal and organization navigation", () => {
  it("keeps administration out of personal navigation and exposes registration from the account", async () => {
    renderShell();
    const nav = screen.getByRole("navigation", {
      name: "Personal",
      exact: true,
    });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual([
      "Home",
      "Projects",
      "Team",
      "Profile",
      "Settings",
      "Explore Buffalo",
    ]);
    await userEvent.click(screen.getByRole("button", { name: "Account menu" }));
    expect(
      screen.getByRole("link", { name: "Register your organization" }),
    ).toHaveAttribute("href", "/organizations/add");
    expect(
      screen.getByRole("link", { name: "Your organizations" }),
    ).toHaveAttribute("href", "/manage/organizations");
    await userEvent.keyboard("{Escape}");
    expect(
      screen.queryByRole("link", { name: "Register your organization" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Account menu" })).toHaveFocus();
  });
  it("identifies the organization interface and keeps a route back to Home", () => {
    route.pathname = "/manage/organizations";
    renderShell();
    expect(
      screen.getByRole("link", { name: "Buffalo Projects for organizations" }),
    ).toHaveAttribute("href", "/manage/organizations");
    expect(
      screen.getByRole("link", { name: "Home", exact: true }),
    ).toHaveAttribute("href", "/app");
    expect(
      screen.getByRole("navigation", { name: "Management" }),
    ).toBeVisible();
  });
});
