import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AuthNavActions } from "./AuthNavActions";

const mocks = vi.hoisted(() => ({
  pathname: "/signin",
  user: null as { uid: string } | null,
}));

vi.mock("next/navigation", () => ({
  usePathname: () => mocks.pathname,
}));

vi.mock("@/stores/authStore", () => ({
  useAuthStore: <T,>(selector: (state: Record<string, unknown>) => T) =>
    selector({ user: mocks.user, initialized: true }),
}));

describe("AuthNavActions", () => {
  beforeEach(() => {
    mocks.pathname = "/signin";
    mocks.user = null;
  });

  it("sends signed-out visitors to the Open Cohort page", async () => {
    render(<AuthNavActions />);

    const link = await screen.findByRole("link", {
      name: "Open Cohort",
    });
    expect(link).toHaveAttribute("href", "/open-cohort");
    expect(screen.queryByText(/apply/i)).not.toBeInTheDocument();
  });

  it("keeps the existing account action for signed-in visitors", async () => {
    mocks.user = { uid: "builder-1" };
    render(<AuthNavActions />);

    const link = await screen.findByRole("link", { name: "Open workspace" });
    expect(link).toHaveAttribute("href", "/app");
  });
});
