import { render, screen } from "@testing-library/react";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PublicShellNav } from "./PublicShellNav";

import { useAuthStore } from "@/stores/authStore";

function renderAt(pathname: string) {
  return render(
    <PathnameContext.Provider value={pathname}>
      <PublicShellNav />
    </PathnameContext.Provider>,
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

  it("steps aside on the cohort page, which is the board itself", () => {
    renderAt("/cohorts/october-13");
    expect(
      screen.queryByRole("button", { name: /Tuesday, October 13/u }),
    ).not.toBeInTheDocument();
  });
});
