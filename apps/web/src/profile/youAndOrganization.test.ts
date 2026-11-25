import { describe, expect, it } from "vitest";

import { betweenYouAnd } from "./YouAndOrganization";

import { openExchange } from "@/exchanges/core";
import type { SkillJobMatch } from "@/jobs/projectMatchContract";

const T0 = new Date("2026-11-10T15:00:00.000Z");
const ask = (name: string, organizationSlug?: string) =>
  openExchange(
    {
      kind: "question",
      subject: "Is it still open?",
      with: { kind: "organization", name, organizationSlug },
      sent: true,
    },
    `${name}-${organizationSlug ?? "none"}`,
    T0,
  );
const role = (employer: string): SkillJobMatch => ({
  jobId: `${employer}-1`,
  jobTitle: "Controls Engineer",
  employer,
  location: "East Aurora",
  kind: "Full-time",
  path: "/jobs/x",
  applicationUrl: null,
  checkedAt: null,
  skills: [
    {
      skill: "plc",
      label: "PLC",
      requirement: "required",
      postingQuote: "PLC programming",
      work: {
        line: "Wrote the PLC loop",
        entryId: "e",
        projectId: null,
        occurredAt: "",
      },
      vouched: false,
    },
  ],
  credentials: [],
  notShownYet: [],
});

describe("betweenYouAnd", () => {
  it("keeps only what is with this Organization, by its page or by its name", () => {
    const between = betweenYouAnd(
      { slug: "moog", name: "Moog" },
      {
        exchanges: [
          ask("Moog", "moog"),
          ask("moog "),
          ask("Kaleida", "kaleida"),
        ],
        roles: [role("Moog"), role("Kaleida")],
      },
    );
    expect(between.exchanges.map((item) => item.id)).toEqual([
      "Moog-moog",
      "moog -none",
    ]);
    expect(between.roles.map((item) => item.employer)).toEqual(["Moog"]);
  });

  it("doesn't match a person who happens to share the Organization's name", () => {
    const person = openExchange(
      {
        kind: "question",
        subject: "Hello?",
        with: { kind: "person", name: "Moog" },
        sent: true,
      },
      "p1",
      T0,
    );
    expect(
      betweenYouAnd(
        { slug: "moog", name: "Moog" },
        { exchanges: [person], roles: [] },
      ).exchanges,
    ).toEqual([]);
  });
});
