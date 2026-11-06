import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import TonightPage from "./page";

afterEach(() => vi.useRealTimers());

/** The digest Next.js reads from a thrown `redirect()`. */
async function redirectDigest(): Promise<string | null> {
  try {
    await TonightPage();
    return null;
  } catch (error) {
    return error instanceof Error && "digest" in error
      ? String(error.digest)
      : null;
  }
}

describe("/tonight", () => {
  it("keeps sending the printed QR to the ship log, temporarily, on a cohort night", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    // Tuesday, October 20, 2026, 7 pm in Buffalo.
    vi.setSystemTime(new Date("2026-10-20T23:00:00.000Z"));
    expect(await redirectDigest()).toMatch(
      /^NEXT_REDIRECT;replace;\/shipped;307;/,
    );
  });

  it("lists events on any other night instead of redirecting", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    // Monday, October 19, 2026, 4 pm in Buffalo.
    vi.setSystemTime(new Date("2026-10-19T20:00:00.000Z"));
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
