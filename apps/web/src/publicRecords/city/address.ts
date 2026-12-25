import { listWnyMunicipalities } from "@/places/wnyMunicipalities";

/**
 * Reads an address the way people type it. The city writes "341 DELAWARE" and
 * "10 UTICA WEST": usually no street type, the direction last. A person
 * writes "341 Delaware Ave., Apt 2, Buffalo NY 14202".
 */
export type ParsedAddress =
  | { kind: "address"; number: number; street: string }
  | { kind: "no_number" }
  | { kind: "no_street" }
  | { kind: "outside_city"; place: string };

/** Every zip in the city's own records; the rest of WNY has other zips. */
const CITY_ZIPS = new Set(
  "14201 14202 14203 14204 14206 14207 14208 14209 14210 14211 14212 14213 14214 14215 14216 14218 14220 14222".split(
    " ",
  ),
);

const SUFFIXES = new Map<string, string>(
  Object.entries({
    ALLEY: "ALLEY ALY",
    AVE: "AVE AV AVENUE AVN AVEN",
    BLVD: "BLVD BOULEVARD BLV BVD",
    CIR: "CIR CIRCLE CIRC CR",
    CT: "CT COURT CRT",
    DR: "DR DRIVE DRV",
    HWY: "HWY HIGHWAY",
    LN: "LN LANE",
    PK: "PK PARK",
    PKSD: "PKSD PARKSIDE",
    PKWY: "PKWY PARKWAY PKW PKY PKWAY PARKWY",
    PL: "PL PLACE PLC",
    PLZ: "PLZ PLAZA",
    RD: "RD ROAD",
    SQ: "SQ SQUARE",
    ST: "ST STREET STR STRT SAINT",
    TERR: "TERR TERRACE TER",
    WAY: "WAY WY",
  }).flatMap(([suffix, spellings]) =>
    spellings.split(" ").map((spelling) => [spelling, suffix] as const),
  ),
);
const SUFFIX_SET = new Set(SUFFIXES.values());

const DIRECTIONS = new Map<string, string>(
  Object.entries({
    NORTH: "N NO NORTH",
    SOUTH: "S SO SOUTH",
    EAST: "E EAST",
    WEST: "W WEST",
  }).flatMap(([direction, spellings]) =>
    spellings.split(" ").map((spelling) => [spelling, direction] as const),
  ),
);

const ORDINALS =
  "FIRST SECOND THIRD FOURTH FIFTH SIXTH SEVENTH EIGHTH NINTH TENTH ELEVENTH TWELFTH THIRTEENTH FOURTEENTH FIFTEENTH SIXTEENTH SEVENTEENTH EIGHTEENTH NINETEENTH TWENTIETH".split(
    " ",
  );

