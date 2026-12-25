import { sourceKindSchema, type SourceKind } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import { closersFor } from "./doneWhen";
import { projectHealth } from "./health";
import { projectMeasures } from "./measures";
import { releaseCounts } from "./nextStage";
import { focusLine, measureReports } from "./readings";
import { skeletonTracks } from "./skeleton";
import { needsProof } from "./sourceProofStore";

const NOW = new Date("2026-12-20T12:00:00.000Z");
const MEASURES = projectMeasures([], NOW);

/** What one kind of source means, asked of every piece of code that acts on it. */
function meaningOf(kind: SourceKind): string {
  const source = {
    id: kind,
    projectId: "p",
    kind,
    key: `${kind}:x`,
    label: kind,
    url: "https://example.com",
    countsPublicly: true,
    attachedBy: { kind: "person" as const, id: "u" },
    attachedAt: NOW.toISOString(),
  };
  const health = projectHealth({
    sources: [source],
    sourced: [],
    measures: MEASURES,
    stage: "idea",
    now: NOW,
  });
  const reads = health.parts
    .filter((part) => part.score !== null)
    .map((part) => part.id);
  const shown = measureReports([kind], [], true).live;
  const always = measureReports([kind], [], false).live;
  const progress = measureReports([kind], [], false).progress;
  // The board's own line agrees with what it says it can report.
  expect(
    focusLine({
      connected: [kind],
      measures: MEASURES,
      lastEvidenceAt: null,
      sinceEvidence: null,
      failedCheck: null,
    }) !== "Nothing connected shows work on it yet.",
  ).toBe(progress);
  return [
    `${health.track}: ${reads.join(" ") || "-"}`,
    `tracks ${skeletonTracks([source]).join("+")}`,
    `release ${releaseCounts({ kind: "release" }, source)}`,
    `closes ${
      closersFor([source], [])
        .map((closer) => closer.doneWhen.kind)
        .join(" ") || "-"
    }`,
    `live ${always ? "always" : shown ? "once shown" : "never"}`,
    progress ? "progress" : "no progress",
    needsProof(kind, "https://example.com") ? "asks for proof" : "no proof",
  ].join("; ");
}

describe("what each kind of source means", () => {
  it("is the same everywhere it is asked", () => {
    expect(
      Object.fromEntries(
        sourceKindSchema.options.map((kind) => [kind, meaningOf(kind)]),
      ),
    ).toEqual({
      analytics:
        "made: usage; tracks software+made; release live; closes -; live never; no progress; no proof",
      business:
        "made: shipping revenue; tracks made; release live; closes -; live never; progress; no proof",
      campaign:
        "made: shipping; tracks software+made; release used; closes ship; live never; progress; asks for proof",
      channel:
        "made: shipping; tracks software+made; release used; closes ship; live never; progress; asks for proof",
      deploy:
        "software: shipping production; tracks software; release live; closes ship; live always; progress; no proof",
      device:
        "made: shipping; tracks made; release live; closes -; live never; progress; no proof",
      doc: "made: -; tracks software; release live; closes -; live never; progress; no proof",
      events:
        "made: shipping; tracks software+made; release used; closes ship; live never; progress; asks for proof",
      package:
        "made: shipping; tracks software+made; release live; closes ship; live always; progress; asks for proof",
      payments:
        "made: shipping usage revenue; tracks software+made; release live; closes -; live never; progress; no proof",
      repo: "software: shipping production; tracks software; release live; closes commit ship; live once shown; progress; no proof",
      site: "made: -; tracks software; release live; closes check page; live never; no progress; no proof",
      store:
        "made: shipping usage revenue; tracks made; release used; closes ship; live once shown; progress; asks for proof",
      tool: "made: usage; tracks software; release live; closes -; live never; progress; no proof",
    });
  });

  it("offers the sources that would answer a part in the order they are read", () => {
    const fills = (kinds: readonly SourceKind[]) =>
      Object.fromEntries(
        projectHealth({
          sources: kinds.map((kind) => ({
            id: kind,
            projectId: "p",
            kind,
            key: `${kind}:x`,
            label: kind,
            url: null,
            countsPublicly: true,
            attachedBy: { kind: "person" as const, id: "u" },
            attachedAt: NOW.toISOString(),
          })),
          sourced: [],
          measures: MEASURES,
          stage: "paid",
          now: NOW,
        }).parts.map((part) => [
          part.id,
          [...new Set(part.checks.flatMap((check) => check.fills))].join(" "),
        ]),
      );
    expect({ made: fills([]), software: fills(["deploy"]) }).toEqual({
      made: {
        shipping:
          "store business device payments channel package events campaign",
        usage: "analytics payments tool store",
        revenue: "payments store business",
      },
      software: {
        shipping: "repo",
        production: "repo deploy site",
        usage: "analytics payments tool store",
        revenue: "payments store business",
      },
    });
  });
});
