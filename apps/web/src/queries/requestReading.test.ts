import { describe, expect, it } from "vitest";

import {
  RequestReadingSchema,
  calendar,
  readingInstructions,
  readingMessage,
} from "./requestReading";

const blank = {
  kind: "jobs",
  followUp: false,
  events: {
    topic: "all",
    from: null,
    to: null,
    admission: null,
    format: null,
    count: null,
    distinct: false,
    similarTo: null,
  },
  jobs: {
    workMode: "remote",
    seniority: null,
    opportunityKind: null,
    sector: null,
    techOnly: false,
    town: null,
    minAnnualPay: 90000,
    payAsWritten: "90k",
    roleWords: "software",
    employer: null,
    noDegreeRequired: false,
    count: null,
  },
  cannotApply: [{ phrase: "not entry level", reason: "exclusion" }],
  notUsed: [],
};

describe("request reading", () => {
  it("gives the model 28 New York days with their weekdays, today first", () => {
    const days = calendar("2026-11-10").split("\n");
    expect(days).toHaveLength(28);
    expect(days[0]).toBe("2026-11-10 Tuesday (today)");
    expect(days[4]).toBe("2026-11-14 Saturday");
    expect(days.at(-1)).toBe("2026-12-07 Monday");
  });

  it("puts the rules and the calendar in the instructions", () => {
    const text = readingInstructions("2026-11-10");
    expect(text).toContain(
      "Do not answer the question and do not invent anything",
    );
    expect(text).toContain("2026-11-10 Tuesday (today)");
  });

  it("sends only the message and the previous structured filters, never earlier text", () => {
    expect(
      readingMessage("only free ones", {
        kind: "events",
        criteria: { topic: "tech" },
      }),
    ).toBe(
      'Previous search in this thread (events): {"topic":"tech"}\nMessage: only free ones',
    );
    expect(readingMessage("senior", { kind: "jobs" })).toBe(
      "Previous question in this thread was about jobs.\nMessage: senior",
    );
    expect(readingMessage("x".repeat(1200), undefined)).toBe(
      "Message: " + "x".repeat(1000),
    );
  });

  it("accepts a complete reading and rejects an unknown kind", () => {
    expect(RequestReadingSchema.parse(blank).jobs.roleWords).toBe("software");
    expect(
      RequestReadingSchema.safeParse({ ...blank, kind: "weather" }).success,
    ).toBe(false);
  });
});
