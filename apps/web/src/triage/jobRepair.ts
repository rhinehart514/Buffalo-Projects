/**
 * What to do about a source the refresh could not read in full. Triage names
 * the cause (`triage/runbook.ts`); this decides the action, and for a source
 * that moved or changed shape asks the finder where it went and puts the
 * answer through the gate. A wall (a bot check, robots.txt, a login) is never
 * probed or retried: only the employer can lift it.
 */
import { z } from "zod";

import type { TriageCase } from "./reports";
import { ruleCause, type FailureCause } from "./runbook";

import {
  boardKey,
  type GateResult,
  type SourceDefinition,
} from "@/jobs/finder/gate";
import type { Probe } from "@/jobs/finder/live";

/** The finder's contract (`finder/detect.ts`), with its deps already bound. */
export type DetectReplacement = (target: {
  name: string;
  city: string;
  businessCode: string | null;
  website?: string;
  careersUrl?: string;
}, sourceId: string) => Promise<{ status: string; candidate: SourceDefinition | null }>;

export interface RepairDeps {
  definitions: readonly SourceDefinition[];
  probe: (url: string) => Promise<Probe>;
  /** Null until the finder is there. */
  detect: DetectReplacement | null;
  gate: (definition: SourceDefinition, replaces: string) => Promise<GateResult>;
}

export type RepairAction =
  /** A replacement definition was found and gated. */
  | "proposed"
  /** A wall only the employer can lift. */
  | "needs-employer"
  /** Their side is down; nothing to change. */
  | "wait"
  /** Our reader has a bug or a limit; a developer's job. */
  | "our-reader"
  /** Held drop: the refresh's second look decides it. */
  | "second-look"
  /** The read worked; there is nothing local to publish. */
  | "nothing-open"
  /** It moved or changed and we found no replacement. */
  | "not-found";

export interface Repair {
  sourceId: string;
  organization: string;
  action: RepairAction;
  cause: FailureCause;
  /** For a person who does not code. */
  reason: string;
  proposal: { definition: SourceDefinition; verdict: GateResult } | null;
}

const OUR_CAUSES: ReadonlySet<FailureCause> = new Set([
  "pagination-mismatch",
  "host-policy",
  "missing-credentials",
  "validation",
  "rate-limited",
]);

/** A read this long without the board's own answer is not worth a probe. */
function wall(text: string, cause: FailureCause): string | null {
  if (/bot challenge/iu.test(text)) {
    return "The site answers our reader with a bot check. We do not work around it: the employer would have to allow us or send a feed.";
  }
  if (/robots\.txt on \S+ disallows/iu.test(text)) {
    return "The site's robots.txt says not to read it. The employer would have to allow us or send a feed.";
  }
  return cause === "auth-or-bot-wall"
    ? "The site requires a login or refuses automated readers. The employer would have to allow us or send a feed."
    : null;
}

/** The old source with the finder's new board: same id, so job pages keep their addresses. */
export function replacementDefinition(
  current: SourceDefinition,
  found: SourceDefinition,
): SourceDefinition {
  const aliases = current.collector?.["organizationAliases"];
  const source: SourceDefinition["source"] = {
    ...current.source,
    sourceUrl: found.source.sourceUrl,
  };
  const platform = z.string().safeParse(found.source["platform"]);
  if (platform.success) {
    source["platform"] = platform.data;
  }
  const collector: NonNullable<SourceDefinition["collector"]> = {
    ...(found.collector ?? { adapter: "" }),
  };
  if (aliases !== undefined) {
    collector["organizationAliases"] = aliases;
  }
  return { ...current, source, collector };
}

export async function repairSource(
  triage: TriageCase,
  deps: RepairDeps,
): Promise<Repair> {
  const text = triage.failureText.join(" ");
  const cause =
    ruleCause(triage.failureText, triage.failures)?.cause ?? "other";
  const repair = (
    action: RepairAction,
    reason: string,
    proposal: Repair["proposal"] = null,
  ): Repair => ({
    sourceId: triage.sourceId,
    organization: triage.organization,
    action,
    cause,
    reason,
    proposal,
  });
  if (/^suspicious drop/u.test(text)) {
    return repair(
      "second-look",
      "It suddenly lists far fewer jobs. The next refresh checks each missing posting's page and clears the hold only if they say they closed.",
    );
  }
  const blocked = wall(text, cause);
  if (blocked) {
    return repair("needs-employer", blocked);
  }
  if (/complete scan produced no publishable jobs/u.test(text)) {
    return repair(
      "nothing-open",
      "We read the whole board and nothing on it is publishable here today.",
    );
  }
  if (OUR_CAUSES.has(cause)) {
    return repair(
      "our-reader",
      `Our reader could not finish: ${text.slice(0, 200)}`,
    );
  }
  const current = deps.definitions.find(
    (entry) => entry.source.sourceId === triage.sourceId,
  );
  if (!current) {
    return repair("not-found", "This source is no longer registered.");
  }
  const seen = await deps.probe(current.source.sourceUrl);
  if (seen.kind === "no-address") {
    return repair(
      "wait",
      "The hiring system's web address does not exist right now, so no one can open it. That is an outage or a shutdown on their side. Nothing to change on ours; its jobs return when the address does.",
    );
  }
  if (seen.kind === "unreachable") {
    return repair(
      "wait",
      `The site is not answering (${seen.detail}). We try again at the next refresh.`,
    );
  }
  if (seen.kind === "wall") {
    return repair(
      "needs-employer",
      wall(seen.detail, "auth-or-bot-wall") ?? "",
    );
  }
  const where =
    seen.kind === "bad-certificate"
      ? `Their jobs page's security certificate is broken (${seen.detail}), so we will not connect to it.`
      : seen.kind === "moved"
        ? `The jobs page moved to ${seen.to}.`
        : seen.kind === "gone"
          ? `The jobs page is gone (HTTP ${seen.status}).`
          : "The page answers, but what we expect is no longer on it.";
  if (!deps.detect) {
    return repair("not-found", `${where} The finder is not available to look.`);
  }
  const url = new URL(
    seen.kind === "moved" ? seen.to : current.source.sourceUrl,
  );
  // A broken address is not where to look: start from the employer's main site.
  const broken = seen.kind === "bad-certificate";
  if (broken) {
    url.hostname = `www.${url.hostname.split(".").slice(-2).join(".")}`;
  }
  const geography = z.string().safeParse(current.source["geography"]);
  const target: Parameters<DetectReplacement>[0] = {
    name: current.source.organization,
    city: geography.success ? geography.data : "Buffalo",
    businessCode: null,
    website: url.origin,
  };
  if (seen.kind !== "gone" && !broken) {
    target.careersUrl = url.href;
  }
  const check = await deps.detect(target, current.source.sourceId);
  if (!check.candidate) {
    return repair(
      "not-found",
      `${where} The finder could not set up a replacement (${check.status}).`,
    );
  }
  const definition = replacementDefinition(current, check.candidate);
  if (boardKey(definition) === boardKey(current)) {
    return repair(
      "our-reader",
      `${where} The finder points at the same board we already read, so the reader needs a look.`,
    );
  }
  const verdict = await deps.gate(definition, current.source.sourceId);
  return verdict.outcome === "fail"
    ? repair(
        "not-found",
        `${where} The replacement did not pass: ${verdict.reasons.join(" ")}`,
      )
    : repair(
        "proposed",
        `${where} A replacement was found (${verdict.outcome}): ${verdict.reasons.join(" ")}`,
        { definition, verdict },
      );
}
