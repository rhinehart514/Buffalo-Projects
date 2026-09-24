import { describe, expect, it } from "vitest";

import { nextNight, ticketDate } from "../night";

const at = (iso: string) => Date.parse(iso);

describe("nextNight", () => {
  it("shows the first night while it is still days away", () => {
    expect(nextNight(at("2026-09-23T12:00:00-04:00"))).toEqual({
      date: "2026-10-13",
      phase: "ahead",
    });
  });

  it("says tonight on the day, then open once doors open", () => {
    expect(nextNight(at("2026-10-13T09:00:00-04:00")).phase).toBe("today");
    expect(nextNight(at("2026-10-13T18:00:00-04:00")).phase).toBe("open");
    expect(nextNight(at("2026-10-13T20:59:00-04:00")).phase).toBe("open");
  });

  it("rolls to the next Tuesday once doors close", () => {
    expect(nextNight(at("2026-10-13T21:00:00-04:00"))).toEqual({
      date: "2026-10-20",
      phase: "ahead",
    });
  });

  it("skips a holiday week when it rolls over", () => {
    expect(nextNight(at("2026-11-17T21:30:00-05:00"))).toEqual({
      date: "2026-12-01",
      phase: "ahead",
    });
  });
});

describe("ticketDate", () => {
  it("keeps a two-digit day so the tiles never change width", () => {
    expect(ticketDate("2026-10-13")).toBe("TUE 13 OCT");
    expect(ticketDate("2026-12-01")).toBe("TUE 01 DEC");
  });
});
