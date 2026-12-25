/**
 * Shadow mode: the server refresh collects and publishes nothing, then says
 * source by source where it saw something else than the published snapshot
 * (which the Mac made). That is the evidence for moving the refresh: whether
 * a site treats a cloud address differently from a home one.
 */

export interface SourceSighting {
  id: string;
  /** "complete", "partial", "failed" for jobs; "healthy", "retained", "failed" for events. */
  status: string;
  /** Listings the source showed this run. */
  observed: number;
  reason?: string | null;
}

export interface SourceDifference {
  id: string;
  verdict: "worse" | "better";
  published: { status: string; observed: number } | null;
  server: { status: string; observed: number; reason: string | null } | null;
}

export interface SourceComparison {
  compared: number;
  same: number;
  /** Worse first: what the server could not read as well as the Mac. */
  differences: SourceDifference[];
}

/** A day of openings coming and going is not a difference. */
const COUNT_TOLERANCE = 0.2;
const COUNT_FLOOR = 2;

const unread = (status: string) => status === "failed" || status === "retained";

function verdict(
  published: SourceSighting | undefined,
  server: SourceSighting | undefined,
): SourceDifference["verdict"] | null {
  if (!server) {
    return "worse";
  }
  if (!published) {
    return unread(server.status) ? "worse" : null;
  }
  if (unread(server.status) !== unread(published.status)) {
    return unread(server.status) ? "worse" : "better";
  }
  if (unread(server.status)) {
    return null;
  }
  const gap = server.observed - published.observed;
  if (
    Math.abs(gap) <= Math.max(COUNT_FLOOR, published.observed * COUNT_TOLERANCE)
  ) {
    return null;
  }
  return gap < 0 ? "worse" : "better";
}

export function compareSources(
  published: readonly SourceSighting[],
  server: readonly SourceSighting[],
): SourceComparison {
  const before = new Map(published.map((source) => [source.id, source]));
  const after = new Map(server.map((source) => [source.id, source]));
  const ids = [...new Set([...before.keys(), ...after.keys()])].sort();
  const differences = ids.flatMap((id): SourceDifference[] => {
    const left = before.get(id);
    const right = after.get(id);
    const found = verdict(left, right);
    if (!found) {
      return [];
    }
    return [
      {
        id,
        verdict: found,
        published: left
          ? { status: left.status, observed: left.observed }
          : null,
        server: right
          ? {
              status: right.status,
              observed: right.observed,
              reason: right.reason ?? null,
            }
          : null,
      },
    ];
  });
  return {
    compared: ids.length,
    same: ids.length - differences.length,
    differences: differences.sort(
      (a, b) => Number(b.verdict === "worse") - Number(a.verdict === "worse"),
    ),
  };
}

const line = (difference: SourceDifference): string => {
  const { id, published, server } = difference;
  const was = published
    ? `${published.status} ${published.observed}`
    : "not listed";
  const now = server ? `${server.status} ${server.observed}` : "not read";
  const why = server?.reason ? ` (${server.reason.slice(0, 160)})` : "";
  return `${difference.verdict}: ${id}: published ${was}, server ${now}${why}`;
};

export function shadowReportText(input: {
  runId: string;
  publishedAt: string;
  jobs: SourceComparison;
  events: SourceComparison;
}): string {
  const section = (name: string, comparison: SourceComparison) => [
    "",
    `${name}: ${comparison.same} of ${comparison.compared} sources match.`,
    ...comparison.differences.map(line),
  ];
  return [
    `Shadow refresh ${input.runId}. Nothing was published.`,
    `Compared with the jobs snapshot published at ${input.publishedAt}.`,
    ...section("Jobs", input.jobs),
    ...section("Events", input.events),
    "Events are compared by count: the published file does not say which feeds the Mac could not read either.",
  ].join("\n");
}
