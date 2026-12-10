import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { confirmedLabel } from "./ConfirmedTime";
import { SourceConfirmationLine } from "./JobTrust";

import type { JobSourceConfirmation } from "@/jobs/listingTrust";

const AT = "2026-10-16T11:17:14.277Z";

const current: JobSourceConfirmation = {
  state: "current",
  at: AT,
  sourceName: "GEICO",
  sourceIsEmployer: true,
  sourceUrl: "https://careers.geico.example/jobs",
};

describe("confirmedLabel", () => {
  it("never says today without the reader's clock", () => {
    expect(confirmedLabel(AT, null, "time")).toBe("7:17 AM on October 16");
    expect(confirmedLabel(AT, null, "day", "short")).toBe("on Oct 16");
    // A grid cell sits under its column heading, so it drops the "on".
    expect(confirmedLabel(AT, null, "day", "short", true)).toBe("Oct 16");
  });

  it("says today or yesterday on the reader's Buffalo day", () => {
    expect(confirmedLabel(AT, new Date("2026-10-16T20:00:00Z"), "time")).toBe(
      "7:17 AM today",
    );
    expect(confirmedLabel(AT, new Date("2026-10-17T15:00:00Z"), "day")).toBe(
      "yesterday",
    );
    expect(confirmedLabel(AT, new Date("2026-10-20T15:00:00Z"), "day")).toBe(
      "on October 16",
    );
  });
});

describe("SourceConfirmationLine", () => {
  it("links the employer’s page through the counted route", () => {
    render(
      <SourceConfirmationLine
        confirmation={current}
        goPath="/go/job/geico-claims?to=source"
      />,
    );
    const link = screen.getByRole("link", { name: "GEICO’s site" });
    expect(link).toHaveAttribute("href", "/go/job/geico-claims?to=source");
    expect(link).toHaveAttribute(
      "data-outbound-url",
      "https://careers.geico.example/jobs",
    );
    expect(link.closest("span")?.parentElement).toHaveTextContent(
      /^Still on GEICO’s site as of 7:17 AM (today|yesterday|on October 16)\.$/,
    );
  });

  it("names a republishing board", () => {
    render(
      <SourceConfirmationLine
        confirmation={{
          ...current,
          sourceName: "43North",
          sourceIsEmployer: false,
        }}
        goPath={null}
      />,
    );
    const line = screen.getByRole("link", {
      name: "43North’s job board",
    }).parentElement;
    expect(line).toHaveTextContent(/Still listed on 43North’s job board as of/);
  });

  it("says whose job it is when a board carries many employers", () => {
    const { container, rerender } = render(
      <SourceConfirmationLine
        confirmation={{
          ...current,
          sourceName: "43North",
          sourceIsEmployer: false,
        }}
        goPath={null}
        employer="ACV Auctions"
      />,
    );
    expect(
      screen.getByRole("link", { name: "43North’s job board" }),
    ).toBeInTheDocument();
    expect(container).toHaveTextContent(
      /^ACV Auctions job, read from 43North’s job board · checked 7:17 AM (today|yesterday|on October 16)\.$/,
    );
    rerender(
      <SourceConfirmationLine
        confirmation={{
          ...current,
          state: "last",
          at: "2026-10-13T12:00:00Z",
          sourceName: "43North",
          sourceIsEmployer: false,
        }}
        goPath={null}
        employer="ACV Auctions"
      />,
    );
    expect(container).toHaveTextContent(
      /^ACV Auctions job, read from 43North’s job board · last confirmed (yesterday|on October 13)\.$/,
    );
  });

  it("keeps the short line when the board is the employer's own", () => {
    const { container } = render(
      <SourceConfirmationLine
        confirmation={{
          ...current,
          sourceName: "43North",
          sourceIsEmployer: false,
        }}
        goPath={null}
        employer="43North"
      />,
    );
    expect(container).toHaveTextContent(/^Still listed on 43North’s job board/);
  });

  it("says last confirmed when the source did not scan cleanly", () => {
    const { container } = render(
      <SourceConfirmationLine
        confirmation={{ ...current, state: "last", at: "2026-10-13T12:00:00Z" }}
        goPath={null}
      />,
    );
    expect(container).toHaveTextContent(
      /^Last confirmed (on October 13|yesterday|today) at GEICO’s site\.$/,
    );
    expect(container).not.toHaveTextContent(/Still on/);
  });
});
