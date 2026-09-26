import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PublicShellNav } from "./PublicShellNav";

import { useAuthStore } from "@/stores/authStore";
import { NextRouterFrame } from "@/test/NextRouterFrame";

function renderAt(pathname: string) {
  render(
    <NextRouterFrame pathname={pathname}>
      <PublicShellNav />
    </NextRouterFrame>,
  );
}

describe("PublicShellNav next night", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-13T09:00:00-04:00"));
    useAuthStore.setState({ user: null });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("sits beside You on every public page", () => {
    renderAt("/about");
    expect(
      screen.getByRole("button", { name: /^Tonight: Tuesday, October 13/u }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Your account" })).toBeVisible();
  });

  it("keeps the bar to Explore Buffalo, the night, and You", () => {
    vi.setSystemTime(new Date("2026-10-06T09:00:00-04:00"));
    renderAt("/about");
    const chip = screen.getByRole("button", {
      name: /^Next night: Tuesday, October 13/u,
    });
    expect(chip).not.toHaveTextContent("Next night");
    expect(
      screen.queryByRole("button", { name: "Our first space" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Explore Buffalo" })).toBeVisible();
  });

  it("steps aside on the cohort page, which is the board itself", () => {
    renderAt("/cohorts/october-13");
    expect(
      screen.queryByRole("button", { name: /Tuesday, October 13/u }),
    ).not.toBeInTheDocument();
  });
});
