import { PAY_UNITS, readFormattedPay } from "./listingTrust";

import { TITLE_LIMIT } from "@/lib/searchSnippet";

/**
 * "$16.00 an hour" -> "$16/hr", "$55,000–$70,000 a year" -> "$55,000–$70,000/yr".
 * Only plain posted rates shorten; pay quoted in the employer's own wording
 * stays out of the title, since a cut quote would misstate it.
 */
export function shortPay(pay: string | null): string | null {
  const parts = pay ? readFormattedPay(pay) : null;
  if (
    !parts ||
    parts.bound ||
    (parts.period !== "hour" && parts.period !== "year")
  ) {
    return null;
  }
  const amount = [parts.low, parts.high]
    .filter((text) => text !== null)
    .map((text) => `$${text.replace(/\.00$/u, "")}`)
    .join("–");
  return `${amount}${PAY_UNITS[parts.period]}`;
}

/** "Cheektowaga, NY, US" -> "Cheektowaga". */
function town(location: string): string | null {
  const first = location.split(",")[0]?.trim();
  return first ? first : null;
}

/** "Integer Holdings (Greatbatch; Clarence/Alden)" -> "Integer Holdings". */
function shortEmployer(employer: string): string | null {
  const short = employer.replace(/\s*\([^)]*\)\s*$/u, "").trim();
  return short && short !== employer ? short : null;
}

/** Cuts at the last whole word that fits, with an ellipsis. */
function cutToWord(text: string, limit: number): string {
  if (text.length <= limit) {
    return text;
  }
  // One character stays free for the ellipsis.
  const head = text.slice(0, limit - 1);
  const wordEnd = head.lastIndexOf(" ");
  let cut = wordEnd > 0 ? head.slice(0, wordEnd) : head;
  // Never leave a bracket open: "Account Manager (Base Pay +" -> "Account Manager".
  const open = cut.lastIndexOf(" (");
  if (open > 0 && cut.indexOf(")", open) === -1) {
    cut = cut.slice(0, open);
  }
  return `${cut.replace(/[\s,;:(–—&/+-]+$/u, "")}…`;
}

/** One way to tell a posting apart in its title; see postingDistinctions. */
export interface TitleDistinction {
  /** Facts set beside the role: "Per diem, Shift 9". Null when only the town differs. */
  readonly text: string | null;
  /** The town differs from same-titled postings, so it must stay in. */
  readonly town: boolean;
}

/**
 * The job page title searchers compare: the role and employer, then posted
 * pay and town when they fit, since those decide the click in a results list.
 *
 * `distinctions` say what sets a posting apart from others sharing its title
 * and employer, most complete first. They outrank pay and town, since
 * without them the titles read the same; the first that fits is used.
 *
 * Precedence when space runs out: the whole role, then a distinction, then
 * pay, then town, then the employer's full name. A long employer name loses
 * its parenthetical first, then its last words, cut at a word with an
 * ellipsis. A role too long to fit on its own is never cut.
 */
export function jobPageTitle(job: {
  readonly title: string;
  readonly employer: string;
  readonly location: string;
  readonly pay: string | null;
  readonly distinctions?: readonly TitleDistinction[];
}): string {
  const pay = shortPay(job.pay);
  const place = town(job.location);
  const employers = [job.employer, shortEmployer(job.employer)].filter(
    (value): value is string => value !== null,
  );
  const shortestEmployer = employers.at(-1)!;
  const distinctions = (job.distinctions ?? []).filter(
    (distinction) => distinction.text || (distinction.town && place),
  );
  const variants: readonly TitleDistinction[] = [
    ...distinctions,
    { text: null, town: false },
  ];
  const candidates = variants.flatMap(({ text, town: needsTown }) => {
    const role = text ? `${job.title} (${text})` : job.title;
    return [
      ...employers.flatMap((employer) => {
        const base = `${role} at ${employer}`;
        return needsTown
          ? [pay ? `${base}, ${place} · ${pay}` : null, `${base}, ${place}`]
          : [
              pay && place ? `${base}, ${place} · ${pay}` : null,
              pay ? `${base} · ${pay}` : null,
              place ? `${base}, ${place}` : null,
              base,
            ];
      }),
      // The whole role, and the employer cut after at least its first word.
      needsTown ? null : employerCut(role, shortestEmployer),
    ];
  });
  const fits = candidates.find(
    (candidate): candidate is string =>
      candidate !== null && candidate.length <= TITLE_LIMIT,
  );
  if (fits) {
    return fits;
  }
  // The role alone runs too long to fit. Cutting it would merge postings
  // that differ only at the end ("… (R5 Niagara Co) PERMANENT"), so it stays
  // whole and search results cut it for display.
  let shortest: string | undefined;
  for (const { text, town: needsTown } of distinctions) {
    const label = [needsTown ? place : null, text].filter(Boolean).join(", ");
    if (shortest === undefined || label.length < shortest.length) {
      shortest = label;
    }
  }
  return `${job.title}${shortest ? ` (${shortest})` : ""} at ${shortestEmployer}`;
}

/** "Clinical Research Coordinator at Roswell Park…", or null if the role won't fit. */
function employerCut(role: string, employer: string): string | null {
  const full = `${role} at ${employer}`;
  const cut = cutToWord(full, TITLE_LIMIT);
  const firstWord = employer.split(" ")[0]!;
  return cut !== full && cut.startsWith(`${role} at ${firstWord}`) ? cut : null;
}
