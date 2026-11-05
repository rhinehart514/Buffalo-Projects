import type {
  BuffaloNowEvent,
  BuffaloNowJob,
  BuffaloNowProjection,
} from "../../queries/buffaloNow";

import {
  MAX_PROJECT_FIELD_CANDIDATES,
  type ProjectFieldCandidate,
  type ProjectFieldCapability,
  type ProjectFieldFact,
} from "./compiler";

export interface ProjectFieldCapabilityCatalogEntry {
  readonly moduleId: ProjectFieldCandidate["moduleId"];
  readonly recordTypes: readonly ProjectFieldCandidate["recordType"][];
  readonly capability: ProjectFieldCapability;
}

export type ProjectFieldCapabilityCatalog =
  readonly ProjectFieldCapabilityCatalogEntry[];

const INTENT_STOP_WORDS = new Set([
  "about",
  "and",
  "are",
  "buffalo",
  "for",
  "from",
  "happen",
  "into",
  "make",
  "that",
  "the",
  "this",
  "trying",
  "what",
  "with",
  "working",
  "you",
  "your",
]);

function lexicalStem(token: string): string {
  let stem = token;
  if (stem.length > 5 && stem.endsWith("ies")) {
    stem = `${stem.slice(0, -3)}y`;
  } else if (stem.length > 4 && stem.endsWith("s") && !stem.endsWith("ss")) {
    stem = stem.slice(0, -1);
  }
  if (stem.length > 6 && stem.endsWith("ing")) {
    stem = stem.slice(0, -3);
  }
  if (stem.length > 6 && stem.endsWith("er")) {
    stem = stem.slice(0, -2);
  }
  if (stem.length > 5 && stem.endsWith("ed")) {
    stem = stem.slice(0, -2);
  }
  return stem;
}

function lexicalTokens(value: string): readonly string[] {
  const tokens =
    value
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/gu, "")
      .toLowerCase()
      .match(/[a-z0-9]+/gu) ?? [];
  return [
    ...new Set(
      tokens
        .filter((token) => token.length >= 3 && !INTENT_STOP_WORDS.has(token))
        .map(lexicalStem),
    ),
  ];
}

function fact(
  id: string,
  label: string,
  value: string | null | undefined,
  evidenceSourceId: string,
): ProjectFieldFact | null {
  const normalized = value?.trim();
  return normalized
    ? {
        id,
        label,
        value: normalized,
        evidenceSourceIds: [evidenceSourceId],
      }
    : null;
}

function compileJobCandidate(
  job: BuffaloNowJob,
  capabilityCatalog: ProjectFieldCapabilityCatalog,
): ProjectFieldCandidate {
  const evidence = { sourceId: job.sourceId, observedAt: job.checkedAt };
  const facts = [
    fact("employer", "Employer", job.employer, evidence.sourceId),
    fact("location", "Location", job.location, evidence.sourceId),
    fact("compensation", "Compensation", job.pay, evidence.sourceId),
    fact("deadline", "Deadline", job.deadline, evidence.sourceId),
    fact("work-mode", "Work mode", job.workMode, evidence.sourceId),
    fact(
      "employment-type",
      "Employment type",
      job.employmentType,
      evidence.sourceId,
    ),
    fact("sector", "Sector", job.sector, evidence.sourceId),
  ].filter((entry): entry is ProjectFieldFact => entry !== null);
  const description = job.description?.trim();

  return {
    id: `jobs.opening:${job.id}`,
    moduleId: "jobs",
    recordId: job.id,
    recordType: "jobs.opening",
    payload: { kind: "job", record: job },
    label: job.title,
    summary: `${job.title} at ${job.employer}.${description ? ` ${description}` : ""}`,
    detailPath: job.detailPath,
    source: {
      id: job.sourceId,
      name: job.sourceName,
      url: job.sourceUrl,
      observedAt: job.checkedAt,
    },
    facts,
    evidence: [evidence],
    capabilities: capabilitiesFor(capabilityCatalog, "jobs", "jobs.opening"),
  };
}

