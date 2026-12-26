import { WNY_PLACES } from "@/places/geography";
import { LEGAL_FORMS } from "@/publicData/employerNames";
import { canonicalIdentityKey } from "@/publicData/identity";

/**
 * Filed names against websites. A filing names a legal entity; a site is
 * accepted only when its own words name that entity and put it in Western
 * New York, so a namesake elsewhere and a parked domain are refused.
 */

/** Words that do not tell one employer from another. */
const STOP_WORDS = new Set(
  `the of and inc llc corp co company corporation incorporated group services
  service holdings holding society association western new york ny wny america american usa us na
  for a at dba llp pllc pc ltd lp operating enterprises administrative
  management solutions systems associates north central`.split(/\s+/u),
);

/** Words so many employers share that a page saying them names none. */
const COMMON_WORDS = new Set(
  `commercial cleaning construction medical dental health healthcare care home
  center family community transportation insurance supply manufacturing
  industries products contracting mechanical electrical security staffing
  restaurant foods food hotel property properties auto automotive senior
  living nursing rehabilitation physicians pediatric orthopedic surgical`.split(
    /\s+/u,
  ),
);

/** A town in an address ("buffalo.com") says where a site is, not whose. */
const PLACE_WORDS = new Set([
  ...WNY_PLACES.flatMap((place) => place.toLowerCase().split(/\s+/u)),
  "city",
  "county",
]);

const LEGAL_WORDS = new RegExp(`\\b(?:${LEGAL_FORMS})\\b\\.?`, "giu");

/**
 * The names a filing carries: the sponsor's own, and any "d/b/a" or
 * "formerly known as" name written beside it.
 */
export function filedNames(filed: string): string[] {
  const names = filed
    .split(/\bD\/?B\/?A\b\/?|\bF\/?K\/?A\b\/?|\bA\/?K\/?A\b\/?|[()]/iu)
    .map((part) =>
      part
        .replace(LEGAL_WORDS, " ")
        .replace(/[,;]/gu, " ")
        .replace(/\s+/gu, " ")
        .replace(/^[\s./&-]+|[\s/&-]+$/gu, "")
        .trim(),
    )
    .filter((part) => part.length >= 3);
  // A trade name ("DBA TARA CARES") is what a website calls itself.
  return /\bD\/?B\/?A\b/iu.test(filed) ? names.reverse() : names;
}

/** The distinctive words of a name. */
export function nameTokens(name: string): string[] {
  return canonicalIdentityKey(name)
    .split(" ")
    .filter((token) => token.length >= 3 && !STOP_WORDS.has(token));
}

/** The words that tell this employer from others: no trades and no towns. */
export function tellingWords(name: string): string[] {
  return nameTokens(name).filter(
    (token) =>
      token.length >= 4 && !COMMON_WORDS.has(token) && !PLACE_WORDS.has(token),
  );
}

