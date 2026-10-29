import { TITLE_LIMIT } from "@/lib/searchSnippet";

/**
 * "$16.00 an hour" -> "$16/hr", "$55,000–$70,000 a year" -> "$55,000–$70,000/yr".
 * Only plain posted rates shorten; pay quoted in the employer's own wording
 * stays out of the title, since a cut quote would misstate it.
 */
export function shortPay(pay: string | null): string | null {
  const match = /^(\$[\d,.]+(?:–\$[\d,.]+)?) an? (hour|year)$/u.exec(
    pay?.trim() ?? "",
  );
  if (!match) {
    return null;
  }
  const amount = match[1]!.replace(/\.00\b/gu, "");
  return `${amount}/${match[2] === "hour" ? "hr" : "yr"}`;
}

/** "Cheektowaga, NY, US" -> "Cheektowaga". */
function town(location: string): string | null {
  const first = location.split(",")[0]?.trim();
  return first ? first : null;
}

/**
 * The job page title searchers compare: the role and employer, then posted
 * pay and town when they fit, since those decide the click in a results list.
 */
export function jobPageTitle(job: {
  readonly title: string;
  readonly employer: string;
  readonly location: string;
  readonly pay: string | null;
}): string {
  const base = `${job.title} at ${job.employer}`;
  const pay = shortPay(job.pay);
  const place = town(job.location);
  const candidates = [
    pay && place ? `${base}, ${place} · ${pay}` : null,
    pay ? `${base} · ${pay}` : null,
    place ? `${base}, ${place}` : null,
  ];
  return (
    candidates.find(
      (candidate): candidate is string =>
        candidate !== null && candidate.length <= TITLE_LIMIT,
    ) ?? base
  );
}
