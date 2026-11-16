import { describe, expect, it } from "vitest";

import {
  parseTime,
  payText,
  readPay,
  tidyLink,
  timeLabel,
  timeValue,
  upcomingDays,
} from "./offeringInput";

describe("parseTime", () => {
  it("reads a time the way people say it", () => {
    expect(parseTime("6pm")).toEqual({ hour: 18, minute: 0 });
    expect(parseTime("6:30 PM")).toEqual({ hour: 18, minute: 30 });
    expect(parseTime("9 a.m.")).toEqual({ hour: 9, minute: 0 });
    expect(parseTime("12am")).toEqual({ hour: 0, minute: 0 });
    expect(parseTime("18:45")).toEqual({ hour: 18, minute: 45 });
    expect(parseTime("noon")).toEqual({ hour: 12, minute: 0 });
  });

  it("takes a bare early hour as the evening and a bare late one as said", () => {
    expect(parseTime("6")).toEqual({ hour: 18, minute: 0 });
    expect(parseTime("10")).toEqual({ hour: 10, minute: 0 });
  });

  it("returns null for what is not a time", () => {
    expect(parseTime("")).toBeNull();
    expect(parseTime("evening")).toBeNull();
    expect(parseTime("6:75")).toBeNull();
    expect(parseTime("13pm")).toBeNull();
  });
});

describe("time words", () => {
  it("says and stores a time", () => {
    expect(timeLabel({ hour: 18, minute: 0 })).toBe("6:00 pm");
    expect(timeLabel({ hour: 0, minute: 5 })).toBe("12:05 am");
    expect(timeValue({ hour: 9, minute: 5 })).toBe("09:05");
  });
});

describe("upcomingDays", () => {
  it("runs from the given day across a month's end", () => {
    const days = upcomingDays(new Date(2026, 10, 29), 4);
    expect(days.map((day) => day.value)).toEqual([
      "2026-11-29",
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
    ]);
    expect(days[0]?.weekday).toBe("Today");
    expect(days.map((day) => day.month)).toEqual(["Nov", null, "Dec", null]);
  });
});

describe("pay", () => {
  it("writes a figure or a range with its unit", () => {
    expect(payText({ low: "19", high: "21", unit: "hour" })).toBe(
      "$19–$21 an hour",
    );
    expect(payText({ low: "62,000", high: "", unit: "year" })).toBe(
      "$62,000 a year",
    );
    expect(payText({ low: "18.5", high: "", unit: "hour" })).toBe(
      "$18.50 an hour",
    );
  });

  it("is empty with no figure and null with one it can't read", () => {
    expect(payText({ low: "", high: "", unit: "hour" })).toBe("");
    expect(payText({ low: "lots", high: "", unit: "hour" })).toBeNull();
    expect(payText({ low: "30", high: "20", unit: "hour" })).toBeNull();
  });

  it("reads back only what it wrote", () => {
    expect(readPay("$19–$21 an hour")).toEqual({
      low: "19",
      high: "21",
      unit: "hour",
    });
    expect(readPay("$62,000 a year")).toEqual({
      low: "62,000",
      high: "",
      unit: "year",
    });
    expect(readPay("Competitive, with benefits")).toBeNull();
  });
});

describe("tidyLink", () => {
  it("adds the scheme a pasted address leaves off", () => {
    expect(tidyLink("example.org/apply")).toBe("https://example.org/apply");
    expect(tidyLink("http://example.org")).toBe("http://example.org/");
  });

  it("returns null for what is not a web link", () => {
    expect(tidyLink("")).toBeNull();
    expect(tidyLink("call us")).toBeNull();
    expect(tidyLink("mailto:a@example.org")).toBeNull();
    expect(tidyLink("https://user@example.org")).toBeNull();
  });
});
