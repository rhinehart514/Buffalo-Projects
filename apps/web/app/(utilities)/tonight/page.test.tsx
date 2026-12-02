import { render as renderPage, screen } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import TonightPage from "./page";

/** The events grid keeps its sort in the address, so pages render under nuqs. */
function render(page: ReactElement) {
  return renderPage(page, { wrapper: NuqsTestingAdapter });
}

afterEach(() => vi.useRealTimers());

describe("/tonight", () => {
  it.each([
    // Tuesday, October 20, 2026, 7 pm in Buffalo: the QR's own night.
    ["a cohort night", "2026-10-20T23:00:00.000Z"],
    // Monday, October 19, 2026, 4 pm in Buffalo.
    ["any other night", "2026-10-19T20:00:00.000Z"],
  ])("lists events on %s", async (_night, now) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(now));
    render(await TonightPage());
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /^(Tonight in Buffalo|Nothing listed tonight)$/,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "All Buffalo events" }),
    ).toHaveAttribute("href", "/events");
  });
});
