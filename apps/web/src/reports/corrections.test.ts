import { describe, expect, it } from "vitest";

import {
  correctionLog,
  correctionsFor,
  REPORT_CORRECTIONS,
} from "./corrections";

describe("correctionLog", () => {
  it("merges report and data corrections, newest first", () => {
    const log = correctionLog(
      [
        {
          on: "2026-10-14",
          appliesToPublishedBefore: "2026-10-14",
          text: "Report fix.",
        },
      ],
      [
        { on: "2026-10-20", text: "Later data fix." },
        { on: "2026-10-01", text: "Earlier data fix." },
      ],
    );
    expect(log).toEqual([
      { on: "2026-10-20", scope: "data", text: "Later data fix." },
      { on: "2026-10-14", scope: "report", text: "Report fix." },
      { on: "2026-10-01", scope: "data", text: "Earlier data fix." },
    ]);
  });

  it("lists every committed report correction", () => {
    expect(
      correctionLog().filter((entry) => entry.scope === "report"),
    ).toHaveLength(REPORT_CORRECTIONS.length);
  });

  it("still attaches a report correction only to earlier editions", () => {
    expect(correctionsFor("2026-09-01")).toHaveLength(1);
    expect(correctionsFor("2026-10-14")).toHaveLength(0);
  });
});
