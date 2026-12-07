import {
  canonicalJson,
  checkDataSchema,
  EVENT_KIND_RULES,
  measureDataSchema,
  orderDataSchema,
  PROOF_HOW_TO_VERIFY,
  PROOF_VERSION,
  type CanonicalValue,
  type ProofEvidence,
  type ProofPreview,
  type ProofRecheck,
  type ProofStatement,
  type RecordEvent,
  type RecordProject,
  type RecordSource,
  recordStageSchema,
  type RecordStage,
  type SignedProof,
} from "@buffalo/schema";

import { sha256, sourceStandsBehind, WATCH_JOB } from "./core";

export { sourceStandsBehind, WATCH_JOB };

import { PUBLIC_SITE_URL } from "@/lib/publicPages";

/**
 * Proof, computed: the evidence a public Project's record holds, in a form
 * any agent can check without asking. Pure: the record's parts and the clock
 * come in, nothing is read or written here.
 */

/** Kinds that are evidence of a project moving; work items and chatter are not. */
const EVIDENCE_KINDS = new Set<RecordEvent["kind"]>([
  "commit",
  "release",
  "deploy",
  "check",
  "measure",
  "order",
  "reading",
  "note",
  "decision",
]);

const MAX_EVIDENCE = 100;

function day(at: string): string {
  return at.slice(0, 10);
}

/** Newest of each superseding key, everything else as it is, expired gone. */
function current(events: readonly RecordEvent[], now: Date) {
  const latest = new Map<string, RecordEvent>();
  const plain: RecordEvent[] = [];
  for (const event of events) {
    if (event.expiresAt && Date.parse(event.expiresAt) <= now.getTime()) {
      continue;
    }
    if (event.supersedeKey) {
      const held = latest.get(event.supersedeKey);
      if (!held || held.at < event.at) {
        latest.set(event.supersedeKey, event);
      }
    } else {
      plain.push(event);
    }
  }
  const seen = new Set<string>();
  return [...plain, ...latest.values()].filter((event) => {
    if (seen.has(event.id)) {
      return false;
    }
    seen.add(event.id);
    return true;
  });
}

function simulated(event: RecordEvent): boolean {
  return (
    event.kind === "check" &&
    checkDataSchema.safeParse(event.data).data?.simulated === true
  );
}

/** The stage one piece of evidence reaches by itself, as the record counts it. */
function reaches(
  event: RecordEvent,
  source: RecordSource | null,
): RecordStage | null {
  if (event.kind === "commit") {
    return "building";
  }
  if (
    event.kind === "deploy" ||
    event.kind === "release" ||
    event.kind === "reading"
  ) {
    return "live";
  }
  if (event.kind === "check") {
    const check = checkDataSchema.safeParse(event.data).data;
    return check?.result === "pass" &&
      !check.simulated &&
      source?.kind === "site"
      ? "live"
      : null;
  }
  if (event.kind === "measure") {
    const measure = measureDataSchema.safeParse(event.data).data;
    return measure &&
      /^(users?|customers?|installs?|units in field)$/iu.test(measure.name) &&
      measure.value > 0
      ? "used"
      : null;
  }
  if (event.kind === "order") {
    const order = orderDataSchema.safeParse(event.data).data;
    return order?.live && order.amount > 0 ? "paid" : null;
  }
  return null;
}

const STAGES = recordStageSchema.options;

function higher(a: RecordStage, b: RecordStage | null): RecordStage {
  return b !== null && STAGES.indexOf(b) > STAGES.indexOf(a) ? b : a;
}

function lower(a: RecordStage, b: RecordStage): RecordStage {
  return STAGES.indexOf(b) < STAGES.indexOf(a) ? b : a;
}

/** How a verifier looks again for itself, or why only the owner's account can show it. */
function recheckOf(
  event: RecordEvent,
  source: RecordSource | null,
): ProofRecheck {
  const on = day(event.at);
  if (!source) {
    return {
      url: event.url,
      expect: `The owners published this on ${on}. It is their own statement, not a measured fact.`,
    };
  }
  const url = event.url ?? source.url;
  if (source.kind === "repo") {
    return {
      url,
      expect:
        event.kind === "commit"
          ? `A commit dated ${on} in the public history.`
          : `What the repository shows for "${event.title.slice(0, 120)}" on ${on}.`,
    };
  }
  if (event.kind === "check") {
    const check = checkDataSchema.safeParse(event.data).data;
    return {
      url,
      expect: `It answers, and "${check?.name ?? "the check"}" read ${check?.result ?? "a result"} on ${on}. Run it again to compare.`,
    };
  }
  if (source.kind === "site" || source.kind === "deploy") {
    return {
      url,
      expect: `It answers, serving what was ${event.kind === "deploy" ? "deployed" : "recorded"} on ${on}.`,
    };
  }
  return {
    url: null,
    expect: `Only the owners' own ${source.label} account can show this. The record read it from there on ${on}.`,
  };
}

