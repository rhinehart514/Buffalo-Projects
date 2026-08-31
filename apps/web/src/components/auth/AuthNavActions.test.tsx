import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AuthNavActions } from "./AuthNavActions";

const mocks = vi.hoisted(() => ({
  pathname: "/signin",
  search: "",
  user: null as { uid: string } | null,
}));

vi.mock("next/navigation", () => ({
  usePathname: () => mocks.pathname,
  useSearchParams: () => new URLSearchParams(mocks.search),
}));

vi.mock("@/stores/authStore", () => ({
  useAuthStore: <T,>(selector: (state: Record<string, unknown>) => T) =>
    selector({ user: mocks.user, initialized: true }),
}));

describe("AuthNavActions", () => {
  beforeEach(() => {
    mocks.pathname = "/signin";
    mocks.search = "";
    mocks.user = null;
  });

  it("offers signed-out visitors a way back to the map", async () => {
    render(<AuthNavActions />);

    expect(
      await screen.findByRole("link", { name: "Explore the map" }),
    ).toHaveAttribute("href", "/");
    expect(
      screen.queryByRole("link", { name: "Sign in" }),
    ).not.toBeInTheDocument();
  });

  it("returns signed-in visitors to their work", async () => {
    mocks.user = { uid: "builder-1" };
    render(<AuthNavActions />);

    const link = await screen.findByRole("link", { name: "Your work" });
    expect(link).toHaveAttribute("href", "/app");
  });

  it("preserves a safe return destination in the sign-in handoff", async () => {
    mocks.pathname = "/join";
    mocks.search = "redirect=/app/projects/project-1";
    render(<AuthNavActions />);

    expect(
      await screen.findByRole("link", { name: "Sign in" }),
    ).toHaveAttribute("href", "/signin?redirect=%2Fapp%2Fprojects%2Fproject-1");
  });

  it("does not carry an external redirect into the sign-in handoff", async () => {
    mocks.pathname = "/join";
    mocks.search = "redirect=//example.com";
    render(<AuthNavActions />);

    expect(
      await screen.findByRole("link", { name: "Sign in" }),
    ).toHaveAttribute("href", "/signin");
  });
});
