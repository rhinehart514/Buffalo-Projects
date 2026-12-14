import type { RecordEvent, RecordSource } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import { familyOfLabel, presenceOf } from "./glance";
import { readingsFrom } from "./readings";

// 11:30pm in Buffalo on Sunday, December 14, 2026.
const NOW = new Date("2026-12-15T04:30:00Z");

const repo: RecordSource = {
  id: "s1",
  projectId: "p1",
  kind: "repo",
  key: "repo:github.com/ada/koda",
  label: "ada/koda",
  url: "https://github.com/ada/koda",
  countsPublicly: true,
  attachedBy: { kind: "person", id: "ada" },
  attachedAt: "2026-09-01T00:00:00.000Z",
};

let n = 0;
function event(
  daysAgo: number,
  kind: RecordEvent["kind"] = "commit",
): RecordEvent {
  n += 1;
  const at = new Date(Date.UTC(2026, 11, 14 - daysAgo, 17)).toISOString();
  return {
    id: `e${n}`,
    projectId: "p1",
    kind,
    title: `Thing ${n}`,
    body: null,
    at,
    recordedAt: at,
    actor: { kind: "source", sourceId: "s1", adapter: "github" },
    holderId: null,
    sourceId: "s1",
    url: `https://github.com/ada/koda/commit/${n}`,
    data: null,
    contentHash: "0".repeat(64),
    supersedeKey: null,
    loopId: null,
    expiresAt: null,
    published: false,
  };
}

function focus(minutesAgo: number, label = "Claude (signed in)"): RecordEvent {
  const at = new Date(NOW.getTime() - minutesAgo * 60_000).toISOString();
  return {
    ...event(0, "focus"),
    title: "migrating sitemap",
    at,
    recordedAt: at,
    actor: { kind: "agent", keyId: "k1", holderId: "ada", label },
    sourceId: null,
    url: null,
  };
}

describe("glance", () => {
  it("says what each number is made of: counts by kind and source, newest first, linked", () => {
    const r = readingsFrom(
      [repo],
      [event(1), event(2), event(40), event(3, "deploy"), event(90)],
      NOW,
    );
    expect(r.evidence.days28.counts).toEqual([
      { kind: "commit", source: "repo", n: 2 },
      { kind: "deploy", source: "repo", n: 1 },
    ]);
    expect(r.evidence.all.counts[0]).toEqual({
      kind: "commit",
      source: "repo",
      n: 3,
    });
    expect(r.evidence.live.counts).toEqual([
      { kind: "deploy", source: "repo", n: 1 },
    ]);
    expect(r.evidence.saved.newest.map((e) => e.at)).toEqual(
      [...r.evidence.saved.newest.map((e) => e.at)].sort().reverse(),
    );
    expect(r.evidence.days28.newest[0]?.url).toMatch(/^https:\/\//u);
  });

  it("names what arrived after the last look, and nothing when no look is given", () => {
    const events = [event(0), event(1, "deploy"), event(5)];
    const since = new Date(Date.UTC(2026, 11, 12, 0)).toISOString();
    const r = readingsFrom([repo], events, NOW, { since });
    expect(r.arrived).toMatchObject({ since, progress: 2, live: 1, saved: 1 });
    expect(readingsFrom([repo], events, NOW).arrived).toBeNull();
    expect(
      readingsFrom([repo], events, NOW, { since: NOW.toISOString() }).arrived,
    ).toBeNull();
  });

  it("shows an agent on a project only while its focus is current, and only to its own people", () => {
    expect(presenceOf([focus(5)], NOW)).toMatchObject({
      agent: "Claude",
      focus: "migrating sitemap",
    });
    expect(presenceOf([focus(31)], NOW)).toBeNull();
    const r = readingsFrom([repo], [focus(5)], NOW);
    expect(r.presence).toBeNull();
    expect(
      readingsFrom([repo], [focus(5)], NOW, { privateSources: true }).presence
        ?.label,
    ).toBe("Claude (signed in)");
  });

  it("reads an agent's family from its key's own name, or none", () => {
    expect(familyOfLabel("Cursor on my laptop")).toBe("Cursor");
    expect(familyOfLabel("my script")).toBeNull();
  });
});
