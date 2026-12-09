import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SendLink, sendLinkUrl } from "./SendLink";

import AnalyticsService from "@/services/analyticsService";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("sendLinkUrl", () => {
  it("marks the link as sent, keeps the page's own query, drops the hash", () => {
    expect(
      sendLinkUrl("https://buffaloprojects.com/events/a?date=2026-12-12#x"),
    ).toBe("https://buffaloprojects.com/events/a?date=2026-12-12&via=share");
  });

  it("never stacks a second marker", () => {
    expect(sendLinkUrl("https://buffaloprojects.com/jobs/a?via=mcp")).toBe(
      "https://buffaloprojects.com/jobs/a?via=share",
    );
  });
});

describe("SendLink", () => {
  it("copies the marked link on a desktop and counts one share with no personal data", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({ matches: false }));
    const track = vi
      .spyOn(AnalyticsService, "track")
      .mockImplementation(() => undefined);

    render(
      <SendLink
        kind="job"
        path="/jobs/acme-analyst-x1"
        title="Analyst at Acme"
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /send to someone/i }));

    await waitFor(() =>
      expect(screen.getByRole("button")).toHaveTextContent("Link copied"),
    );
    expect(writeText).toHaveBeenCalledWith(
      `${window.location.origin}/jobs/acme-analyst-x1?via=share`,
    );
    expect(track).toHaveBeenCalledWith("share", {
      method: "copy",
      content_type: "job",
      item_id: "acme-analyst-x1",
    });
  });

  it("opens the phone's share sheet and counts nothing when it is dismissed", async () => {
    const share = vi
      .fn()
      .mockRejectedValue(new DOMException("dismissed", "AbortError"));
    vi.stubGlobal("navigator", { ...navigator, share });
    vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({ matches: true }));
    const track = vi
      .spyOn(AnalyticsService, "track")
      .mockImplementation(() => undefined);

    render(<SendLink kind="event" path="/events/show" title="The show" />);
    fireEvent.click(screen.getByRole("button"));

    await waitFor(() => expect(share).toHaveBeenCalled());
    expect(share).toHaveBeenCalledWith({
      title: "The show",
      url: `${window.location.origin}/events/show?via=share`,
    });
    expect(track).not.toHaveBeenCalled();
  });
});