function compileEventCandidate(
  event: BuffaloNowEvent,
  capabilityCatalog: ProjectFieldCapabilityCatalog,
): ProjectFieldCandidate {
  const evidence = {
    sourceId: event.sourceId,
    observedAt: event.checkedAt,
  };
  const facts = [
    fact("host", "Host", event.host, evidence.sourceId),
    fact("venue", "Venue", event.venue, evidence.sourceId),
    fact("audience", "Audience", event.audience, evidence.sourceId),
    fact("event-type", "Event type", event.type, evidence.sourceId),
    fact("schedule", "Schedule", event.dateOrCadence, evidence.sourceId),
    fact(
      "next-occurrence",
      "Next occurrence",
      event.upcomingDate ?? event.startDate,
      evidence.sourceId,
    ),
    fact(
      "recurrence",
      "Recurrence",
      event.isRecurring ? "Recurring series" : "Single occurrence",
      evidence.sourceId,
    ),
  ].filter((entry): entry is ProjectFieldFact => entry !== null);

  return {
    id: `events.event:${event.id}`,
    moduleId: "events",
    recordId: event.id,
    recordType: "events.event",
    payload: { kind: "event", record: event },
    label: event.name,
    summary: `${event.name}, hosted by ${event.host} at ${event.venue}.`,
    detailPath: event.detailPath,
    source: {
      id: event.sourceId,
      name: event.host,
      url: event.sourceUrl,
      observedAt: event.checkedAt,
    },
    facts,
    evidence: [evidence],
    capabilities: capabilitiesFor(capabilityCatalog, "events", "events.event"),
  };
}

function capabilitiesFor(
  catalog: ProjectFieldCapabilityCatalog,
  moduleId: ProjectFieldCandidate["moduleId"],
  recordType: ProjectFieldCandidate["recordType"],
): readonly ProjectFieldCapability[] {
  const capabilities = new Map<string, ProjectFieldCapability>();
  for (const entry of catalog) {
    if (
      entry.moduleId === moduleId &&
      entry.recordTypes.includes(recordType) &&
      entry.capability.effect === "read"
    ) {
      capabilities.set(entry.capability.id, entry.capability);
    }
  }
  return [...capabilities.values()].sort((left, right) =>
    left.id.localeCompare(right.id),
  );
}

/**
 * Adapt records already admitted by Buffalo Now into the bounded candidates a
 * Project Field model may interpret. This does not infer relevance or changes.
 */
export function compileProjectFieldCandidates(
  projection: BuffaloNowProjection,
  capabilityCatalog: ProjectFieldCapabilityCatalog,
): readonly ProjectFieldCandidate[] {
  const jobs = projection.data.jobs
    .map((job) => compileJobCandidate(job, capabilityCatalog))
    .sort((left, right) => left.id.localeCompare(right.id));
  const events = projection.data.events
    .map((event) => compileEventCandidate(event, capabilityCatalog))
    .sort((left, right) => left.id.localeCompare(right.id));
  return [...jobs, ...events];
}

/**
 * Keep the model packet bounded using transparent lexical relevance only.
 * The selector does not infer fit; the interpreter still owns that judgment.
 */
export function selectProjectFieldCandidates(
  candidates: readonly ProjectFieldCandidate[],
  intent: string,
  limit = MAX_PROJECT_FIELD_CANDIDATES,
): readonly ProjectFieldCandidate[] {
  const intentTokens = lexicalTokens(intent);
  const boundedLimit = Math.min(
    MAX_PROJECT_FIELD_CANDIDATES,
    Math.max(0, Math.floor(limit)),
  );
  if (intentTokens.length === 0 || boundedLimit === 0) {
    return [];
  }

  const unique = new Map(
    candidates.map((candidate) => [candidate.id, candidate]),
  );
  return [...unique.values()]
    .map((candidate) => {
      const candidateTokens = new Set(
        lexicalTokens(
          [
            candidate.moduleId === "jobs"
              ? "job jobs opening employment career role work"
              : "event events meetup gathering attend",
            candidate.recordType,
            candidate.label,
            candidate.summary,
            ...candidate.capabilities.flatMap((capability) => [
              capability.kind,
              capability.label,
            ]),
            ...candidate.facts.flatMap((entry) => [entry.label, entry.value]),
          ].join(" "),
        ),
      );
      const score = intentTokens.filter((token) =>
        candidateTokens.has(token),
      ).length;
      return { candidate, score };
    })
    .filter(({ score }) => score > 0)
    .sort(
      (left, right) =>
        right.score - left.score ||
        left.candidate.id.localeCompare(right.candidate.id),
    )
    .slice(0, boundedLimit)
    .map(({ candidate }) => candidate);
}