const UNIT =
  /\b(?:(?:\d+(?:ST|ND|RD|TH)|FIRST|SECOND|THIRD)\s+(?:FLOOR|FLR|FL)\b|(?:APT|APARTMENT|UNIT|SUITE|STE|ROOM|RM|FLOOR|FLR|FL|BLDG)\b[\s.#]*[A-Z0-9-]*)|#\s*[A-Z0-9-]+/gu;
/** Half a house: "341 Delaware upper". */
const HALF_HOUSE =
  /(?<=\S\s)(?:UPPER|LOWER|REAR|UP|DOWN|DOWNSTAIRS|UPSTAIRS)$/u;

const PLACES = listWnyMunicipalities()
  .map(({ name }) => name.toUpperCase())
  .filter((name) => name !== "BUFFALO")
  // "East Aurora" before "Aurora".
  .sort((a, b) => b.length - a.length);

function tokens(value: string): string[] {
  return value
    .replace(/['’.]/gu, "")
    .split(/[^A-Z0-9]+/u)
    .filter(Boolean);
}

/** One street name as comparable words: "Delaware Avenue" as DELAWARE, AVE. */
export function streetWords(value: string): string[] {
  return tokens(value.toUpperCase()).map((word, index, all) => {
    const ordinal = /^(\d+)(?:ST|ND|RD|TH)$/u.exec(word)?.[1];
    if (ordinal) {
      return ORDINALS[Number(ordinal) - 1] ?? word;
    }
    const edge = index === 0 || index === all.length - 1;
    return (
      (edge && all.length > 1 ? DIRECTIONS.get(word) : undefined) ??
      SUFFIXES.get(word) ??
      word
    );
  });
}

/** Takes a trailing place name off, when what is left is still an address. */
function withoutPlace(text: string): { text: string; place: string | null } {
  let rest = text;
  const cut = (pattern: RegExp) => {
    const next = rest.replace(pattern, "").trim();
    const changed = next !== rest && next !== "";
    rest = changed ? next : rest;
    return changed;
  };
  const state = cut(/[\s,]+(?:N\.?\s?Y\.?|NEW YORK)(?:[\s,]+USA?)?$/u);
  if (cut(/[\s,]+(?:CITY OF )?BUFFALO$/u)) {
    return { text: rest, place: null };
  }
  const place = PLACES.find((name) => {
    const before = rest.endsWith(name)
      ? rest.slice(0, -name.length)
      : undefined;
    if (!before || !/[A-Z].*[\s,]$/u.test(before)) {
      return false;
    }
    // "123 Amherst" and "50 East Aurora" may be streets; after a comma, a
    // state or a street type, the name can only be the town.
    const last = streetWords(before).at(-1) ?? "";
    return (
      state ||
      /,\s*$/u.test(before) ||
      (SUFFIX_SET.has(last) && streetWords(before).length > 2)
    );
  });
  return { text: rest, place: place ?? null };
}

export function parseAddress(value: string): ParsedAddress {
  let text = value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toUpperCase()
    .replace(/\s+/gu, " ")
    .trim()
    .replace(/[\s,.]+$/u, "");
  const zip = /(?<=\S[\s,]+)(\d{5})(?:-\d{4})?$/u.exec(text);
  if (zip) {
    text = text.slice(0, zip.index).replace(/[\s,]+$/u, "");
  }
  const { text: local, place } = withoutPlace(text);
  if (place) {
    return { kind: "outside_city", place: titled(place) };
  }
  if (zip?.[1] && !CITY_ZIPS.has(zip[1])) {
    return { kind: "outside_city", place: `zip ${zip[1]}` };
  }
  const street = local
    .replace(UNIT, " ")
    .replace(/[\s,]+/gu, " ")
    .trim()
    .replace(HALF_HOUSE, "")
    .trim();
  // 341, 341A, 341-343 and 341 1/2 are all the house at 341.
  const house =
    /^(\d{1,5})(?:\s*-\s*\d{1,5}\b|-?[A-Z]\b)?(?:\s+1\/2)?(?:\s+(.*))?$/u.exec(
      street,
    );
  if (!house) {
    return { kind: "no_number" };
  }
  const rest = house[2]?.trim() ?? "";
  return /[A-Z]/u.test(rest)
    ? { kind: "address", number: Number(house[1]), street: rest }
    : { kind: "no_street" };
}

/** "UTICA WEST" as "Utica West"; the city's words, only easier to read. */
export function titled(value: string): string {
  return value
    .toLowerCase()
    .replace(
      /(^|[\s(/-])(\p{L})/gu,
      (_, before: string, letter: string) => `${before}${letter.toUpperCase()}`,
    )
    .replace(
      /\bMc(\p{L})/gu,
      (_, letter: string) => `Mc${letter.toUpperCase()}`,
    );
}

interface Street {
  /** Each way the city spells it. */
  spellings: string[];
  words: string[];
  /** Words without the street type or direction. */
  name: string;
  direction: string | null;
}

export type StreetIndex = readonly Street[];

export type StreetMatch =
  /** The street, and whether it took a reading ("Delawere" as Delaware). */
  | { kind: "match"; street: string; spellings: string[]; reread: boolean }
  | { kind: "several"; streets: string[] }
  | { kind: "none" };

const DIRECTION_SET = new Set(DIRECTIONS.values());

/** "ST" in "NORTH ST EAST"; null when the name has no street type. */
function suffixOf(words: readonly string[]): string | null {
  const bare = withoutSuffix(words);
  return bare.length === words.length
    ? null
    : (words.find((word, index) => word !== bare[index]) ?? null);
}

/** The street type off the end, never the whole name ("PARK", "TERRACE"). */
function withoutSuffix(words: readonly string[]): string[] {
  const last = words.length - 1;
  const direction = DIRECTION_SET.has(words[last] ?? "") && words.length > 2;
  const at = direction ? last - 1 : last;
  return at > 0 && SUFFIX_SET.has(words[at] ?? "")
    ? words.filter((_, index) => index !== at)
    : [...words];
}

function split(words: readonly string[]): {
  name: string;
  direction: string | null;
} {
  const bare = withoutSuffix(words);
  if (bare.length > 1) {
    const last = bare.at(-1) ?? "";
    if (DIRECTION_SET.has(last)) {
      return { name: bare.slice(0, -1).join(" "), direction: last };
    }
  }
  return { name: bare.join(" "), direction: null };
}

/** Rows in the city's parcel list that aren't streets anyone lives on. */
const NOT_A_STREET =
  /^\d|\b(?:RR|LOT LINES|OLD|NEW|CLOSED|DIVERTED)$|^LOT LINES/u;

export function streetIndex(names: readonly string[]): StreetIndex {
  const streets = new Map<string, Street>();
  for (const raw of names) {
    const spelling = raw.toUpperCase().replace(/\s+/gu, " ").trim();
    if (!spelling || NOT_A_STREET.test(spelling)) {
      continue;
    }
    const words = streetWords(spelling);
    const key = words.join(" ");
    const known = streets.get(key);
    if (known) {
      known.spellings.push(spelling);
    } else {
      streets.set(key, { spellings: [spelling], words, ...split(words) });
    }
  }
  return [...streets.values()];
}

/** The ways one typed street could be ordered: "W Utica St" is UTICA WEST. */
function readings(value: string): string[][] {
  const words = streetWords(value);
  const [first = "", ...rest] = words;
  const turned =
    DIRECTION_SET.has(first) && rest.some((word) => !SUFFIX_SET.has(word))
      ? [[...rest, first]]
      : [];
  return [words, ...turned];
}

/** Letters added, dropped, changed or swapped between two names. */
export function editDistance(a: string, b: string): number {
  let before: number[] = [];
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const same = a[i - 1] === b[j - 1];
      let best = Math.min(
        (previous[j] ?? 0) + 1,
        (row[j - 1] ?? 0) + 1,
        (previous[j - 1] ?? 0) + (same ? 0 : 1),
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, (before[j - 2] ?? 0) + 1);
      }
      row.push(best);
    }
    before = previous;
    previous = row;
  }
  return previous[b.length] ?? 0;
}

/** Other datasets write the same street with or without its type. */
const LONG_FORMS: readonly (readonly [string, string])[] = [
  ["PL", "PLACE"],
  ["PK", "PARK"],
  ["LN", "LANE"],
  ["TERR", "TERRACE"],
  ["CIR", "CIRCLE"],
  ["PKWY", "PKW"],
];

function spellingsOf(street: Street, index: StreetIndex): string[] {
  const found = new Set(street.spellings);
  const alone =
    index.filter(
      (other) =>
        other.name === street.name && other.direction === street.direction,
    ).length === 1;
  for (const spelling of street.spellings) {
    for (const [short, long] of LONG_FORMS) {
      found.add(spelling.replace(new RegExp(`\\b${short}$`, "u"), long));
      found.add(spelling.replace(new RegExp(`\\b${long}$`, "u"), short));
    }
  }
  if (alone) {
    found.add([street.name, street.direction].filter(Boolean).join(" "));
    if (withoutSuffix(street.words).length === street.words.length) {
      for (const spelling of street.spellings) {
        found.add(`${spelling} ST`).add(`${spelling} AVE`);
      }
    }
  }
  return [...found];
}

export function matchStreet(value: string, index: StreetIndex): StreetMatch {
  const typed = readings(value);
  const answer = (found: readonly Street[], reread: boolean): StreetMatch => {
    const [only] = found;
    return found.length === 1 && only
      ? {
          kind: "match",
          street: titled(only.spellings[0] ?? ""),
          spellings: spellingsOf(only, index),
          reread,
        }
      : {
          kind: "several",
          streets: found.map((street) => titled(street.spellings[0] ?? "")),
        };
  };
  const find = (test: (words: string[], street: Street) => boolean) =>
    index.filter((street) => typed.some((words) => test(words, street)));
  const same = (a: readonly string[], b: readonly string[]) =>
    a.join(" ") === b.join(" ");

  // The city's own name for it, with or without its street type.
  for (const tier of [
    find((words, street) => same(words, street.words)),
    find((words, street) => same(withoutSuffix(words), street.words)),
    find((words, street) => same(words, withoutSuffix(street.words))),
  ]) {
    if (tier.length) {
      return answer(tier, false);
    }
  }
  // Another street type, or a direction missing or added.
  for (const tier of [
    find((words, street) =>
      same(withoutSuffix(words), withoutSuffix(street.words)),
    ),
    find((words, street) => split(words).name === street.name),
  ]) {
    if (tier.length) {
      return answer(tier, true);
    }
  }
  // A misspelling: the closest names, taken only when one is clearly closest.
  const squeeze = (name: string) => name.replaceAll(" ", "");
  const scored = index
    .map((street) => ({
      street,
      distance: Math.min(
        ...typed.map((words) => {
          const { name, direction } = split(words);
          const suffix = suffixOf(street.words);
          return (
            editDistance(squeeze(name), squeeze(street.name)) +
            (direction === street.direction ? 0 : 0.5) +
            // Between "Niagara" and "Niagara Sq", the type typed decides.
            (suffix === suffixOf(words) ? 0 : suffix ? 0.2 : 0.1)
          );
        }),
      ),
      length: Math.min(
        ...typed.map((words) => squeeze(split(words).name).length),
      ),
    }))
    .filter(
      ({ distance, length }) =>
        distance < 1 || (length >= 4 && distance < (length >= 7 ? 3 : 2)),
    )
    .sort((a, b) => a.distance - b.distance);
  const best = scored[0]?.distance ?? Infinity;
  const closest = scored.filter(({ distance }) => distance === best);
  const sure =
    closest.length === 1 &&
    (best < 1.5 || (scored[1]?.distance ?? 9) > best + 1);
  return closest.length === 0
    ? { kind: "none" }
    : sure
      ? answer(
          closest.map(({ street }) => street),
          true,
        )
      : {
          kind: "several",
          streets: scored
            .slice(0, 6)
            .map(({ street }) => titled(street.spellings[0] ?? "")),
        };
}