export interface ProofParts {
  readonly project: Pick<RecordProject, "id" | "name" | "line" | "updatedAt">;
  /** The stage public evidence alone supports, as foldState counts it. */
  readonly publicStage: RecordStage;
  readonly sources: readonly RecordSource[];
  readonly events: readonly RecordEvent[];
  readonly now: Date;
}

export interface BuiltProof {
  readonly proof: SignedProof;
  readonly withheld: ProofPreview["withheld"];
}

/** The proof statement, its hash, and what was left out and why. */
export function buildProof(parts: ProofParts): BuiltProof {
  const sourceById = new Map(parts.sources.map((s) => [s.id, s]));
  const evidence: ProofEvidence[] = [];
  let newest = parts.project.updatedAt;
  const withheld = { "private-source": 0, simulated: 0, unpublished: 0 };
  // What the shown sources alone support: never more than the evidence below.
  let supported: RecordStage = parts.sources.some(
    (s) => s.countsPublicly && s.kind === "repo",
  )
    ? "building"
    : "idea";
  for (const event of current(parts.events, parts.now)) {
    if (!EVIDENCE_KINDS.has(event.kind)) {
      continue;
    }
    if (simulated(event)) {
      withheld.simulated += 1;
      continue;
    }
    const source = event.sourceId
      ? (sourceById.get(event.sourceId) ?? null)
      : null;
    const standsBehind = sourceStandsBehind(event, source);
    const publishedByOwners =
      event.published && EVENT_KIND_RULES[event.kind].publishable;
    if (!standsBehind && !publishedByOwners) {
      if (source && !source.countsPublicly) {
        withheld["private-source"] += 1;
      } else {
        withheld.unpublished += 1;
      }
      continue;
    }
    const shownSource = standsBehind ? source : null;
    // Only what a source said reaches a stage; the owners' own words never do.
    const reached = shownSource ? reaches(event, shownSource) : null;
    supported = higher(supported, reached);
    if (event.recordedAt > newest) {
      newest = event.recordedAt;
    }
    evidence.push({
      id: event.id,
      kind: event.kind,
      title: event.title,
      at: event.at,
      source: shownSource
        ? {
            kind: shownSource.kind,
            label: shownSource.label,
            url: shownSource.url,
          }
        : null,
      from: standsBehind ?? "owners",
      reaches: reached,
      recheck: recheckOf(event, shownSource),
    });
  }
  evidence.sort((a, b) => b.at.localeCompare(a.at) || a.id.localeCompare(b.id));
  const statement: ProofStatement = {
    version: PROOF_VERSION,
    project: {
      id: parts.project.id,
      name: parts.project.name,
      line: parts.project.line,
    },
    stage: lower(parts.publicStage, supported),
    evidence: evidence.slice(0, MAX_EVIDENCE),
    // The newest thing it includes, not the read: the same evidence gives the
    // same hash, so a verifier knows whether anything changed since it looked.
    asOf: newest,
    url: `${PUBLIC_SITE_URL}/api/projects/${encodeURIComponent(parts.project.id)}/proof`,
  };
  return {
    proof: {
      statement,
      hash: proofHash(statement),
      howToVerify: PROOF_HOW_TO_VERIFY,
    },
    withheld: (["private-source", "simulated", "unpublished"] as const)
      .map((reason) => ({ reason, count: withheld[reason] }))
      .filter((row) => row.count > 0),
  };
}

/** sha256 over the canonical JSON of the statement: what a verifier recomputes. */
export function proofHash(statement: ProofStatement): string {
  return sha256(canonicalJson(canonicalOf(statement)));
}

/** The statement as plain JSON values, the shape canonicalJson takes. */
function canonicalOf(statement: ProofStatement): CanonicalValue {
  return {
    version: statement.version,
    project: { ...statement.project },
    stage: statement.stage,
    evidence: statement.evidence.map((item) => ({
      id: item.id,
      kind: item.kind,
      title: item.title,
      at: item.at,
      source: item.source ? { ...item.source } : null,
      from: item.from,
      reaches: item.reaches,
      recheck: { ...item.recheck },
    })),
    asOf: statement.asOf,
    url: statement.url,
  };
}
