import { describe, expect, it } from "vitest";

import type { OrganizationAdjustment } from "@/organizationRecord/adjustmentContracts";
import { mergeRoleAnswers, publicRoleAnswers } from "./roleAnswers";

const NOW = Date.parse("2026-11-18T15:00:00.000Z");
const daysAgo = (days: number) =>
  new Date(NOW - days * 86_400_000).toISOString();

const adjustment = (
  over: Partial<OrganizationAdjustment>,
): OrganizationAdjustment => ({
  organizationId: "org:lakeside",
  recordType: "jobs.opening",
  recordId: "cnc",
  closed: false,
  pay: null,
  location: null,
  note: null,
  answer: null,
  answeredAt: null,
  answeredBy: null,
  label: null,
  updatedBy: "person:a",
  updatedAt: daysAgo(1),
  revision: 1,
  ...over,
});

const roles = [
  { recordId: "cnc", title: "CNC Machinist" },
  { recordId: "controls", title: "Controls Engineer" },
];

describe("one answer per role", () => {
  it("reads the team's answer from the role's Adjustment", () => {
    const answers = mergeRoleAnswers({
      adjustments: [
        adjustment({
          answer: "always_open",
          answeredAt: daysAgo(2),
          answeredBy: "team:person:a",
        }),
      ],
      legacy: new Map(),
      roles,
      nowMs: NOW,
    });
    expect(answers.byRecord.get("cnc")).toMatchObject({
      answer: "always_open",
      via: "team",
      fresh: true,
    });
    expect(answers.byKey.get("cnc machinist")?.answer).toBe("always_open");
  });

  it("falls back to a reply link's earlier answer only where the role has none", () => {
    const answers = mergeRoleAnswers({
      adjustments: [
        adjustment({
          answer: "still_hiring",
          answeredAt: daysAgo(1),
          answeredBy: "team:person:a",
        }),
      ],
      legacy: new Map([
        ["cnc machinist", { answer: "filled" as const, at: daysAgo(3) }],
        ["controls engineer", { answer: "filled" as const, at: daysAgo(3) }],
      ]),
      roles,
      nowMs: NOW,
    });
    expect(answers.byRecord.get("cnc")?.answer).toBe("still_hiring");
    expect(answers.byRecord.get("controls")).toMatchObject({
      answer: "filled",
      via: "link",
    });
  });

  it("reads an older “It’s filled” correction as Filled", () => {
    const answers = mergeRoleAnswers({
      adjustments: [adjustment({ closed: true, updatedAt: daysAgo(4) })],
      legacy: new Map(),
      roles,
      nowMs: NOW,
    });
    expect(answers.byRecord.get("cnc")?.answer).toBe("filled");
  });

  it("keeps a filled role named after it leaves the listings", () => {
    const answers = mergeRoleAnswers({
      adjustments: [
        adjustment({
          recordId: "gone",
          answer: "filled",
          answeredAt: daysAgo(1),
          answeredBy: "link:abc",
          closed: true,
          label: "Welder",
        }),
      ],
      legacy: new Map(),
      roles,
      nowMs: NOW,
    });
    expect(answers.byRecord.get("gone")).toMatchObject({
      title: "Welder",
      via: "link",
    });
  });

  it("shows job seekers only answers from the last 30 days", () => {
    const answers = mergeRoleAnswers({
      adjustments: [
        adjustment({
          answer: "still_hiring",
          answeredAt: daysAgo(40),
          answeredBy: "team:person:a",
        }),
      ],
      legacy: new Map([
        [
          "controls engineer",
          { answer: "still_hiring" as const, at: daysAgo(31) },
        ],
      ]),
      roles,
      nowMs: NOW,
    });
    expect(answers.byRecord.get("cnc")?.fresh).toBe(false);
    expect(answers.byRecord.has("controls")).toBe(false);
    expect(publicRoleAnswers(answers).size).toBe(0);
  });
});
