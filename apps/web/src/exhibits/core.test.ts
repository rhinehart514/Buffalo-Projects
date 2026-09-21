import { describe, expect, it } from "vitest";

import { exhibitCommandSchema, exhibitRecordSchema } from "./contracts";
import { publicExhibit } from "./core";

const record = exhibitRecordSchema.parse({
  id: "fixture",
  ownerId: "private-owner",
  revision: 1,
  createdAt: "2026-10-13T12:00:00Z",
  updatedAt: "2026-10-13T12:00:00Z",
  project: { ownerId: "private-owner", projectId: "private-project" },
  title: "A working prototype",
  details: {
    format: "hardware",
    question: "Can this be made?",
    before: "A drawing",
    now: "A physical prototype",
    learned: "The mount needs another iteration",
    nextNeed: "Testers",
    demoUrl: null,
    allowScienceFairDisplay: false,
  },
  evidence: [
    {
      workEntryId: "private-entry",
      title: "Prototype delivered",
      links: ["https://example.org/proof"],
      fingerprint: "private-hash",
    },
  ],
  askId: null,
  publication: "published",
  sourceFingerprint: "private-source-hash",
  approvedAt: "2026-10-13T12:00:00Z",
});

describe("owner-approved science-fair exhibits", () => {
  it.each(["software", "hardware", "research", "service", "other"])(
    "supports %s without venture or pitch fields",
    (format) => {
      const parsed = exhibitRecordSchema.parse({
        ...record,
        details: { ...record.details, format },
      });
      expect(publicExhibit(parsed)?.format).toBe(format);
    },
  );
  it("keeps private evidence references and identities out of the public projection", () => {
    const projected = publicExhibit(record);
    expect(projected?.evidence).toEqual([
      { title: "Prototype delivered", links: ["https://example.org/proof"] },
    ]);
    expect(JSON.stringify(projected)).not.toContain("private-");
    expect(projected?.allowScienceFairDisplay).toBe(false);
  });
  it("does not publish drafts, withdrawn records, or unapproved snapshots", () => {
    expect(publicExhibit({ ...record, publication: "draft" })).toBeNull();
    expect(publicExhibit({ ...record, publication: "withdrawn" })).toBeNull();
    expect(publicExhibit({ ...record, approvedAt: null })).toBeNull();
  });
  it("links follow-up to the existing canonical ask, not an event-only profile", () => {
    expect(publicExhibit({ ...record, askId: "fixture-ask" })?.askUrl).toBe(
      "https://buffaloprojects.com/asks/fixture-ask",
    );
    expect(publicExhibit(record)?.url).toBe(
      "https://buffaloprojects.com/exhibits/fixture",
    );
  });
  it("requires an exact publication approval and bounded safe evidence", () => {
    expect(
      exhibitCommandSchema.safeParse({
        action: "publish",
        id: "fixture",
        expectedRevision: 1,
      }).success,
    ).toBe(false);
    expect(
      exhibitRecordSchema.safeParse({
        ...record,
        details: { ...record.details, demoUrl: "javascript:alert(1)" },
      }).success,
    ).toBe(false);
    expect(
      exhibitRecordSchema.safeParse({
        ...record,
        evidence: Array(13).fill(record.evidence[0]),
      }).success,
    ).toBe(false);
  });
});
