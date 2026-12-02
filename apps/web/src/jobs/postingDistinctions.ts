import type { EmploymentType } from "./schema";

/**
 * Hospitals and large employers post the same title many times over, one per
 * unit, site or shift ("Registered Nurse" at Kaleida Health, Buffalo, forty
 * times). Their pages read as copies to a searcher and to Google. The facts
 * that tell them apart are already in each posting, as labelled lines like
 * "Department: …" or "Shift 2". This reads those lines and picks, among
 * postings that share a title, the ones that set each posting apart.
 * Nothing is inferred: a posting without such a line gains nothing.
 */

export type DistinctionKind =
  | "town"
  | "site"
  | "unit"
  | "employmentType"
  | "shift"
  | "hours"
  | "schedule"
  | "fte"
  | "requisition";

export interface PostingDistinction {
  readonly kind: DistinctionKind;
  /** The posting's label for the fact: "Department", "Facility". */
  readonly label: string;
  /** The posting's own words, tidied of markup. */
  readonly value: string;
  /** The value as it reads inside a title: "Shift 2", "0.6 FTE". */
  readonly short: string;
}

/** The order facts are chosen in: what a searcher compares first. */
const KIND_ORDER: readonly DistinctionKind[] = [
  "town",
  "site",
  "unit",
  "employmentType",
  "shift",
  "hours",
  "schedule",
  "fte",
  "requisition",
];

const LABELS: Record<DistinctionKind, string> = {
  town: "Town",
  site: "Site",
  unit: "Department",
  employmentType: "Employment type",
  shift: "Shift",
  hours: "Hours",
  schedule: "Schedule",
  fte: "FTE",
  requisition: "Requisition",
};

/** Posting labels read, lowercased, and the fact each one states. */
const LABEL_KINDS: ReadonlyMap<string, DistinctionKind> = new Map([
  ["location", "site"],
  ["facility", "site"],
  ["site", "site"],
  ["department", "unit"],
  ["unit", "unit"],
  ["shift", "shift"],
  ["scheduled work hours", "hours"],
  ["work hours", "hours"],
  ["hours", "hours"],
  ["schedule", "schedule"],
  ["work schedule", "schedule"],
  ["fte", "fte"],
  ["requisition id", "requisition"],
  ["requisition id#", "requisition"],
  ["requisition #", "requisition"],
  ["requisition number", "requisition"],
  ["req id", "requisition"],
]);

export const EMPLOYMENT_TYPE_WORDS: Partial<Record<EmploymentType, string>> = {
  full_time: "Full-time",
  part_time: "Part-time",
  temporary: "Temporary",
  seasonal: "Seasonal",
  contract: "Contract",
  internship: "Internship",
  fellowship: "Fellowship",
  per_diem: "Per diem",
};

