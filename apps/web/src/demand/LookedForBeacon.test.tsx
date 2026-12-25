// @vitest-environment-options {"url":"https://buffaloprojects.com/jobs"}

import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LookedForBeacon } from "./LookedForBeacon";
import { SEARCH_MISS_ENDPOINT } from "./lookedFor";

import { storeAnalyticsConsent } from "@/services/analyticsConsent";

const sendBeacon = vi.fn((_url: string, _body: string) => true);

const BROWSER = {
  userAgent: "Mozilla/5.0 (X11; Linux x86_64) Firefox/140.0",
  webdriver: false,
  sendBeacon,
};

beforeEach(() => {
  vi.useFakeTimers();
  sendBeacon.mockClear();
  localStorage.clear();
  vi.stubGlobal("navigator", BROWSER);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function settle() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1500);
  });
  // The list of terms loads on a miss.
  vi.useRealTimers();
  await vi.dynamicImportSettled();
  vi.useFakeTimers();
}

const sent = () =>
  sendBeacon.mock.calls.map(([url, body]) => [url, JSON.parse(body)]);

describe("LookedForBeacon", () => {
  it("sends listed ids for a search that missed, never its words", async () => {
    render(
      <LookedForBeacon
        kind="job"
        query="remote nurse for Maria Whitfield"
        results={0}
      />,
    );
    await settle();
    expect(sent()).toEqual([
      [
        SEARCH_MISS_ENDPOINT,
        {
          kind: "job",
          outcome: "none",
          terms: ["sector-healthcare", "work-remote"],
        },
      ],
    ]);
  });

  it("counts the words someone settled on, once", async () => {
    const { rerender } = render(
      <LookedForBeacon kind="funding" query="gra" results={9} />,
    );
    await act(async () => vi.advanceTimersByTimeAsync(500));
    rerender(<LookedForBeacon kind="funding" query="grants" results={8} />);
    await settle();
    rerender(<LookedForBeacon kind="funding" query="" results={30} />);
    rerender(<LookedForBeacon kind="funding" query="Grants " results={8} />);
    await settle();
    expect(sent().map(([, body]) => body)).toEqual([
      { kind: "funding", outcome: "found", terms: [] },
    ]);
  });

  it("sends nothing for a decline or signal, a crawler, or no words", async () => {
    storeAnalyticsConsent("denied");
    render(<LookedForBeacon kind="event" query="chess" results={0} />);
    await settle();
    localStorage.clear();
    vi.stubGlobal("navigator", { ...BROWSER, globalPrivacyControl: true });
    render(<LookedForBeacon kind="event" query="chess night" results={0} />);
    await settle();
    vi.stubGlobal("navigator", BROWSER);
    render(<LookedForBeacon kind="event" query="  " results={0} />);
    render(<LookedForBeacon kind="event" query={null} results={0} />);
    await settle();
    vi.stubGlobal("navigator", { ...BROWSER, webdriver: true });
    render(<LookedForBeacon kind="event" query="chess club" results={0} />);
    await settle();
    expect(sendBeacon).not.toHaveBeenCalled();
  });
});
