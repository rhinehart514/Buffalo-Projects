import type { RecordEvent, RecordSource } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import { readingsFrom } from "./readings";
import { skeletonOf, skeletonTracks } from "./skeleton";

const NOW = new Date("2026-12-15T04:30:00Z");

function source(id: string, kind: RecordSource["kind"]): RecordSource {
  return {
    id,
    projectId: "p1",
    kind,
    key: `${kind}:${id}`,
    label: id,
    url: null,
    countsPublicly: true,
    attachedBy: { kind: "person", id: "ada" },
    attachedAt: "2026-01-01T00:00:00.000Z",
  };
}

let n = 0;
function event(
  sourceId: string,
  kind: RecordEvent["kind"],
  at: string,
  data: RecordEvent["data"] = null,
  by: "source" | "person" = "source",
  title = "Something",
): RecordEvent {
  n += 1;
  return {
    id: `e${n}`,
    projectId: "p1",
    kind,
    title,
    body: null,
    at,
    recordedAt: at,
    actor:
      by === "source"
        ? { kind: "source", sourceId, adapter: "github" }
        : { kind: "person", id: "ada" },
    holderId: null,
    sourceId,
    url: null,
    data,
    contentHash: "0".repeat(64),
    supersedeKey: null,
    loopId: null,
    expiresAt: null,
    published: false,
  };
}

const slot = (
  tracks: ReturnType<typeof skeletonOf>,
  track: string,
  id: string,
) =>
  tracks.find((t) => t.track === track)?.slots.find((s) => s.id === id) ?? null;

describe("skeleton slots", () => {
  it("shows both tracks until a source says which it is", () => {
    expect(skeletonTracks([])).toEqual(["software", "made"]);
    expect(skeletonTracks([source("r", "repo")])).toEqual(["software"]);
    expect(skeletonTracks([source("s", "store")])).toEqual(["made"]);
    expect(skeletonTracks([source("r", "repo"), source("s", "store")])).toEqual(
      ["software", "made"],
    );
  });

  it("fills a slot with the earliest evidence a source wrote itself", () => {
    const repo = source("r", "repo");
    const tracks = skeletonOf(
      [repo],
      [
        event("r", "commit", "2026-12-10T12:00:00.000Z"),
        event(
          "r",
          "commit",
          "2026-06-01T12:00:00.000Z",
          null,
          "source",
          "First",
        ),
      ],
    );
    expect(slot(tracks, "software", "commits")).toEqual({
      id: "commits",
      label: "Commits read from a repo",
      filled: true,
      evidence: {
        kind: "commit",
        title: "First",
        at: "2026-06-01T12:00:00.000Z",
        sourceKind: "repo",
      },
      fills: ["repo"],
    });
  });

  it("never fills from what a person typed, even naming a source", () => {
    const repo = source("r", "repo");
    const tracks = skeletonOf(
      [repo],
      [
        event(
          "r",
          "measure",
          "2026-12-10T12:00:00.000Z",
          {
            name: "users",
            value: 40,
            unit: "",
          },
          "person",
        ),
        event("r", "release", "2026-12-10T12:00:00.000Z", null, "person"),
      ],
    );
    expect(slot(tracks, "software", "counted")?.filled).toBe(false);
    expect(slot(tracks, "software", "live")?.filled).toBe(false);
  });

  it("leaves an empty slot naming only the kinds of source that would fill it", () => {
    const tracks = skeletonOf([source("r", "repo")], []);
    const sold = slot(tracks, "software", "sold");
    expect(sold).toMatchObject({ filled: false, evidence: null });
    expect(sold?.fills).toEqual(["store", "business"]);
    expect(slot(tracks, "software", "answers")?.fills).toEqual(["site"]);
  });

  it("counts only a production deploy, a passing real check and a live sale", () => {
    const deploy = source("d", "deploy");
    const site = source("s", "site");
    const store = source("t", "store");
    const tracks = skeletonOf(
      [deploy, site, store],
      [
        event(
          "d",
          "deploy",
          "2026-12-01T00:00:00.000Z",
          null,
          "source",
          "Deployed to Preview",
        ),
        event("s", "check", "2026-12-01T00:00:00.000Z", {
          name: "Home page",
          result: "pass",
          simulated: true,
        }),
        event("t", "order", "2026-12-01T00:00:00.000Z", {
          amount: 20,
          currency: "USD",
          live: false,
        }),
      ],
    );
    expect(slot(tracks, "software", "live")?.filled).toBe(false);
    expect(slot(tracks, "software", "answers")?.filled).toBe(false);
    expect(slot(tracks, "software", "sold")?.filled).toBe(false);
    // The store wrote something, so the made-or-sold track has its store.
    expect(slot(tracks, "made", "shop")?.filled).toBe(true);
    const sold = skeletonOf(
      [store],
      [
        event("t", "order", "2026-12-02T00:00:00.000Z", {
          amount: 20,
          currency: "USD",
          live: true,
        }),
      ],
    );
    expect(slot(sold, "made", "sold")?.evidence?.sourceKind).toBe("store");
  });

  it("rides in the readings, with evidence from before the twelve weeks", () => {
    const repo = source("r", "repo");
    const old = event("r", "commit", "2026-01-05T12:00:00.000Z");
    const r = readingsFrom([repo], [], NOW, { history: [old] });
    expect(r.measures.daysWorked).toBe(0);
    expect(slot(r.skeleton, "software", "commits")?.evidence?.at).toBe(old.at);
  });
});

describe("back burner", () => {
  it("states it first, as a fact", () => {
    const repo = source("r", "repo");
    const r = readingsFrom(
      [repo],
      [event("r", "commit", "2026-12-14T17:00:00.000Z")],
      NOW,
      { status: "paused" },
    );
    expect(r.backBurner).toBe(true);
    expect(r.focus).toBe(
      "On the back burner: its sources aren’t read nightly.",
    );
    expect(readingsFrom([repo], [], NOW).backBurner).toBe(false);
  });
});
