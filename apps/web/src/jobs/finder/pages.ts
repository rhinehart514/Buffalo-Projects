import { decodeHtmlEntities } from "@buffalo/schema";

/** Reading a fetched page: its links, its careers links and its openings. */

export interface PageLink {
  url: string;
  text: string;
}

/** Entities decoded and JSON's escaped slash ("\\/") undone. */
function decodeUrlText(value: string): string {
  return decodeHtmlEntities(value).replace(/\\\//gu, "/");
}

function webUrl(raw: string, pageUrl: string): string | null {
  const value = decodeUrlText(raw.trim());
  if (!value || /^(?:mailto|tel|javascript|data):|^#/iu.test(value)) {
    return null;
  }
  try {
    const url = new URL(value, pageUrl);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return null;
    }
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

const ATTRIBUTE_URL =
  /\b(?:href|src|action|data-src|data-url)\s*=\s*["']([^"'<>\s]+)["']/giu;
const BARE_URL = /https?:\/\/[^\s"'<>()\\]+/giu;

/** Every absolute URL a page links, embeds or names, in page order. */
export function urlsInPage(html: string, pageUrl: string): string[] {
  const found = new Set<string>();
  const add = (raw: string) => {
    const url = webUrl(raw, pageUrl);
    if (url) {
      found.add(url);
    }
  };
  for (const match of html.matchAll(ATTRIBUTE_URL)) {
    add(match[1]!);
  }
  for (const match of decodeUrlText(html).matchAll(BARE_URL)) {
    add(match[0].replace(/[.,;]+$/u, ""));
  }
  return [...found];
}

function words(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/gu, " "))
    .replace(/\s+/gu, " ")
    .trim();
}

const ANCHOR = /<a\b([^>]*)>([\s\S]*?)<\/a>/giu;
const HREF = /\bhref\s*=\s*["']([^"'<>]+)["']/iu;

export function linksInPage(html: string, pageUrl: string): PageLink[] {
  const links: PageLink[] = [];
  for (const match of html.matchAll(ANCHOR)) {
    const url = webUrl(HREF.exec(match[1]!)?.[1] ?? "", pageUrl);
    if (!url) {
      continue;
    }
    const label = /\b(?:aria-label|title)\s*=\s*["']([^"']+)["']/iu.exec(
      match[1]!,
    )?.[1];
    links.push({ url, text: words(match[2]!) || label || "" });
  }
  return links;
}

export function siteHost(url: string): string {
  return new URL(url).hostname.toLowerCase().replace(/^www\d?\./u, "");
}

export function sameSite(left: string, right: string): boolean {
  const a = siteHost(left);
  const b = siteHost(right);
  return a === b || a.endsWith(`.${b}`) || b.endsWith(`.${a}`);
}

const CAREERS_TEXT =
  /\b(?:careers?|jobs?|employment|join (?:our|the) team|join us|work (?:with|for|at) |opportunities|we(?:'|’)?re hiring|now hiring|hiring|job openings|open positions)\b/iu;
const CAREERS_PATH =
  /(?:careers?|jobs?|employment|join-?(?:our-?)?(?:team|us)|work-?(?:with|for|at)-?|opportunities|openings|hiring)/iu;
const OPENINGS_TEXT =
  /\b(?:(?:search|view|see|browse|explore) (?:all |our |current |open )?(?:jobs|openings|positions|opportunities|careers)|current (?:openings|opportunities|positions|jobs|vacancies)|job (?:openings|search|board|listings|opportunities)|open positions|available positions|apply (?:now|online|here|today)|find (?:a |your )?(?:job|career))\b/iu;
const NOT_CAREERS =
  /\b(?:job seekers?|jobs? report|press|news|blog|patients?|donate|steve jobs|job aid|log ?in|portal|volunteer|our services|services we)\b/iu;

/** Links that lead toward the employer's openings, best first. */
export function careersLinks(
  html: string,
  pageUrl: string,
  stage: "home" | "careers",
): string[] {
  const scored = new Map<string, number>();
  for (const link of linksInPage(html, pageUrl)) {
    if (
      link.url === pageUrl ||
      /\.(?:jpe?g|png|gif|zip|mp4)$/iu.test(link.url)
    ) {
      continue;
    }
    const { pathname } = new URL(link.url);
    const own = sameSite(link.url, pageUrl);
    const careersHost = /^(?:careers?|jobs)\./u.test(siteHost(link.url));
    let score = 0;
    if (stage === "home") {
      score += CAREERS_TEXT.test(link.text) ? 4 : 0;
      score += CAREERS_PATH.test(pathname) || careersHost ? 3 : 0;
    } else {
      score += OPENINGS_TEXT.test(link.text) ? 5 : 0;
      score +=
        CAREERS_PATH.test(pathname) && CAREERS_TEXT.test(link.text) ? 1 : 0;
    }
    if (
      /^(?:careers?|jobs|employment|join our team|work with us)$/iu.test(
        link.text,
      )
    ) {
      score += 2;
    }
    if (NOT_CAREERS.test(link.text)) {
      score -= 4;
    }
    if (
      /(?:services?|programs?|vocational|supported|news|blog)[-/]/iu.test(
        pathname,
      )
    ) {
      score -= 3;
    }
    if (!own && !careersHost) {
      score -= 3;
    }
    if (score > 2) {
      scored.set(link.url, Math.max(score, scored.get(link.url) ?? 0));
    }
  }
  return [...scored.entries()]
    .sort((left, right) => right[1] - left[1])
    .map(([url]) => url);
}

const ROLE_WORD =
  /\b(?:nurse|rn|lpn|cna|technician|tech|driver|manager|operator|assistant|specialist|engineer|associate|coordinator|aide|clerk|mechanic|welder|machinist|supervisor|analyst|teacher|counselor|therapist|director|representative|installer|electrician|plumber|estimator|accountant|bookkeeper|receptionist|cook|server|cashier|laborer|helper|instructor|developer|designer|planner|buyer|inspector|assembler|packer|custodian|janitor|dispatcher|foreman|superintendent|attorney|paralegal|physician|practitioner|pharmacist|hygienist|caregiver|dsp|consultant|administrator|advisor|adviser|secretary|officer|paramedic|emt|technologist|sonographer|trainer|apprentice|intern|painter|carpenter|fabricator|handler|loader|porter|bartender|chef|baker|teller|underwriter|producer|programmer|architect|drafter|scientist|chemist|social worker|case manager|direct support)\b/iu;

/** Words a sentence, a benefit or a form field has and a job title does not. */
const NOT_A_TITLE =
  /[.?!]$|\d{5}|\b(?:we|our|you|your|are|is|will|with|have|learn|read|meet|find|view|services|department|name|environment|years?|license|interested|pursue|maintain|assist|assisting|ensure|mentorship|portal|policy|statement|graduation|celebrates)\b/iu;

/** "Kenia Caraballo, Senior Recruiter" is a person, not an opening. */
function isPerson(text: string): boolean {
  const [first, ...rest] = text.split(",");
  return (
    rest.length > 0 &&
    /^\s*[A-Z][A-Za-z'-]+(?: [A-Z]\.?)? [A-Z][A-Za-z'-]+\s*$/u.test(first!) &&
    !ROLE_WORD.test(first!)
  );
}

function isJobTitle(text: string): boolean {
  return (
    text.length >= 4 &&
    text.length <= 90 &&
    // "Dave Perry Marketing Specialist ," signs a quote.
    !/,\s*$/u.test(text) &&
    text.split(" ").length <= 10 &&
    /^[A-Z0-9(]/u.test(text) &&
    ROLE_WORD.test(text) &&
    !NOT_A_TITLE.test(text) &&
    !isPerson(text)
  );
}

/** Headings, links and list items that read as job titles, menus left out. */
export function jobTitles(html: string): string[] {
  const body = html.replace(
    /<(script|style|nav|header|footer|noscript|select|form)\b[\s\S]*?<\/\1>/giu,
    " ",
  );
  const titles = new Set<string>();
  // Links are read on their own too: a table cell holding "• <a>Welder</a>"
  // would otherwise swallow the link.
  for (const match of [
    ...body.matchAll(
      /<(h[1-6]|li|strong|b|td|summary|button|p|span|div)\b[^>]*>((?:(?!<\/?(?:h[1-6]|li|td|p|div|ul|table)\b)[\s\S]){4,200}?)<\/\1>/giu,
    ),
    ...body.matchAll(/<(a)\b[^>]*>([\s\S]{4,300}?)<\/a>/giu),
  ]) {
    const text = words(match[2]!)
      .replace(/^[•·*\-–\s]+/u, "")
      .replace(/\s*[-–—|:]\s*$/u, "");
    if (isJobTitle(text)) {
      titles.add(text);
    }
  }
  return [...titles];
}

const APPLY_WORDS =
  /\b(?:apply|resume|résumé|cover letter|full[- ]time|part[- ]time|job description|applicants?|job application)\b/iu;
const OPENINGS_HEADING =
  /\b(?:current|open|available) (?:openings|positions|opportunities|jobs|vacancies)\b|\b(?:job openings|now hiring|positions available|we(?:'|’)?re hiring|we are (?:currently )?hiring|hiring for)\b/iu;
const NOTHING_OPEN =
  /\b(?:no (?:current |open |available )?(?:job )?(?:openings|positions|opportunities|vacancies)(?: (?:at this time|available|right now|currently))?|(?:are|is) not (?:currently )?(?:hiring|accepting applications)|there are (?:currently )?no)\b/iu;

export interface Openings {
  /** The job titles the page lists; empty when it lists none. */
  titles: string[];
  how: "posting-data" | "job-links" | "titles" | "learned" | null;
}

/** Posting pages linked under one prefix, such as `/careers/welder-2`. */
function jobPathLinks(html: string, pageUrl: string): PageLink[] {
  const byPrefix = new Map<string, Map<string, PageLink>>();
  for (const link of linksInPage(html, pageUrl)) {
    if (!sameSite(link.url, pageUrl)) {
      continue;
    }
    const match =
      /^(.*\/(?:careers?|jobs?|positions?|openings?|job-openings?|employment|opportunities))\/[a-z0-9][a-z0-9_-]{3,}\/?$/iu.exec(
        new URL(link.url).pathname,
      );
    if (match) {
      const found = byPrefix.get(match[1]!) ?? new Map<string, PageLink>();
      found.set(link.url, link);
      byPrefix.set(match[1]!, found);
    }
  }
  const best = [...byPrefix.values()].sort((a, b) => b.size - a.size)[0];
  return best ? [...best.values()] : [];
}

/** Pages that talk about jobs without being the list of them. */
const NOT_A_LIST =
  /\/(?:tag|category|news|blog|contact(?:-?us)?)(?:\/|$)|(?:mexico|canada|europe|india|china|germany)/iu;
const CAREERS_PAGE =
  /career|job|employ|opening|join|hiring|opportunit|work|position/iu;

/** Whether a page's address or heading says it is about working there. */
export function mayListOpenings(html: string, pageUrl: string): boolean {
  const address = new URL(pageUrl);
  const heading = words(
    `${/<title[^>]*>([\s\S]*?)<\/title>/iu.exec(html)?.[1] ?? ""} ${/<h1[^>]*>([\s\S]*?)<\/h1>/iu.exec(html)?.[1] ?? ""}`,
  );
  return (
    !NOT_A_LIST.test(address.pathname) &&
    !/^(?:blog|news)\./iu.test(address.hostname) &&
    (CAREERS_PAGE.test(address.host + address.pathname) ||
      CAREERS_PAGE.test(heading))
  );
}

/** Whether a careers page lists openings of its own. */
export function openingsOnPage(html: string, pageUrl: string): Openings {
  if (!mayListOpenings(html, pageUrl)) {
    return { titles: [], how: null };
  }
  if (/"@type"\s*:\s*"JobPosting"/u.test(html)) {
    const titles = [...html.matchAll(/"title"\s*:\s*"([^"]{3,90})"/gu)].map(
      (match) => match[1]!,
    );
    return {
      titles: titles.filter((t) => ROLE_WORD.test(t)),
      how: "posting-data",
    };
  }
  const titles = jobTitles(html);
  const links = jobPathLinks(html, pageUrl).filter((link) =>
    ROLE_WORD.test(
      `${link.text} ${new URL(link.url).pathname.replace(/[-_/]/gu, " ")}`,
    ),
  );
  if (links.length >= 2) {
    // "View Position" names nothing; the address does.
    const named = links.map((link) =>
      isJobTitle(link.text)
        ? link.text
        : new URL(link.url).pathname.split("/").filter(Boolean).at(-1)!,
    );
    return { titles: named, how: "job-links" };
  }
  const text = words(html);
  if (NOTHING_OPEN.test(text) && titles.length < 2) {
    return { titles: [], how: null };
  }
  const listed =
    (titles.length >= 2 &&
      (APPLY_WORDS.test(text) || OPENINGS_HEADING.test(text))) ||
    (titles.length === 1 &&
      OPENINGS_HEADING.test(text) &&
      APPLY_WORDS.test(text));
  return listed ? { titles, how: "titles" } : { titles: [], how: null };
}
