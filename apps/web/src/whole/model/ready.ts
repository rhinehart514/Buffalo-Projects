/** What they ask, set against what you've said. You answer a thing once and every opening that asks for it knows. Nothing here ever says somebody qualifies: it only counts your answers against their words. */
import type { Data } from "../contract";

import { book } from "./data";
import * as E from "./engine";
import type { Find, Thing } from "./engine";

import type { JobRow } from "@/intent/rows";

/** `them`: their page has these words. `read`: a model read it from the posting. `soft`: they'd like it, they don't demand it. `n`: how many years. */
export type Ask = {
  key: string;
  name: string;
  q: string;
  quote?: string;
  by: "them" | "read";
  soft?: boolean;
  n?: number;
};
export type Ans = "yes" | "no" | "short" | "";
export type Me = Record<string, string>;

export const LIC = book<[name: string, asks: string, says: RegExp]>({
  drivers_license: [
    "Driver’s license",
    "Do you have a driver’s license?",
    /driver.{0,4}s? licen/i,
  ],
  cdl: ["CDL", "Do you have a CDL?", /\bcdl\b|commercial driver/i],
  bls: ["BLS card", "Do you have a BLS card?", /\bbls\b|basic life support/i],
  cpr: ["CPR card", "Do you have a CPR card?", /\bcpr\b/i],
  cna: [
    "Nurse aide certificate",
    "Are you a CNA?",
    /\bcna\b|nurs(e|ing) (aide|assistant)/i,
  ],
  lpn: ["LPN license", "Are you an LPN?", /\blpn\b|practical nurse/i],
  rn: [
    "RN license",
    "Are you an RN?",
    /\brn\b|registered (professional )?nurse|registered professional nurse/i,
  ],
  hha: [
    "Home health aide certificate",
    "Are you a home health aide?",
    /\bhha\b|home health aide/i,
  ],
  teaching_certification: [
    "Teaching certificate",
    "Do you have a teaching certificate?",
    /teach|certif/i,
  ],
  security_guard: ["Guard license", "Do you have a guard license?", /guard/i],
  pharmacy_technician: [
    "Pharmacy tech registration",
    "Are you a pharmacy technician?",
    /pharmac/i,
  ],
  insurance_license: [
    "Insurance license",
    "Do you have an insurance license?",
    /insurance|licens/i,
  ],
  emt: ["EMT certificate", "Are you an EMT?", /\bemt\b|paramedic/i],
  social_work: [
    "Social work license",
    "Do you have a social work license?",
    /social work|lmsw|lcsw/i,
  ],
  mental_health: [
    "Counseling license",
    "Do you have a counseling license?",
    /counsel|mental health|lmhc/i,
  ],
});
const WORD = book({
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
});
const tidy = (x: string) =>
  x
    .replace(/\\([.,()*+-])/g, "$1")
    .replace(/[*#_]{1,}/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s·•+>-]+|\s+$/g, "")
    .trim();
/** The one sentence or line that says it, not the paragraph it sits in. */
export function around(quote: string, re: RegExp): string {
  const parts = quote
      .replace(/\\([.,()*+-])/g, "$1")
      .split(/\n+|\s[·•*]\s+|\s{2,}\d+\.\s+|(?<=[a-z)]{2}[.;])\s+(?=[A-Z])/)
      .map(tidy)
      .filter((x) => x.length > 3),
    hit = parts.find((x) => re.test(x)) || tidy(quote);
  if (hit.length <= 170) {
    return hit;
  }
  const at = Math.max(0, hit.search(re)),
    a = at < 60 ? 0 : hit.indexOf(" ", at - 60) + 1,
    b = hit.length - a <= 165 ? hit.length : hit.lastIndexOf(" ", a + 160);
  return (a ? "…" : "") + hit.slice(a, b) + (b < hit.length ? "…" : "");
}
const YEARS =
    /\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\b(?:\s*\(\s*\d+\s*\))?\s*\+?\s*(?:(?:-|–|to|or)\s*(?:\d{1,2}|\w+)\s*(?:\(\d+\))?\s*)?(?:full |calendar )?(?:years?|yrs?)\b/i,
  SOFT = /prefer|a plus|desir|nice to have|bonus|ideal/i;
/** Years they ask for, and whether they insist. "18 years old" is an age, not experience. */
export function yearsIn(quotes: string[]): Ask | null {
  let best: Ask | null = null;
  for (const q of quotes) {
    for (const line of q.split(/\n+/)) {
      const t = tidy(line),
        m = YEARS.exec(
          t
            .replace(
              /\b(with)?in (the )?(past|last|previous) [\w() -]{1,14}?years?/gi,
              "",
            )
            .replace(
              /\b(during|of) the (past|last) [\w() -]{1,14}?years?/gi,
              "",
            ),
        );
      if (
        !m ||
        !/experien|work|field|role|position|practice|industry|sales|service|manage/i.test(
          t,
        ) ||
        /years? (old|of age)|age of|founded|over \d+ years|for (over|more than)/i.test(
          t,
        )
      ) {
        continue;
      }
      const n = WORD.get(m[1]!.toLowerCase()) || Number(m[1]);
      if (!n || n > 15 || /\bmonths?\b/i.test(t.slice(0, t.search(YEARS)))) {
        continue;
      }
      const soft = SOFT.test(t) && !/requir|minimum|must/i.test(t);
      if (!best || (best.soft && !soft)) {
        best = {
          key: "years",
          name: n === 1 ? "A year of this work" : `${n} years of this work`,
          q: "How many years have you done this work?",
          quote: around(line, YEARS),
          by: "them",
          soft,
          n,
        };
      }
    }
  }
  return best;
}
/* what a posting names, in words a person uses */
const UP = book({
  acls: "ACLS card",
  pals: "PALS card",
  forklift: "forklifts",
  sql: "SQL",
  gmp: "GMP",
  hipaa: "HIPAA",
  "ci/cd": "CI/CD",
  hvac: "HVAC",
  sap: "SAP",
  "power bi": "Power BI",
  cnc: "CNC",
  cpa: "CPA",
  aws: "AWS",
  plc: "PLCs",
  pmp: "PMP",
  dotnet: ".NET",
  javascript: "JavaScript",
  typescript: "TypeScript",
  autocad: "AutoCAD",
  solidworks: "SolidWorks",
  "cpt coding": "CPT coding",
  "icd-10": "ICD-10",
  haccp: "HACCP",
  sqf: "SQF",
  "gd&t": "GD&T",
  gaap: "GAAP",
  sas: "SAS",
  itil: "ITIL",
  html: "HTML",
  css: "CSS",
  vpn: "VPNs",
  siem: "SIEM",
  github: "GitHub",
  gitlab: "GitLab",
  servsafe: "ServSafe",
  "first aid": "First aid card",
  servicenow: "ServiceNow",
  powershell: "PowerShell",
  powerpoint: "PowerPoint",
  "microsoft word": "Word",
  "microsoft office": "Microsoft Office",
  "sql server": "SQL Server",
  "comptia a+": "CompTIA A+",
  "comptia network+": "CompTIA Network+",
  "comptia security+": "CompTIA Security+",
  sharepoint: "SharePoint",
  cpht: "CPhT",
  "osha 10": "OSHA 10",
  scada: "SCADA",
  vmware: "VMware",
  postgresql: "PostgreSQL",
  matlab: "MATLAB",
  "tcp/ip": "TCP/IP",
  macos: "macOS",
  vba: "VBA",
  "active directory": "Active Directory",
  "windows server": "Windows Server",
});
const CARD =
    /^(acls|pals|servsafe|first aid|cpa|pmp|six sigma|comptia.*|cpht|osha 10|epa 608|ccna)$/,
  SAME = book({
    "rn license": "rn",
    "drivers license": "drivers_license",
    bls: "bls",
    cpr: "cpr",
    lpn: "lpn",
    cna: "cna",
    cdl: "cdl",
    emt: "emt",
    "security guard license": "security_guard",
  });
export const skillName = (v: string) => {
  const x = UP.get(v) || v;
  return x[0]!.toUpperCase() + x.slice(1);
};
const skill = (v: string, how: number): Ask => ({
  key: "k-" + v,
  name: skillName(v),
  q:
    v === "spanish"
      ? "Do you speak Spanish?"
      : v === "american sign language"
        ? "Do you sign?"
        : CARD.test(v)
          ? `Do you have ${/^[aeio]/i.test(skillName(v)) ? "an" : "a"} ${skillName(v)}?`
          : `Do you know ${UP.get(v) || v}?`,
  by: "them",
  soft: how < 2,
});
const say = (quotes: string[], re: RegExp) => {
  const q = quotes.find((x) => re.test(x));
  return q ? around(q, re) : undefined;
};
export function jobAsks(j: JobRow): Ask[] {
  const q = j[15] || [],
    out: Ask[] = [],
    y = yearsIn(q);
  if (y) {
    out.push(y);
  }
  for (const l of j[7] || []) {
    const L = LIC.get(l);
    if (!L || (l === "drivers_license" && j[7].includes("cdl"))) {
      continue;
    }
    const w = say(q, L[2]);
    out.push({
      key: l,
      name: L[0],
      q: L[1],
      quote: w,
      by: w ? "them" : "read",
      soft: !!w && SOFT.test(w) && !/requir|must/i.test(w),
    });
  }
  for (const [v, how] of j[18] || []) {
    if (v === "workday" || v === "networking") {
      continue;
    }
    const l = SAME.get(v),
      card = l && LIC.get(l);
    if (l && card) {
      if (how === 2 && !out.some((x) => x.key === l || x.key === "cdl")) {
        out.push({ key: l, name: card[0], q: card[1], by: "them" });
      }
    } else {
      out.push(skill(v, how));
    }
  }
  const dg =
      /bachelor|associate.{0,4}s? degree|master.{0,3}s|college degree|\bdegree\b/i,
    dw = say(q, dg);
  if (j[6] === "required" || j[6] === "preferred") {
    out.push({
      key: "degree",
      name: "A degree",
      q: "Do you have a degree?",
      quote: dw,
      by: dw ? "them" : "read",
      soft: j[6] === "preferred",
    });
  }
  const hs = say(q, /high school|\bged\b|\bhse\b/i);
  if (hs && j[6] !== "required") {
    out.push({
      key: "hs",
      name: "High school diploma or GED",
      q: "Do you have a high school diploma or GED?",
      quote: hs,
      by: "them",
      soft: SOFT.test(hs),
    });
  }
  const car = say(
    q,
    /reliable (transport|vehicle)|access to (an? |the )?(\w+ ){0,2}(auto|vehicle|car\b)|own (vehicle|car)/i,
  );
  if (car) {
    out.push({
      key: "car",
      name: "A car or a sure ride",
      q: "Do you have a car or a sure way there?",
      quote: car,
      by: "them",
    });
  }
  const test = say(q, /drug (test|screen)|background check/i);
  if (test) {
    out.push({
      key: "screen",
      name: "Drug test or background check",
      q: "Is a drug test or background check okay?",
      quote: test,
      by: "them",
    });
  }
  for (const [k, name, qq] of [
    ["night", "Nights", "Can you work nights?"],
    ["weekend", "Weekends", "Can you work weekends?"],
    ["on_call", "On call", "Can you be on call?"],
  ] as const) {
    if ((j[9] || []).includes(k)) {
      out.push({ key: "s-" + k, name, q: qq, by: "read" });
    }
  }
  return out;
}
/** The rules a business opening puts in its own words. The common ones share an answer; the rest are asked in their words. */
const RULES: [string, string, string, RegExp][] = [
  [
    "biz",
    "A registered business",
    "Is your business registered?",
    /legally formed|registered (business|to do)|\bdba\b|\bein\b|tax id|incorporated|legal entity|business entity|certificate of (doing|incorp)/i,
  ],
  ["ins", "Insurance", "Do you have insurance?", /insurance/i],
  [
    "tax",
    "Sales tax certificate",
    "Do you have a sales tax certificate?",
    /sales tax|certificate of authority|seller.{0,3}s permit/i,
  ],
  [
    "food",
    "Food license",
    "Do you have your food license?",
    /health (dept|department) permit|food (permit|licen)|20-?c|processing licen/i,
  ],
  [
    "plan",
    "A written plan",
    "Do you have a written plan?",
    /business plan|pitch deck/i,
  ],
  [
    "bank",
    "Turned down by a bank",
    "Has a bank turned you down?",
    /turned down|denied|unable to (obtain|secure|access)|conventional (financ|lend)/i,
  ],
  [
    "match",
    "Money of your own to add",
    "Can you put in some of your own money?",
    /match(ing)? (fund|require|invest)|equity (contribution|injection)|own (cash|funds)|owner.{0,3}s? equity/i,
  ],
  [
    "micro",
    "Five people or fewer",
    "Are there five of you or fewer?",
    /five or fewer|(5|five) (or less|or fewer) employees|microenterprise/i,
  ],
  [
    "ny",
    "Based in New York",
    "Are you based in New York?",
    /(located|based|headquarter|operat|principal place).{0,60}(new york|nys\b|erie|niagara|buffalo|chautauqua)|new york state (business|compan|small)/i,
  ],
];
const hash = (x: string) => {
  let h = 7;
  for (const c of x) {
    h = (h * 31 + c.charCodeAt(0)) >>> 0;
  }
  return h.toString(36);
};
const NEED = new Map(
    RULES.map(([key, name, q]): [string, { name: string; q: string }] => [
      key,
      { name, q },
    ]),
  ),
  OTHER = book({
    degree: "A degree",
    hs: "High school diploma or GED",
    car: "A sure way to get there",
    screen: "Drug test or background check",
    "s-night": "Nights",
    "s-weekend": "Weekends",
    "s-on_call": "On call",
  });
export function asks(d: Data, f: Find): Ask[] {
  const k = E.recOf(f);
  if (k === "job") {
    return jobAsks(d.jobs[f.dot!.i]!);
  }
  if (k !== "program" && k !== "place") {
    return [];
  }
  const out: Ask[] = [],
    seen = new Set<string>(),
    put = (a: Ask) => {
      if (!seen.has(a.key)) {
        seen.add(a.key);
        out.push(a);
      }
    };
  for (const x of f.facts || []) {
    if (
      !x.quote ||
      !/who|apply|eligib|need|require|must|ask|bring|rule/i.test(x.label)
    ) {
      continue;
    }
    const rules = RULES.filter((z) => z[3].test(x.quote!)),
      w = tidy(x.quote).replace(/^["“]|["”]$/g, "");
    if (
      w.length < 12 ||
      (!rules.length &&
        (k === "place" ||
          !/who/i.test(x.label) ||
          !/\b(must|less|fewer|more than|at least|businesses?|founders?|compan|owners?|residents?|employees?|people|individuals?|organizations?)\b/i.test(
            w,
          )))
    ) {
      continue;
    }
    for (const [key, name, q] of rules) {
      put({ key, name, q, quote: w, by: "them" });
    }
    if (!rules.length) {
      put({
        key: "q" + hash(w),
        name: w,
        q: "Is this you?",
        quote: w,
        by: "them",
      });
    }
  }
  for (const n of f.needs) {
    const need = NEED.get(n);
    if (need) {
      put({ key: n, ...need, by: "read" });
    }
  }
  return out;
}

/* ---------- your side ---------- */
/** Years belong to one kind of work. A license belongs to you. */
export const slot = (t: Thing, key: string) =>
  key === "years" && t.off
    ? `=${t.id}:${t.off}/years`
    : key === "years" || key[0] === "q"
      ? `=${t.id}:${key}`
      : "=" + key;
export function answer(me: Me, t: Thing, a: Ask): Ans {
  const v = me[slot(t, a.key)];
  if (a.key === "years") {
    if (v === undefined || v === "") {
      return "";
    }
    return Number(v) >= (a.n || 1) ? "yes" : "short";
  }
  if (
    t.have.includes(a.key) ||
    (a.key === "drivers_license" &&
      (t.have.includes("cdl") || me["=cdl"] === "yes")) ||
    (a.key === "hs" && me["=degree"] === "yes")
  ) {
    return "yes";
  }
  if (
    !v &&
    a.key.startsWith("k-") &&
    Number(me[slot(t, "years")]) >= 1 &&
    t.said.toLowerCase().includes(a.key.slice(2).replace(/(ing|er|s)$/, ""))
  ) {
    return "yes";
  }
  /* a year of welding is knowing welding */ return v === "yes" || v === "no"
    ? v
    : "";
}
export type Stand = {
  asks: { a: Ask; is: Ans }[];
  yes: number;
  open: number;
  no: number;
  hard: number;
};
export function stand(d: Data, f: Find, t: Thing, me: Me): Stand {
  const l = asks(d, f).map((a) => ({ a, is: answer(me, t, a) })),
    h = l.filter((x) => !x.a.soft);
  return {
    asks: l,
    yes: h.filter((x) => x.is === "yes").length,
    open: h.filter((x) => !x.is).length,
    no: h.filter((x) => x.is === "no" || x.is === "short").length,
    hard: h.length,
  };
}
export type Group = "all" | "ask" | "short" | "silent";
export const groupOf = (s: Stand): Group =>
  !s.hard ? "silent" : s.no ? "short" : s.open ? "ask" : "all";
/** Everything a set of openings asks for, most asked first, with your answer beside it. */
export type Tally = {
  a: Ask;
  n: number;
  is: Ans;
  /** openings this answer alone would finish */ ends: number;
  from: Find[];
  spread?: number[];
};
export function tally(d: Data, fs: Find[], t: Thing, me: Me): Tally[] {
  const m = new Map<string, Tally>();
  for (const f of fs) {
    const s = stand(d, f, t, me),
      open = s.asks.filter((x) => !x.a.soft && !x.is);
    for (const { a, is } of s.asks) {
      if (a.soft) {
        continue;
      }
      let r = m.get(a.key);
      if (!r) {
        m.set(a.key, (r = { a, n: 0, is, ends: 0, from: [] }));
      }
      r.n++;
      r.from.push(f);
      if (a.key === "years") {
        (r.spread ||= []).push(a.n || 1);
      }
      if (!is && open.length === 1 && !s.no) {
        r.ends++;
      }
    }
  }
  for (const r of m.values()) {
    if (r.a.key === "years") {
      const v = me[slot(t, "years")];
      r.a = { ...r.a, name: "Years of this work" };
      r.is = v ? "yes" : "";
      r.spread!.sort((a, b) => a - b);
    }
  }
  return [...m.values()].sort((a, b) => b.n - a.n || b.ends - a.ends);
}
/** The one question that settles the most. */
export const question = (l: Tally[]): Tally | undefined =>
  l
    .filter((x) => !x.is)
    .sort((a, b) => b.ends * 2 + b.n - (a.ends * 2 + a.n))[0];

/* ---------- the application, from your answers and nothing else ---------- */
export const proofKey = (t: Thing, key: string) => "+" + slot(t, key);
/** One run of words. `key` ties it to the thing they asked for, so the two can light up together. */
export type Bit = { text: string; key?: string };
const list = (x: string[]) =>
    x.length < 2 ? x.join("") : `${x.slice(0, -1).join(", ")} and ${x.at(-1)}`,
  low = (x: string) =>
    /^[A-Z][a-z]+( [a-z]+)*$/.test(x) &&
    x !== "Spanish" &&
    x !== "Excel" &&
    x !== "Word"
      ? x[0]!.toLowerCase() + x.slice(1)
      : x,
  stop = (x: string) => x.trim().replace(/[.\s]+$/, "") + ".";
export function draft(
  d: Data,
  f: Find,
  t: Thing,
  me: Me,
): { bits: Bit[]; left: Ask[]; out: Ask[] } {
  const j = E.recOf(f) === "job" ? d.jobs[f.dot!.i]! : null,
    st = stand(d, f, t, me),
    yes = st.asks.filter((x) => x.is === "yes").map((x) => x.a),
    bits: Bit[] = [
      {
        text: `Hello,\n\nI’m applying for ${f.title}${j?.[2] ? ` in ${j[2]}` : ""}.\n\n`,
      },
    ];
  const y = yes.find((a) => a.key === "years"),
    n = Number(me[slot(t, "years")] || 0),
    pf = (k: string) => me[proofKey(t, k)]?.trim() || "";
  if (y || n) {
    bits.push({
      key: "years",
      text: `I’ve done this work for ${n === 1 ? "a year" : `${n} years`}${pf("years") ? `, ${stop(pf("years"))}` : "."} `,
    });
  }
  const cards = yes.filter(
      (a) =>
        a.key !== "years" &&
        !a.key.startsWith("s-") &&
        !a.key.startsWith("k-") &&
        !["screen", "car", "hs"].includes(a.key),
    ),
    known = yes.filter((a) => a.key.startsWith("k-")),
    told = known.filter((a) => pf(a.key)),
    plain = known.filter((a) => !pf(a.key));
  if (cards.length) {
    bits.push({
      key: cards[0]!.key,
      text: `I have ${list(cards.map((a) => (a.key === "degree" ? "a degree" : `${/^[AEIO]|^(LPN|RN|HHA|EMT)/.test(a.name) ? "an" : "a"} ${low(a.name)}`)))}. `,
    });
  }
  for (const a of cards) {
    if (pf(a.key)) {
      bits.push({ key: a.key, text: stop(pf(a.key)) + " " });
    }
  }
  if (plain.length) {
    bits.push({
      key: plain[0]!.key,
      text: `I know ${list(plain.map((a) => low(a.name)))}. `,
    });
  }
  for (const a of told) {
    bits.push({ key: a.key, text: `On ${low(a.name)}: ${stop(pf(a.key))} ` });
  }
  const sh = yes.filter((a) => a.key.startsWith("s-"));
  if (sh.length) {
    bits.push({
      key: sh[0]!.key,
      text: `I can ${list(sh.map((a) => (a.key === "s-on_call" ? "be on call" : `work ${a.name.toLowerCase()}`)))}. `,
    });
  }
  if (yes.some((a) => a.key === "car")) {
    bits.push({ key: "car", text: "I have a sure way to get there. " });
  }
  bits.push({
    text: `\n\nWhen could we talk?\n\n${me["your name"] || "[your name]"}\n${me["your phone or email"] || "[your phone or email]"}`,
  });
  return {
    bits,
    left: st.asks.filter((x) => !x.is && !x.a.soft).map((x) => x.a),
    out: st.asks
      .filter((x) => x.is === "no" || x.is === "short")
      .map((x) => x.a),
  };
}
/** Everything you've answered, once each, in words. */
export function known(
  me: Me,
  t: Thing,
): { key: string; name: string; v: string; line: string }[] {
  const out: { key: string; name: string; v: string; line: string }[] = [];
  for (const [k, v] of Object.entries(me)) {
    if (!v || k[0] !== "=") {
      continue;
    }
    const own = k.startsWith(`=${t.id}:`),
      key = own ? k.slice(t.id.length + 2) : k.slice(1);
    if (!own && k.includes(":")) {
      continue;
    }
    if (key[0] === "q" || key.endsWith("/years")) {
      continue;
    }
    const name =
      key === "years"
        ? `${v} ${v === "1" ? "year" : "years"} of this work`
        : key.startsWith("k-")
          ? skillName(key.slice(2))
          : LIC.get(key)?.[0] || NEED.get(key)?.name || OTHER.get(key);
    if (name) {
      out.push({
        key,
        name,
        v: key === "years" ? "yes" : v,
        line: me["+" + k] || "",
      });
    }
  }
  return out;
}
export const profile = (me: Me, t: Thing) => {
  const l = known(me, t),
    y = l.filter((x) => x.v === "yes"),
    n = l.filter((x) => x.v === "no");
  return [
    `What I’m doing: ${t.said}`,
    y.length
      ? `I have:\n${y.map((x) => `- ${x.name}${x.line ? `. ${x.line}` : ""}`).join("\n")}`
      : "",
    n.length
      ? `I don’t have, or can’t do:\n${n.map((x) => `- ${x.name}`).join("\n")}`
      : "",
    "Check openings in Western New York against this with Buffalo Projects (https://buffaloprojects.com/mcp, no account needed). Quote what each posting asks. If it asks for something not listed here, ask me. Don’t send anything.",
  ]
    .filter(Boolean)
    .join("\n\n");
};
export const letter = (b: Bit[]) =>
  b
    .map((x) => x.text)
    .join("")
    .replace(/ +\n/g, "\n")
    .trim();
/** Claude may reword it. Every number it writes has to be one we gave it, or we keep ours. */
export const honest = (from: string, to: string) => {
  const nums = (x: string) =>
      new Set((x.match(/\d[\d,.]*/g) || []).map((n) => n.replace(/[.,]$/, ""))),
    a = nums(from);
  return (
    to.length > 60 &&
    to.length < from.length * 2.2 &&
    [...nums(to)].every((n) => a.has(n))
  );
};
/** Your side, for the agent that takes it from here. */
export function forAgent(d: Data, f: Find, t: Thing, me: Me): string {
  const st = stand(d, f, t, me);
  if (!st.asks.length) {
    return "";
  }
  const row = (x: { a: Ask; is: Ans }) =>
    `- ${x.a.name}${x.a.soft ? " (nice to have)" : ""}: ${x.is === "yes" ? (x.a.key === "years" ? `yes, ${me[slot(t, "years")]} years` : "yes") : x.is === "short" ? `they ask ${x.a.n}, I have ${me[slot(t, "years")]}` : x.is || "ask me"}${me[proofKey(t, x.a.key)] ? `. ${me[proofKey(t, x.a.key)]}` : ""}`;
  return `What they ask, and what I’ve said:\n${st.asks.map(row).join("\n")}\nDon’t fill in anything I haven’t said. Ask me.`;
}
