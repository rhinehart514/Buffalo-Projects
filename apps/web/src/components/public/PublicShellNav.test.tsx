import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PublicShellNav } from "./PublicShellNav";

const route = vi.hoisted(() => ({ pathname: "/about" }));
vi.mock("next/navigation", () => ({
  usePathname: () => route.pathname,
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("@/stores/authStore", () => ({
  useAuthStore: (selector: (state: { user: null }) => unknown) =>
    selector({ user: null }),
}));
vi.mock("./FirstSpacePopover", () => ({ FirstSpacePopover: () => null }));

describe("PublicShellNav next night", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-13T09:00:00-04:00"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("sits beside You on every public page", () => {
    route.pathname = "/about";
    render(<PublicShellNav />);
    expect(
      screen.getByRole("button", { name: /^Tonight: Tuesday, October 13/u }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Your account" })).toBeVisible();
  });

  it("steps aside on the cohort page, which is the board itself", () => {
    route.pathname = "/cohorts/october-13";
    render(<PublicShellNav />);
    expect(
      screen.queryByRole("button", { name: /Tuesday, October 13/u }),
    ).not.toBeInTheDocument();
  });
});
