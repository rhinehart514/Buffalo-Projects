import type { RecordEvent, RecordSource } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import { MEASURE_DAYS } from "./measures";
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
  by: "source" | "person" = "source",
  data: RecordEvent["data"] = null,
): RecordEvent {
  n += 1;
  return {
    id: `e${n}`,
    projectId: "p1",
    kind,
    title: "Something",
    body: null,
    at: new Date(Date.UTC(2026, 11, 14 - daysAgo, 17)).toISOString(),
    recordedAt: NOW.toISOString(),
    actor:
      by === "source"
        ? { kind: "source", sourceId: "s1", adapter: "github" }
        : { kind: "person", id: "ada" },
    holderId: null,
    sourceId: "s1",
    url: null,
    data,
    contentHash: "0".repeat(64),
    supersedeKey: null,
    loopId: null,
    expiresAt: null,
    published: false,
  };
}

describe("readingsFrom", () => {
  it("counts each source's evidence by day and sums the people a site reached", () => {
    const r = readingsFrom(
      [repo],
      [
        event(0),
        event(0),
        event(3),
        event(1, "measure", "source", {
          name: "people reached",
          value: 40,
          unit: "people",
        }),
      ],
      NOW,
    );
    const days = r.sourceDays["s1"] ?? [];
    expect(days).toHaveLength(MEASURE_DAYS);
    expect(days.at(-1)).toBe(2);
    expect(days.at(-4)).toBe(1);
    expect(r.reached.at(-2)).toBe(40);
    expect(r.reached.reduce((a, b) => a + b, 0)).toBe(40);
  });

  it("counts only what a connected source wrote itself, never what a person typed naming it", () => {
    const r = readingsFrom(
      [repo],
      [event(0), event(1, "measure", "person"), event(2, "deploy")],
      NOW,
    );
    expect(r.measures.daysWorked).toBe(2);
    expect(r.lanes.made.at(-1)).toBe(1);
    expect(r.lanes.live.at(-3)).toBe(1);
    expect(r.lanes.used.every((d) => d === 0)).toBe(true);
    expect(r.lanes.made).toHaveLength(MEASURE_DAYS);
    expect(r.weekEvents.at(-1)).toBe(2);
    expect(r.from).toBe("2026-09-22");
  });

  it("charts only usage measures as people using it, and never counts a snapshot as a day worked", () => {
    const r = readingsFrom(
      [repo],
      [
        event(0, "measure", "source", { name: "stars", value: 0, unit: "" }),
        event(1, "measure", "source", { name: "users", value: 12, unit: "" }),
      ],
      NOW,
    );
    expect(r.lanes.used.at(-1)).toBe(0);
    expect(r.lanes.used.at(-2)).toBe(1);
    expect(r.measures.daysWorked).toBe(0);
  });

  it("counts a preview deploy as progress, not as going live", () => {
    const preview = { ...event(0, "deploy"), title: "Deployed to Preview" };
    const r = readingsFrom([repo], [preview, event(1, "deploy")], NOW);
    expect(r.measures.daysWorked).toBe(2);
    expect(r.lanes.live.at(-1)).toBe(0);
    expect(r.lanes.made.at(-1)).toBe(1);
    expect(r.measures.happened.at(-1)?.live).toBe(1);
  });

  it("reports going live only once a source has shown it can, so a repo without deploys shows no 0", () => {
    const quietRepo = readingsFrom([repo], [event(0), event(3)], NOW);
    expect(quietRepo.reports).toEqual({
      progress: true,
      live: false,
      saved: true,
    });
    // A release from before the twelve weeks still says the repo can report it.
    const older = { ...event(0, "release"), at: "2026-06-01T17:00:00.000Z" };
    const released = readingsFrom([repo], [event(0)], NOW, {
      history: [older],
    });
    expect(released.reports.live).toBe(true);
    expect(released.measures.happened.every((w) => w.live === 0)).toBe(true);
  });

  it("reports going live from a package's versions, and counts a channel, events page, campaign or shop toward Used, never live", () => {
    const pkg: RecordSource = { ...repo, kind: "package", key: "package:x" };
    expect(readingsFrom([pkg], [], NOW).reports.live).toBe(true);
    const version = readingsFrom([pkg], [event(2, "release")], NOW);
    expect(version.measures.happened.some((w) => w.live > 0)).toBe(true);
    expect(version.lanes.live.at(-3)).toBe(1);
    for (const kind of ["channel", "events", "campaign", "store"] as const) {
      const source: RecordSource = { ...repo, kind, key: `${kind}:x` };
      expect(readingsFrom([source], [], NOW).reports).toMatchObject({
        progress: true,
        live: false,
      });
      const out = readingsFrom([source], [event(2, "release")], NOW);
      // A video, an event hosted, a listing: work done, people taking part.
      expect(out.measures.happened.every((w) => w.live === 0)).toBe(true);
      expect(out.measures.daysWorked).toBe(1);
      expect(out.lanes.used.at(-3)).toBe(1);
      expect(out.lanes.live.every((d) => d === 0)).toBe(true);
    }
  });

  it("reads nothing from a source not confirmed yet", () => {
    const waiting: RecordSource = {
      ...repo,
      kind: "channel",
      key: "channel:https://www.youtube.com/@ada",
      proof: { code: "bp-abc234", askedAt: "2026-12-01T00:00:00.000Z" },
    };
    const r = readingsFrom([waiting], [event(2, "release")], NOW, {
      privateSources: true,
    });
    expect(r.connected).toEqual([]);
    expect(r.measures.daysWorked).toBe(0);
  });

  it("reports no progress from a visitors source alone", () => {
    const stats: RecordSource = { ...repo, id: "s2", kind: "analytics" };
    const r = readingsFrom([stats], [], NOW, { privateSources: true });
    expect(r.reports).toEqual({ progress: false, live: false, saved: false });
  });

  it("says no source is connected rather than showing a zero", () => {
    const r = readingsFrom([], [], NOW);
    expect(r.connected).toEqual([]);
    expect(r.focus).toBe(
      "No source is connected, so nothing has been read yet.",
    );
    expect(r.quiet).toBe(true);
    expect(r.agentHelp.overall).toBeNull();
  });

  it("counts what a private source read itself for the project's people, never for anyone else", () => {
    const stripe: RecordSource = {
      ...repo,
      id: "s2",
      kind: "payments",
      key: "stripe:acct_1",
      label: "Stripe",
      url: null,
      countsPublicly: false,
    };
    const order = {
      ...event(0, "order"),
      actor: { kind: "source", sourceId: "s2", adapter: "stripe" },
      sourceId: "s2",
    } as RecordEvent;
    const typed = {
      ...event(1, "order", "person"),
      sourceId: "s2",
    } as RecordEvent;
    const own = readingsFrom([stripe], [order, typed], NOW, {
      privateSources: true,
    });
    expect(own.connected).toEqual(["payments"]);
    expect(own.lanes.sold.at(-1)).toBe(1);
    expect(own.lanes.sold.at(-2)).toBe(0);
    expect(own.focus).not.toMatch(/No source is connected/u);
    // A public card and a Team's table never read a private source.
    const shown = readingsFrom([stripe], [order, typed], NOW);
    expect(shown.connected).toEqual([]);
    expect(shown.lanes.sold.every((n) => n === 0)).toBe(true);
  });

  it("counts work an agent reported on a source nothing was read from, for the project's people only, and says so", () => {
    const byAgent = (daysAgo: number): RecordEvent => ({
      ...event(daysAgo),
      actor: { kind: "agent", keyId: "k1", holderId: "ada", label: "Claude" },
    });
    const told = [byAgent(0), byAgent(2), event(4, "note", "person")];
    const own = readingsFrom([repo], told, NOW, { privateSources: true });
    expect(own.measures.daysWorked).toBe(2);
    expect(own.reported).toEqual({ events: 2, sourceIds: ["s1"] });
    expect(own.focus).toBe(
      "2 of the last 28 days had progress. Some of that was reported by your agent, not read by Buffalo Projects.",
    );
    // A public card and a Team's table take nobody's word.
    const shown = readingsFrom([repo], told, NOW);
    expect(shown.measures.daysWorked).toBe(0);
    expect(shown.reported).toEqual({ events: 0, sourceIds: [] });
  });

  it("never counts a report on a source its own reader has read", () => {
    const told: RecordEvent = {
      ...event(1),
      actor: { kind: "agent", keyId: "k1", holderId: "ada", label: "Claude" },
    };
    const r = readingsFrom([repo], [event(0), told], NOW, {
      privateSources: true,
    });
    expect(r.measures.daysWorked).toBe(1);
    expect(r.reported.events).toBe(0);
    expect(r.focus).toBe("1 of the last 28 days had progress.");
  });

  it("reads agent help from the commits its repositories wrote, the same evidence as the measures", () => {
    const helped = event(0, "commit", "source", { agents: ["Claude"] });
    const typed = event(1, "commit", "person", { agents: ["Codex"] });
    const r = readingsFrom([repo], [helped, event(2), typed], NOW);
    expect(r.agentHelp.commits.at(-1)).toBe(2);
    expect(r.agentHelp.agentCommits.at(-1)).toBe(1);
    expect(r.agentHelp.overall).toBe(0.5);
    expect(r.agentHelp.agents).toEqual([{ agent: "Claude", commits: 1 }]);
  });

  it("states how long it has been quiet first", () => {
    const r = readingsFrom([repo], [event(20), event(21)], NOW);
    expect(r.sinceEvidence).toBe(20);
    expect(r.quiet).toBe(true);
    expect(r.focus).toMatch(/^Quiet for 20 days\. The last progress read was/u);
  });

  it("goes quiet when only our nightly checks came in, passing or failing", () => {
    const r = readingsFrom(
      [repo],
      [
        event(56),
        ...[0, 1, 2, 3, 4, 5, 6].map((d) =>
          event(d, "check", "source", {
            name: "Home page",
            result: d % 2 ? "pass" : "fail",
          }),
        ),
      ],
      NOW,
    );
    expect(r.sinceEvidence).toBe(56);
    expect(r.quiet).toBe(true);
    expect(r.measures.daysWorked).toBe(0);
    expect(r.focus).toMatch(/^Quiet for 56 days/u);
  });

  it("does not count a nightly snapshot count as progress", () => {
    const r = readingsFrom(
      [repo],
      [
        event(30),
        event(0, "measure", "source", {
          name: "Open issues",
          value: 1,
          unit: "",
        }),
      ],
      NOW,
    );
    expect(r.sinceEvidence).toBe(30);
    expect(r.quiet).toBe(true);
  });

  it("counts people using it as evidence", () => {
    const r = readingsFrom(
      [repo],
      [
        event(30),
        event(1, "measure", "source", {
          name: "people reached",
          value: 40,
          unit: "people",
        }),
      ],
      NOW,
    );
    expect(r.sinceEvidence).toBe(1);
  });

  it("states a failed check before pace", () => {
    const r = readingsFrom(
      [repo],
      [
        event(0),
        event(0, "check", "source", { name: "Home page", result: "fail" }),
      ],
      NOW,
    );
    expect(r.focus).toBe("Its last check failed: Home page.");
  });

  it("never counts a site check as a day worked or as progress", () => {
    const site: RecordSource = {
      ...repo,
      kind: "site",
      key: "site:koda.dev",
      label: "koda.dev",
      url: "https://koda.dev",
    };
    const checked = (daysAgo: number) =>
      event(daysAgo, "check", "source", {
        name: "Site answers",
        result: "pass",
        simulated: false,
      });
    const r = readingsFrom([site], [checked(0), checked(1), checked(6)], NOW);
    expect(r.measures.daysWorked).toBe(0);
    expect(r.measures.sessions.reduce((a, b) => a + b, 0)).toBe(0);
    expect(r.measures.busiestHour).toBeNull();
    expect(r.lastEvidenceAt).toBeNull();
    expect(r.sinceEvidence).toBeNull();
    expect(r.reports.progress).toBe(false);
    expect(r.lanes.checked.reduce((a, b) => a + b, 0)).toBe(3);
    expect(r.focus).toBe("Nothing connected shows work on it yet.");
  });

  it("counts Quiet from the last work, not a later check", () => {
    const r = readingsFrom(
      [repo],
      [
        event(6),
        event(0, "check", "source", {
          name: "Site answers",
          result: "pass",
          simulated: false,
        }),
      ],
      NOW,
    );
    expect(r.sinceEvidence).toBe(6);
    expect(r.measures.daysWorked).toBe(1);
  });

  it("otherwise states days worked as a fact", () => {
    const r = readingsFrom([repo], [event(0), event(3)], NOW);
    expect(r.quiet).toBe(false);
    expect(r.focus).toBe("2 of the last 28 days had progress.");
  });
});