// Labels some systems run into the previous value ("…AllentownLocation:").
const RUN_TOGETHER =
  /(?<=[a-z0-9.)])(?=(?:Location|Facility|FTE|Shift|Requisition ID#?|Department):)/gu;
/** "Hours:", "Requisition ID#: 10941": a line that starts with a label. */
const LABEL_LINE = /^[A-Za-z][A-Za-z #/]{0,24}:/u;
// Only the header block carries these lines; later text is prose.
const HEADER_CHARS = 2_500;
const MAX_VALUE_LENGTH = 60;

function plainLines(markdown: string): string[] {
  return markdown
    .slice(0, HEADER_CHARS)
    .replace(/\\([\\`*_{}[\]()#+\-.!|])/gu, "$1")
    .replace(/\*\*|__/gu, "")
    .replace(RUN_TOGETHER, "\n")
    .split(/\n| {3,}|\t/u)
    .map((line) =>
      line
        .replace(/^[#>*\s-]+/u, "")
        .replace(/\s+/gu, " ")
        .trim(),
    )
    .filter(Boolean);
}

function shortFor(kind: DistinctionKind, value: string): string | null {
  if (kind === "fte") {
    const amount = Number(value);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1.5) {
      return null;
    }
    return `${Math.round(amount * 100) / 100} FTE`;
  }
  if (kind === "requisition") {
    return /^[A-Za-z0-9-]{2,20}$/u.test(value) ? `Req. ${value}` : null;
  }
  if (kind === "shift") {
    // Workday adds the country: "First Shift (United States of America)".
    const shift = value.replace(/\s*\(United States of America\)$/u, "");
    return /\bshift\b/iu.test(shift) ? shift : `${shift} shift`;
  }
  if (kind === "site") {
    // "1017 Broadway - Buffalo, New York 14212" -> "1017 Broadway".
    return value.split(/ - |, /u)[0]!.trim();
  }
  return value;
}

function usable(value: string): boolean {
  return (
    value.length > 0 &&
    value.length <= MAX_VALUE_LENGTH &&
    !/https?:|www\.|@/iu.test(value) &&
    /[A-Za-z0-9]/u.test(value)
  );
}

/**
 * The hiring system's own id for the posting when its listing URL shows it:
 * Workday's "R36917", or the "42245" in Infor's "JobPosting(CHS,42245,2)".
 * Ids the collector made up never appear in the URL, so they never pass.
 */
export function listedRequisition(
  externalId: string | null | undefined,
  url: string | null | undefined,
): string | null {
  if (!externalId || !url) {
    return null;
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(url).toLowerCase();
  } catch {
    decoded = url.toLowerCase();
  }
  if (decoded.includes(externalId.toLowerCase())) {
    return externalId;
  }
  const digits = /(\d{4,})$/u.exec(externalId)?.[1];
  return digits && new RegExp(`(?<![\\d])${digits}(?![\\d])`, "u").test(decoded)
    ? digits
    : null;
}

/**
 * Every distinguishing fact a posting states, at most one of each kind: the
 * first labelled line in its header, the hiring system's employment type,
 * and its requisition id when the listing URL shows one.
 */
export function postingDistinctions(posting: {
  readonly employmentType: EmploymentType;
  readonly description: string | null;
  readonly externalId?: string | null;
  readonly url?: string | null;
  /** The town the listing names, which titles show only when there is room. */
  readonly town?: string | null;
}): PostingDistinction[] {
  const found = new Map<DistinctionKind, PostingDistinction>();
  const add = (kind: DistinctionKind, raw: string, label = LABELS[kind]) => {
    const value = raw.trim().replace(/[.;,]$/u, "");
    if (found.has(kind) || !usable(value)) {
      return;
    }
    const short = shortFor(kind, value);
    if (short) {
      found.set(kind, { kind, label, value, short });
    }
  };
  if (posting.town) {
    add("town", posting.town);
  }
  const employmentType = EMPLOYMENT_TYPE_WORDS[posting.employmentType];
  if (employmentType) {
    add("employmentType", employmentType);
  }
  const lines = plainLines(posting.description ?? "");
  lines.forEach((line, index) => {
    // A bare "Shift 2" line, as Kaleida posts it.
    if (/^shift \d{1,2}$/iu.test(line)) {
      add("shift", line);
      return;
    }
    const match = /^([A-Za-z][A-Za-z #]{0,24}?)\s*:\s*(.*)$/u.exec(line);
    const kind = match ? LABEL_KINDS.get(match[1]!.toLowerCase()) : undefined;
    if (!kind || !match) {
      return;
    }
    // "Location:" alone on its line states its value on the next one.
    const next = lines[index + 1];
    const value = match[2] || (next && !LABEL_LINE.test(next) ? next : "");
    // The posting's own label ("Facility", "Work Schedule"), except that a
    // site called "Location" would read as the job's town.
    const label = match[1]!.replace(/\s*#$/u, "").trim();
    add(
      kind,
      value,
      kind === "fte" || /^location$/iu.test(label) ? LABELS[kind] : label,
    );
  });
  // A requisition the posting text doesn't state, from the listing itself.
  const requisition = listedRequisition(posting.externalId, posting.url);
  if (requisition) {
    add("requisition", requisition);
  }
  return KIND_ORDER.flatMap((kind) => {
    const fact = found.get(kind);
    return fact ? [fact] : [];
  });
}

function sameFact(
  facts: readonly PostingDistinction[],
  kind: DistinctionKind,
  short: string,
): boolean {
  return facts.some(
    (fact) =>
      fact.kind === kind && fact.short.toLowerCase() === short.toLowerCase(),
  );
}

export interface ChosenDistinctions {
  /** Facts that together set the posting apart, in `KIND_ORDER`. */
  readonly facts: readonly PostingDistinction[];
  /**
   * Single facts that alone set it apart from every sibling, in `KIND_ORDER`
   * (a requisition id, which tells a searcher least, comes last), for a
   * title with room for only one.
   */
  readonly singles: readonly PostingDistinction[];
}

const NONE: ChosenDistinctions = { facts: [], singles: [] };

/**
 * The fewest of a posting's facts, taken in `KIND_ORDER`, that tell it apart
 * from postings sharing its title. A fact is taken only when some sibling
 * still in the running differs on it. When the facts run out before every
 * sibling is told apart, the facts found still part it from the others.
 */
export function chooseDistinctions(
  own: readonly PostingDistinction[],
  siblings: readonly (readonly PostingDistinction[])[],
): ChosenDistinctions {
  if (siblings.length === 0) {
    return NONE;
  }
  let remaining = siblings;
  const facts: PostingDistinction[] = [];
  for (const fact of own) {
    const matching = remaining.filter((sibling) =>
      sameFact(sibling, fact.kind, fact.short),
    );
    if (matching.length < remaining.length) {
      facts.push(fact);
      remaining = matching;
    }
    if (remaining.length === 0) {
      break;
    }
  }
  // Twins the facts cannot part keep one title; the rest still differ.
  const singles = own.filter((fact) =>
    siblings.every((sibling) => !sameFact(sibling, fact.kind, fact.short)),
  );
  return { facts, singles };
}

/** "Brooks Memorial Hospital, Per diem, Shift 9"; the town is shown apart. */
export function distinctionPhrase(
  facts: readonly PostingDistinction[],
): string {
  return facts
    .filter((fact) => fact.kind !== "town")
    .map((fact) => fact.short)
    .join(", ");
}

/**
 * "Department: HPTE SNF NU Allentown. Shift 2." for a description, which
 * already names the town and employment type.
 */
export function distinctionSentence(
  facts: readonly PostingDistinction[],
): string {
  return facts
    .filter((fact) => fact.kind !== "employmentType" && fact.kind !== "town")
    .map((fact) =>
      fact.kind === "shift" && /^shift\b/iu.test(fact.value)
        ? `${fact.value}.`
        : `${fact.label}: ${fact.value}.`,
    )
    .join(" ");
}

/**
 * Chooses distinctions for every posting in a corpus, grouping postings that
 * would share a page title. Keys are posting ids. The town is a candidate
 * fact because titles drop it when pay takes the room.
 */
export function distinctionsByPosting<
  T extends {
    readonly id: string | null;
    readonly employmentType: EmploymentType;
    readonly externalId?: string | null;
    readonly url?: string | null;
    readonly applicationUrl?: string | null;
  },
>(
  postings: readonly T[],
  groupKey: (posting: T) => string,
  description: (posting: T) => string | null,
  town: (posting: T) => string | null,
): ReadonlyMap<string, ChosenDistinctions> {
  const groups = new Map<string, T[]>();
  for (const posting of postings) {
    const key = groupKey(posting);
    groups.set(key, [...(groups.get(key) ?? []), posting]);
  }
  const chosen = new Map<string, ChosenDistinctions>();
  for (const group of groups.values()) {
    if (group.length < 2) {
      continue;
    }
    const facts = group.map((posting) =>
      postingDistinctions({
        employmentType: posting.employmentType,
        description: description(posting),
        externalId: posting.externalId,
        url: posting.applicationUrl ?? posting.url,
        town: town(posting),
      }),
    );
    group.forEach((posting, index) => {
      if (!posting.id) {
        return;
      }
      const result = chooseDistinctions(
        facts[index]!,
        facts.filter((_, other) => other !== index),
      );
      if (result.facts.length > 0) {
        chosen.set(posting.id, result);
      }
    });
  }
  return chosen;
}