/** A filed name in the case people write it: "MOOG" reads "Moog". */
export function displayName(filed: string): string {
  return filed
    .toLowerCase()
    .replace(
      /(^|[\s\-/(&.])([a-z])/gu,
      (_all, gap: string, letter: string) => `${gap}${letter.toUpperCase()}`,
    )
    .replace(/(?<=\s)(Of|And|The|For|At|In)\b/gu, (word) => word.toLowerCase())
    .replace(
      /\b(Wny|Ny|Usa|Us|Llc|Pc|Pllc|Llp|Ymca|Ywca|Boces|Aaa)\b/gu,
      (word) => word.toUpperCase(),
    );
}

/**
 * Domains an employer's own site plausibly sits on, most likely first:
 * its words joined, the distinctive ones, then hyphens and initials, on
 * .com and .org (.org first for health, education and nonprofits).
 */
export function domainGuesses(
  filed: string,
  businessCode: string | null,
): string[] {
  const labels = new Set<string>();
  const add = (label: string) => {
    const clean = label.replace(/^-+|-+$/gu, "");
    if (clean.length >= 3 && clean.length <= 40) {
      labels.add(clean);
    }
  };
  for (const name of filedNames(filed).slice(0, 2)) {
    const words = canonicalIdentityKey(name)
      .split(" ")
      .filter((word) => word && word !== "the");
    const tokens = nameTokens(name);
    add(words.join(""));
    add(tokens.join(""));
    add(tokens.slice(0, 2).join(""));
    add(words.join("-"));
    // "PEOPLE INC." answers at people-inc.org.
    if (/\bINC\b/iu.test(filed) && tokens.length <= 2) {
      add(`${tokens.join("")}-inc`);
      add(`${tokens.join("")}inc`);
    }
    if (words.length >= 3) {
      add(words.map((word) => (word === "and" ? "" : word[0])).join(""));
    }
    if (tokens[0] && tokens[0].length >= 5) {
      add(tokens[0]);
    }
  }
  const tlds = /^(?:62|61|813|624)/u.test(businessCode ?? "")
    ? ["org", "com"]
    : ["com", "org"];
  return [...labels]
    .flatMap((label) => tlds.map((tld) => `${label}.${tld}`))
    .slice(0, 12);
}

const PARKED =
  /\b(?:domain (?:name )?(?:is |may be )?for sale|buy this domain|this domain (?:is|has been) (?:parked|registered)|parked free|hugedomains|sedoparking|domain parking|is available for purchase)\b/iu;

export function isParkedPage(html: string): boolean {
  return PARKED.test(html);
}

/** Hosts that describe employers without being one. */
const DIRECTORY_HOSTS =
  /(?:^|\.)(?:wikipedia\.org|linkedin\.com|facebook\.com|instagram\.com|twitter\.com|x\.com|youtube\.com|indeed\.com|glassdoor\.com|ziprecruiter\.com|simplyhired\.com|monster\.com|careerbuilder\.com|zippia\.com|salary\.com|comparably\.com|mapquest\.com|yelp\.com|yellowpages\.com|bbb\.org|chamberofcommerce\.com|bloomberg\.com|dnb\.com|zoominfo\.com|opencorporates\.com|buzzfile\.com|manta\.com|crunchbase\.com|rocketreach\.co|signalhire\.com|apollo\.io|pitchbook\.com|causeiq\.com|guidestar\.org|candid\.org|propublica\.org|charitynavigator\.org|sec\.gov|google\.com|buffalonews\.com|bizjournals\.com|wgrz\.com|wkbw\.com|wivb\.com|usnews\.com|healthgrades\.com|niche\.com|greatschools\.org|medicare\.gov|npino\.com|npidb\.org|bizapedia\.com|corporationwiki\.com|dandb\.com|owler\.com|theorg\.com|talent\.com|lensa\.com|jooble\.org|amazon\.com)$/iu;

export function isDirectoryHost(host: string): boolean {
  // A chamber of commerce names every member and is none of them.
  return DIRECTORY_HOSTS.test(host) || /chamber/iu.test(host);
}

/** The page's readable words, with its title and description. */
export function pageText(html: string): string {
  const meta = [
    ...html.matchAll(
      /<meta\b[^>]*(?:name|property)=["'](?:description|og:site_name|og:title)["'][^>]*>/giu,
    ),
  ]
    .map((tag) => /content=["']([^"']*)["']/iu.exec(tag[0])?.[1] ?? "")
    .join(" ");
  const body = html
    .replace(/<script\b[\s\S]*?<\/script>/giu, " ")
    .replace(/<style\b[\s\S]*?<\/style>/giu, " ")
    .replace(
      /<img\b[^>]*\balt=["']([^"']*)["'][^>]*>/giu,
      (_tag, alt: string) => ` ${alt} `,
    )
    .replace(/<[^>]+>/gu, " ");
  return `${meta} ${body}`
    .replace(/&nbsp;|&#160;/gu, " ")
    .replace(/&amp;|&#038;|&#38;/gu, "&")
    .replace(/&#8217;|&rsquo;|&#39;|&#039;/gu, "'")
    .replace(/\s+/gu, " ");
}

/** True when the text names the employer the filing names. */
export function namesEmployer(
  text: string,
  filed: string,
  host: string,
  /** The address was proposed for this employer, not guessed from its name. */
  proposed = false,
  /** The host that answered, when the address redirected. */
  answeredBy?: string,
): boolean {
  // "Jim's Steakout" is filed "JIMS STEAKOUT".
  const spelled = (value: string) =>
    canonicalIdentityKey(value.replace(/['’]/gu, ""))
      .replace(/\bwny\b/gu, "western new york")
      .replace(/\byoung (mens|womens) christian association\b/gu, (_, who) =>
        who === "mens" ? "ymca" : "ywca",
      );
  const flat = ` ${spelled(text)} `;
  const labelOf = (address: string) =>
    address
      .toLowerCase()
      .replace(/^www\d?\./u, "")
      .split(".")
      .slice(0, -1)
      .join("")
      .replace(/[^a-z0-9]/gu, "");
  const label = labelOf(host);
  // A redirect from "commercialcleaning.com" to a franchisor proves nothing
  // about a name made only of words every such firm uses.
  const ownLabel = labelOf(answeredBy ?? host);
  return filedNames(filed).some((name) => {
    const phrase = spelled(name);
    const words = phrase.split(" ");
    if (
      words.length >= 2 &&
      flat.includes(` ${phrase} `) &&
      (nameTokens(name).some((token) => !COMMON_WORDS.has(token)) ||
        words.some((word) => ownLabel.includes(word)))
    ) {
      return true;
    }
    const tokens = nameTokens(name);
    if (
      tokens.length === 0 ||
      !tokens.every((token) => flat.includes(` ${token} `))
    ) {
      return false;
    }
    if (tokens.every((token) => PLACE_WORDS.has(token)) && words.length < 2) {
      return false;
    }
    // "Western New York Independent Living" is not any "Independent Living".
    if (phrase.includes("western new york") && !label.includes("wny")) {
      return false;
    }
    const initials = words.map((word) => word[0]).join("");
    const inAddress =
      tokens.some(
        (token) => !PLACE_WORDS.has(token) && label.includes(token),
      ) ||
      tokens.every((token) => label.includes(token)) ||
      (initials.length >= 3 && label.startsWith(initials));
    if (
      tokens.every((token) => COMMON_WORDS.has(token)) &&
      !tokens.some((token) => ownLabel.includes(token))
    ) {
      return false;
    }
    // One ordinary word ("People", "Phoenix") is on countless pages, so the
    // address must carry it too.
    // A proposal and the page's own words are two signs; a guess has one.
    return inAddress || tokens.length >= (proposed ? 2 : 3);
  });
}

/** "Cheektowaga, NY": a WNY town the page puts in New York. */
const WNY_TOWN = new RegExp(
  `\\b(?:${WNY_PLACES.join("|")}),?\\s+(?:NY\\b|N\\.Y\\.|New York\\b)`,
  "iu",
);

const WNY_ADDRESS =
  /\b(?:NY|N\.Y\.|New York)\.?,?\s*14[0-7]\d{2}\b|\bwestern new york\b|\bWNY\b|\bBuffalo,?\s+(?:NY|N\.Y\.|New York)\b|\bNiagara Falls,?\s+(?:NY|N\.Y\.|New York)\b/iu;

/**
 * Whether a site is the employer's own and not one that mentions it: its
 * address carries the whole name, or its title, site name or copyright line
 * names the employer. A guessed address has to pass this too.
 */
export function ownsAddress(
  html: string,
  filed: string,
  host: string,
): boolean {
  const label = host.replace(/^www\d?\./u, "").replace(/[^a-z0-9]/gu, "");
  const carried = filedNames(filed).some((name) => {
    const tokens = nameTokens(name);
    const initials = canonicalIdentityKey(name)
      .split(" ")
      .map((word) => word[0])
      .join("");
    return (
      (tokens.length > 0 && tokens.every((token) => label.includes(token))) ||
      (initials.length >= 3 && label.startsWith(initials))
    );
  });
  const identity = [
    /<title[^>]*>([\s\S]*?)<\/title>/iu.exec(html)?.[1],
    /<meta\b[^>]*og:site_name[^>]*>/iu.exec(html)?.[0],
    ...[...pageText(html).matchAll(/(?:©|&copy;|copyright).{0,80}/giu)].map(
      (match) => match[0],
    ),
  ].join(" ");
  return carried || namesEmployer(identity, filed, host);
}

/** True when the text puts the employer in Western New York. */
export function namesWesternNewYork(text: string, city: string): boolean {
  if (WNY_ADDRESS.test(text) || WNY_TOWN.test(text)) {
    return true;
  }
  const town = city.replace(/[^A-Za-z\s.-]/gu, "").trim();
  return (
    town.length > 3 &&
    new RegExp(
      `\\b${town},?\\s+(?:NY\\b|N\\.Y\\.|New York\\b)|\\bin ${town}\\b`,
      "iu",
    ).test(text)
  );
}

/** ZIPs of the eight WNY counties: 140–143 and 147, and these besides. */
const WNY_ZIPS = new Set(
  `14411 14416 14422 14429 14452 14470 14476 14477 14482 14525 14530 14536
  14550 14557 14569 14571 14591 14803 14806 14813 14880 14895 14897`.split(
    /\s+/u,
  ),
);

function isWnyZip(zip: string): boolean {
  return /^14[0-37]/u.test(zip) || WNY_ZIPS.has(zip);
}

const OTHER_STATES =
  "A[KLRZ]|C[AOT]|D[CE]|FL|GA|HI|I[ADLN]|K[SY]|LA|M[ADEINOST]|N[CDEHJMV]|O[HKR]|PA|RI|S[CD]|T[NX]|UT|V[AT]|W[AIVY]";
/** "Erie, PA 16501", or "Cleveland, OH" with no ZIP. */
const ELSEWHERE = new RegExp(
  `\\b(?:${OTHER_STATES})\\.?\\s+\\d{5}\\b|(?<!\\bin )\\b[A-Z][a-z]+,\\s+(?:${OTHER_STATES})\\b(?![’'])|\\b(?:Rochester|Syracuse|Albany|New York|Brooklyn|Binghamton|Ithaca|Elmira|Utica),\\s+(?:NY\\b|N\\.Y\\.|New York\\b)`,
  "u",
);

/**
 * Whether a site shows offices only in the eight WNY counties: it places
 * itself there and prints no address anywhere else.
 */
export function onlyWnyAddresses(text: string): boolean {
  const zips = [
    ...text.matchAll(/\b(?:NY|N\.Y\.|New York)\.?,?\s+(\d{5})\b/gu),
  ].map((match) => match[1]!);
  return (
    !ELSEWHERE.test(text) &&
    zips.every(isWnyZip) &&
    (zips.length > 0 || WNY_TOWN.test(text) || WNY_ADDRESS.test(text))
  );
}

/**
 * A filed name as the public would write it: without the words that only
 * name a legal shell ("Operating", "Holdings") or a list cut short.
 */
export function publicName(filed: string): string {
  // Filings cut long names off mid-word: "…, IN", "… ORLEANS AN".
  let name = (filedNames(filed)[0] ?? filed)
    .replace(/[®™]/gu, "")
    .replace(/[,\s]+D\.?(?:\s?P\.?)?(?:\s?C\b)?[\s.]*$|,?\s+in$|\s+an$/giu, "");
  for (let previous = ""; previous !== name; ) {
    previous = name;
    name = name
      .replace(
        /\s+(?:operating|holdings?|and|&|of|architecture,? engineering,? and.*|company)$/iu,
        "",
      )
      .replace(/[\s,.&/-]+$/u, "");
  }
  return displayName(name);
}

/** A name's words as written, the small ones aside. */
export function writtenWords(name: string): string[] {
  return canonicalIdentityKey(name)
    .split(" ")
    .filter((word) => word && !/^(?:the|of|and)$/u.test(word));
}

/**
 * The name in the capitals a site's own words give it: "PCB" and "STEL" stay
 * capitals, "BUFFALO" in a heading does not beat "Buffalo" in a sentence.
 */
export function casedAs(name: string, text: string): string {
  return name.replace(/[A-Za-z][A-Za-z']*/gu, (word, at: number) => {
    // Menus shout "OF" and "Co-OP"; small words keep the case they have.
    if (/^(?:of|and|the|for|at|in)$/iu.test(word) || name[at - 1] === "-") {
      return word;
    }
    const found = new Map<string, number>();
    for (const [seen] of text.matchAll(
      new RegExp(`(?<![A-Za-z])${word}(?![A-Za-z])`, "giu"),
    )) {
      if (seen !== seen.toLowerCase()) {
        found.set(seen, (found.get(seen) ?? 0) + 1);
      }
    }
    const ranked = [...found].sort((a, b) => b[1] - a[1]).map(([seen]) => seen);
    return (
      ranked.find((seen) => seen !== seen.toUpperCase()) ?? ranked[0] ?? word
    );
  });
}
