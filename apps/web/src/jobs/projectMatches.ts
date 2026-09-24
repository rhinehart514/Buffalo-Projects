import {
  employerName,
  formatJobValue,
  jobPath,
  publicLocationName,
} from "./publicIndex";
import type { PublishedJob } from "./publishedSnapshot";

/** Something of yours that published work can be read against. */
export interface MatchSource {
  /** `null` for the introduction itself. */
  projectId: string | null;
  title: string;
  text: readonly (string | null | undefined)[];
}

export interface JobMatch {
  projectId: string | null;
  projectTitle: string;
  jobTitle: string;
  employer: string;
  location: string;
  kind: string;
  path: string;
  /** The shared words, so the card can say why it is here. */
  because: string[];
}

// Words too common in project notes or job titles to mean a real overlap.
const STOP_WORDS = new Set(
  (
    "about after again also and any are around based been being build builds " +
    "building but can could does doing done each every for from full get " +
    "getting going good great have help helping her his how into its just " +
    "keep like looking made make makes making many more most much need " +
    "needs new next not now off one only open other our out over part " +
    "people person place project projects really remote right senior should " +
    "some someone something start still such than that the their them then " +
    "there these they thing things this those through time too two use " +
    "used using very want was way ways week weeks well were what when where " +
    "which who will with without work working would year years you your " +
    "buffalo york wny western associate assistant specialist representative " +
    "coordinator manager lead staff level entry position role job jobs hiring"
  ).split(" "),
);

// One title word plus one more shared word: a lone word is usually a coincidence.
const MIN_SCORE = 3;

/** Lowercased content words, lightly singularized, in first-seen order. */
export function contentWords(text: string): string[] {
  const words = text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length >= 3 && !/^\d+$/u.test(word))
    .map((word) =>
      word.length > 4 && word.endsWith("s") && !word.endsWith("ss")
        ? word.slice(0, -1)
        : word,
    )
    .filter((word) => !STOP_WORDS.has(word));
  return [...new Set(words)];
}

/**
 * Read your projects against the published jobs. A job qualifies only when a
 * word from its own title is in your project and at least one more word is
 * shared; sector and kind words add weight but cannot carry a match alone.
 * At most two cards per project, so one busy project does not crowd out the
 * rest.
 */
export function matchJobs(
  sources: readonly MatchSource[],
  jobs: readonly PublishedJob[],
  limit = 4,
): JobMatch[] {
  const readable = sources
    .map((source) => ({
      source,
      words: new Set(contentWords(source.text.filter(Boolean).join(" "))),
    }))
    .filter(({ words }) => words.size > 0);
  if (readable.length === 0) {
    return [];
  }

  const scored = jobs.flatMap((job) => {
    const titleWords = contentWords(job.title ?? "");
    const contextWords = contentWords(
      [job.sector, job.opportunityKind].map(formatJobValue).join(" "),
    );
    let best: { source: MatchSource; because: string[]; score: number } | null =
      null;
    for (const { source, words } of readable) {
      const fromTitle = titleWords.filter((word) => words.has(word));
      if (fromTitle.length === 0) {
        continue;
      }
      const fromContext = contextWords.filter(
        (word) => words.has(word) && !fromTitle.includes(word),
      );
      const score = fromTitle.length * 2 + fromContext.length;
      if (score < MIN_SCORE) {
        continue;
      }
      if (!best || score > best.score) {
        best = { source, because: [...fromTitle, ...fromContext], score };
      }
    }
    return best ? [{ job, ...best }] : [];
  });

  scored.sort(
    (a, b) =>
      b.score - a.score || (a.job.title ?? "").localeCompare(b.job.title ?? ""),
  );

  const perSource = new Map<string, number>();
  const matches: JobMatch[] = [];
  for (const { job, source, because } of scored) {
    const key = source.projectId ?? "";
    const count = perSource.get(key) ?? 0;
    if (count >= 2) {
      continue;
    }
    perSource.set(key, count + 1);
    matches.push({
      projectId: source.projectId,
      projectTitle: source.title,
      jobTitle: job.title ?? "Untitled opening",
      employer: employerName(job),
      location: publicLocationName(job),
      kind: formatJobValue(job.opportunityKind),
      path: jobPath(job),
      because,
    });
    if (matches.length >= limit) {
      break;
    }
  }
  return matches;
}
