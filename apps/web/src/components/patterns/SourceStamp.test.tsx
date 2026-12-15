import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ASK_AGENT_HREF, SourceStamp } from "./PageHead";

const NOW = new Date("2026-12-14T14:00:00Z");

describe("SourceStamp", () => {
  it("says whose word it is and when it was checked, in Buffalo time", () => {
    render(
      <SourceStamp
        from="180 employers’ postings"
        checkedAt="2026-12-14T11:12:00Z"
        now={NOW}
      />,
    );
    expect(
      screen.getByText(/From 180 employers’ postings · checked/u),
    ).toBeTruthy();
    expect(screen.getByText("Dec 14, 6:12 AM").getAttribute("datetime")).toBe(
      "2026-12-14T11:12:00Z",
    );
    expect(screen.getByRole("img", { name: "Checked recently" })).toBeTruthy();
  });

  it("shows an old check as old instead of hiding it", () => {
    render(
      <SourceStamp
        from="each organizer’s own page"
        checkedAt="2026-12-07"
        now={NOW}
      />,
    );
    expect(screen.getByText("Dec 7")).toBeTruthy();
    expect(
      screen.getByRole("img", { name: "Checked on an earlier day" }),
    ).toBeTruthy();
  });

  it("leaves the time out when there was no check, and links to agents on ask", () => {
    render(
      <SourceStamp from="31 organizers’ own pages" checkedAt={null} ask />,
    );
    expect(screen.queryByText(/checked/u)).toBeNull();
    expect(
      screen
        .getByRole("link", { name: "Ask Claude or ChatGPT" })
        .getAttribute("href"),
    ).toBe(ASK_AGENT_HREF);
  });
});
