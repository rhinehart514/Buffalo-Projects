import { describe, expect, it } from "vitest";

import { postingNow } from "./posting";

const opened = {
  openedAt: "2026-12-02T15:00:00.000Z",
  payAtOpen: "$18/hr",
  spansAtOpen: 1,
};
const listedSince = [{ listedAt: "2026-11-20T11:00:00.000Z", removedAt: null }];

describe("postingNow", () => {
  it("says a listing that is still up is open, with its pay", () => {
    expect(postingNow(opened, { pay: "$18/hr" }, listedSince)).toEqual({
      state: "open",
      at: null,
      pay: "$18/hr",
    });
  });

  it("says a listing the source took down is closed, and when", () => {
    expect(
      postingNow(opened, null, [
        {
          listedAt: "2026-11-20T11:00:00.000Z",
          removedAt: "2026-12-11T11:00:00.000Z",
        },
      ]),
    ).toEqual({ state: "closed", at: "2026-12-11T11:00:00.000Z", pay: null });
  });

  it("calls a listing missing from the record closed without a date", () => {
    expect(postingNow(opened, null, [])).toEqual({
      state: "closed",
      at: null,
      pay: null,
    });
  });

  it("says a listing that came down and went up again after opening was reposted", () => {
    expect(
      postingNow(opened, { pay: "$18/hr" }, [
        {
          listedAt: "2026-11-20T11:00:00.000Z",
          removedAt: "2026-12-05T11:00:00.000Z",
        },
        { listedAt: "2026-12-08T11:00:00.000Z", removedAt: null },
      ]),
    ).toEqual({
      state: "reposted",
      at: "2026-12-08T11:00:00.000Z",
      pay: "$18/hr",
    });
  });

  it("does not call a span from before the link was opened a repost", () => {
    expect(
      postingNow({ ...opened, spansAtOpen: 1 }, { pay: "$18/hr" }, [
        {
          listedAt: "2026-10-01T11:00:00.000Z",
          removedAt: "2026-10-20T11:00:00.000Z",
        },
        { listedAt: "2026-11-20T11:00:00.000Z", removedAt: null },
      ]).state,
    ).toBe("open");
  });

  it("says pay appeared when the listing showed none", () => {
    expect(
      postingNow(
        { ...opened, payAtOpen: null },
        { pay: "$17.50/hr" },
        listedSince,
      ),
    ).toEqual({ state: "pay-posted", at: null, pay: "$17.50/hr" });
  });

  it("says pay moved when the posted pay differs", () => {
    expect(postingNow(opened, { pay: "$20/hr" }, listedSince).state).toBe(
      "pay-changed",
    );
  });

  it("never calls pay that disappeared a change it can stand behind", () => {
    expect(postingNow(opened, { pay: null }, listedSince).state).toBe("open");
  });
});
