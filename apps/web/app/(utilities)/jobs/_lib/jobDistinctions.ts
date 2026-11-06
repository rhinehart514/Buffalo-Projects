import "server-only";

import { jobDescriptionText } from "@/jobs/jobDescriptionText";
import type { TitleDistinction } from "@/jobs/jobPageTitle";
import {
  distinctionPhrase,
  distinctionsByPosting,
  postingDistinctions,
  type ChosenDistinctions,
  type PostingDistinction,
} from "@/jobs/postingDistinctions";
import { employerName, publicLocationName } from "@/jobs/publicPresentation";
import {
  PUBLISHED_JOBS_SNAPSHOT,
  type PublishedJob,
} from "@/jobs/publishedSnapshot";

/**
 * Postings whose pages could share a title: same role and employer. The town
 * is left out because titles drop it when pay takes the room.
 */
function titleKey(job: PublishedJob): string {
  return [job.title ?? "", employerName(job)]
    .map((part) => part.toLowerCase())
    .join("|");
}

/** "Cheektowaga, NY, US" -> "Cheektowaga", as the title shows it. */
function townOf(job: PublishedJob): string | null {
  return publicLocationName(job).split(",")[0]?.trim() || null;
}

const NO_DISTINCTIONS: ChosenDistinctions = { facts: [], singles: [] };
let byPosting: ReadonlyMap<string, ChosenDistinctions> | null = null;

/**
 * What sets a published posting apart from others with its title, employer
 * and town, read from its own description. Built once per deploy over the
 * whole snapshot, so a page's title holds steady between requests.
 */
export function jobDistinctions(job: PublishedJob): ChosenDistinctions {
  byPosting ??= distinctionsByPosting(
    PUBLISHED_JOBS_SNAPSHOT.jobs,
    titleKey,
    jobDescriptionText,
    townOf,
  );
  return (job.id ? byPosting.get(job.id) : undefined) ?? NO_DISTINCTIONS;
}

/**
 * The title variants `jobPageTitle` tries: every chosen fact, then each fact
 * that alone sets the posting apart.
 */
export function titleDistinctions(
  chosen: ChosenDistinctions,
): TitleDistinction[] {
  const variants = [chosen.facts, ...chosen.singles.map((fact) => [fact])]
    .filter((facts) => facts.length > 0)
    .map((facts) => ({
      text: distinctionPhrase(facts) || null,
      town: facts.some((fact) => fact.kind === "town"),
    }));
  return variants.filter(
    (variant, index) =>
      variants.findIndex(
        (other) => other.text === variant.text && other.town === variant.town,
      ) === index,
  );
}

/** Unit, site, shift and the like as the posting states them, for its facts list. */
export function jobStatedDistinctions(
  job: PublishedJob,
): readonly PostingDistinction[] {
  return postingDistinctions({
    employmentType: job.employmentType,
    description: jobDescriptionText(job),
    externalId: job.externalId,
    url: job.applicationUrl ?? job.url,
  }).filter((fact) => fact.kind !== "employmentType");
}
