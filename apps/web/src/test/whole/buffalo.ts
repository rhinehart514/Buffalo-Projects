/** A small made-up Buffalo for the logic tests: every employer, event and place is invented, and the day is fixed. */
import type { Data, Rule } from "@/whole/contract";
import type { EventRow, FundingRow, JobRow, PlaceRow } from "@/intent/rows";
import { prepare } from "@/whole/model/data";
import type { State, Thing } from "@/whole/model/engine";
import { empty, fix, start } from "@/whole/model/engine";
import { shape } from "@/whole/model/projectKinds";
import OPENINGS from "@/intent/openings.json";
import type { Opening } from "@/intent/officialPages";
import RULES from "@/intent/rules.json";

/** A Saturday. */
export const DAY = "2026-12-26";

type Job = {
  title: string;
  at: string;
  town: string;
  pay: JobRow[3];
  year: number;
  type: string;
  degree: string;
  needs: string[];
  years: number;
  shifts: string[];
  level: string;
  posted: string;
  closes: string;
  says: string[];
  seen: string;
  skills: JobRow[18];
  perks: string[];
};
export const job = (x: Partial<Job> & { title: string }): JobRow => {
  const slug = `${x.title} ${x.at ?? ""} ${x.town ?? ""}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-$/, "");
  return [
    x.title,
    x.at ?? "Lake Street Works",
    x.town ?? "Buffalo",
    x.pay ?? null,
    x.year ?? 0,
    x.type ?? "full_time",
    x.degree ?? "",
    x.needs ?? [],
    x.years ?? -1,
    x.shifts ?? [],
    x.level ?? "",
    x.posted ?? "2026-12-20",
    x.closes ?? "",
    `https://example.org/apply/${slug}`,
    x.perks ?? [],
    x.says ?? [],
    `/jobs/${slug}`,
    x.seen ?? "2026-11-01",
    x.skills ?? [],
  ];
};
const JOBS: JobRow[] = [
  job({
    title: "Welder",
    at: "Lake Street Works",
    pay: ["$32", "an hour"],
    year: 66560,
    degree: "not_required",
    shifts: ["day"],
    level: "entry",
    says: ["Minimum of two (2) years of welding experience required"],
    skills: [
      ["blueprint reading", 2],
      ["forklift", 1],
    ],
    seen: "2026-12-24",
  }),
  job({
    title: "Welder Fabricator",
    at: "Canal Side Steel",
    town: "Lockport",
    pay: ["$26–30", "an hour"],
    year: 54080,
    degree: "not_required",
    shifts: ["night"],
    says: ["Reliable transportation is a must"],
  }),
  job({
    title: "MIG Welder",
    at: "Old Mill Metals",
    town: "Batavia",
    pay: ["$22", "an hour"],
    year: 45760,
    closes: "2027-01-08",
  }),
  job({ title: "Welder", at: "Closed Shop", closes: "2026-12-01" }),
  job({
    title: "CNC Machinist",
    at: "Lake Street Works",
    pay: ["$34", "an hour"],
    year: 70720,
    says: ["5+ years experience preferred"],
    skills: [["cnc", 2]],
  }),
  job({
    title: "Welding Supervisor",
    at: "Canal Side Steel",
    pay: ["$90K–110K", "a year"],
    year: 90000,
    level: "senior",
  }),
  job({
    title: "Certified Nursing Assistant (CNA)",
    at: "Elmwood Care",
    pay: ["$21.50", "an hour"],
    year: 44720,
    needs: ["cna"],
    shifts: ["night", "weekend"],
    says: ["Current NYS CNA certificate required", "BLS preferred"],
    perks: ["tuition"],
    seen: "2026-12-23",
  }),
  job({
    title: "Patient Care Aide",
    at: "Elmwood Care",
    town: "Olean",
    pay: ["$19", "an hour"],
    year: 39520,
    shifts: ["evening"],
    type: "part_time",
  }),
  job({
    title: "Registered Nurse",
    at: "Elmwood Care",
    town: "Olean",
    pay: ["$40–52", "an hour"],
    year: 83200,
    degree: "required",
    needs: ["rn"],
    says: ["Associate's degree in nursing", "Must hold an RN license"],
  }),
  job({
    title: "Nurse Midwife",
    at: "Elmwood Care",
    needs: ["rn"],
    degree: "required",
  }),
  job({
    title: "Truck Driver NON CDL",
    at: "Harbor Freightways",
    pay: ["$24", "an hour"],
    year: 49920,
    needs: ["cdl", "drivers_license"],
    says: ["Valid driver's license required"],
  }),
  job({
    title: "CDL A Driver",
    at: "Harbor Freightways",
    town: "Hamburg",
    pay: ["$31", "an hour"],
    year: 64480,
    needs: ["cdl", "drivers_license"],
    says: ["Must have a CDL A license", "Drug screen before the first day"],
    shifts: ["on_call"],
  }),
  job({
    title: "Baker",
    at: "Hertel Bread",
    pay: ["$18", "an hour"],
    year: 37440,
    shifts: ["day"],
    type: "part_time",
    degree: "not_required",
  }),
  job({
    title: "Overnight Baker",
    at: "Allen Pastry",
    pay: ["$20", "an hour"],
    year: 41600,
    shifts: ["night"],
  }),
  job({
    title: "Math Tutor",
    at: "North Park Learning",
    pay: ["$25", "an hour"],
    year: 52000,
    type: "part_time",
    degree: "preferred",
    says: ["Bachelor's degree preferred"],
  }),
  job({
    title: "Office Assistant",
    at: "Main Street Dental",
    town: "Tonawanda",
    pay: ["$45K", "a year"],
    year: 45000,
    says: ["High school diploma or GED"],
    skills: [
      ["microsoft office", 2],
      ["spanish", 1],
      ["workday", 2],
    ],
  }),
];

const event = (
  title: string,
  date: string,
  topics: string[],
  x: { by?: string; time?: string; place?: string; about?: string } = {},
): EventRow => {
  const slug = `${title}-${date}`.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return [
    title,
    x.by ?? "Grant Street Library",
    x.place ?? "Grant Street Library",
    date,
    x.time ?? "18:00",
    topics,
    x.about ?? "",
    `/events/${slug}`,
    `https://example.org/events/${slug}`,
  ];
};
const EVENTS: EventRow[] = [
  event("Open Mic at the Mill", "2026-12-26", ["music", "free"]),
  event("Open Mic Night", "2027-01-05", ["music"], { place: "The Mill" }),
  event("Open Mic Night", "2027-01-12", ["music"], { place: "The Mill" }),
  event("Job Fair for Trades", "2027-01-07", ["careers", "free"]),
  event("Founder Coffee", "2027-01-06", ["startups"], { time: "09:30" }),
  event("Find a Cofounder", "2027-01-13", ["startups", "networking"]),
  event("Friday Night Hangout", "2027-01-08", ["tech", "maker"], {
    by: "Corner Hackerspace",
    time: "",
  }),
  event("Small Business Law Basics", "2027-01-14", ["small-business"]),
  event("Kids Story Time", "2027-01-04", ["family", "library"]),
  event("Pottery Night", "2027-01-20", ["maker"]),
  event("Last Week’s Concert", "2026-12-19", ["music"]),
  event("Writers Critique Group", "2026-12-27", ["library", "free"]),
];

const program = (
  id: string,
  kind: string,
  award: string,
  x: Partial<FundingRow> = {},
): FundingRow => ({
  id,
  name: x.name ?? id.replace(/-/g, " "),
  kind,
  when: x.when ?? "open now",
  date: x.date ?? "",
  org: x.org ?? "Example Fund",
  summary: x.summary ?? "",
  facts: x.facts ?? [
    ["Who can apply", "Businesses with five or fewer employees"],
    ...(award ? [["Award", award] satisfies [string, string]] : []),
  ],
  url: `https://example.org/funding/${id}`,
  src: `https://example.org/source/${id}`,
  apply: `https://example.org/apply/${id}`,
  checked: "2026-12-25",
});
const FUNDING: FundingRow[] = [
  program("wedi-microloans", "Loan", "Loans from $500 to $20,000", {
    facts: [
      ["Award", "Loans from $500 to $20,000"],
      ["Who can apply", "Applicants must have been turned down by a bank"],
      ["What you need", "A written business plan"],
    ],
  }),
  program("erie-county-microenterprise-loan-grant", "Loan", ""),
  program("launch-ny-mentorship", "Program", ""),
  program("buffalo-angels", "Investment", ""),
  program("ny-ventures-pre-seed-seed-matching-fund", "Investment", "$250K"),
  program("luminate-ny-cohort-10", "Accelerator", "$100,000 up to $1 million", {
    date: "2027-01-11",
    when: "apply by Mon, Jan 11, 2027",
  }),
  program("founders-go-big", "Grant", "$5,000", {
    date: "2027-02-01",
    when: "opens Mon, Feb 1, 2027",
  }),
  program("niagara-county-microenterprise-grant", "Grant", "Up to $25,000", {
    date: "2026-12-01",
    when: "apply by Tue, Dec 1, 2026",
  }),
  program("ecida-rdc-business-expansion-loans", "Loan", "Up to $3 million"),
];

const place = (
  id: string,
  name: string,
  kind: string,
  makes: string[],
  x: Partial<PlaceRow> = {},
): PlaceRow => ({
  id,
  name,
  kind,
  towns: x.towns ?? ["Buffalo"],
  makes,
  status: x.status ?? "taking",
  say: x.say ?? "Taking new makers",
  summary: x.summary ?? `${name} sells local goods`,
  facts: x.facts ?? [
    ["takes", "Local makers", "We take work from local makers"],
    ["who", "Insured sellers", "Vendors must carry liability insurance"],
  ],
  apply: x.apply ?? "",
  ask: x.ask ?? ["hello@example.org"],
  url: `https://example.org/places/${id}`,
  checked: "2026-12-25",
});
const PLACES: PlaceRow[] = [
  place("ellicott-market", "Ellicott Market", "market", ["food", "farm"], {
    say: "Taking applications until March 1, 2027",
    apply: "https://example.org/ellicott",
    facts: [["cost", "$20 a day", "Stalls are $20 a day"]],
  }),
  place("lockport-market", "Locks Market", "market", ["food", "crafts"], {
    towns: ["Lockport"],
    status: "later",
  }),
  place("maker-shelf", "The Maker Shelf", "shop", ["crafts", "art"], {
    status: "doesnt-say",
  }),
  place("full-shop", "Full Shop", "shop", ["crafts"], { status: "not-now" }),
  place("grant-kitchen", "Grant Street Kitchen", "kitchen", ["food"], {
    status: "taking",
    ask: ["716-555-0100"],
  }),
  place("clay-house", "Clay House", "studio", ["crafts"], {
    say: "Studio members sell at the yearly sale",
  }),
];

export const buffalo = (x: { jobs?: JobRow[]; rules?: Rule[] } = {}): Data =>
  prepare(
    fix({
      jobs: (x.jobs ?? JOBS).map((j): JobRow => [...j]),
      events: EVENTS,
      funding: FUNDING,
      places: PLACES,
      marks: { "Elmwood Care": "/marks/elmwood.svg" },
      employers: { of: 9, bad: [] },
      read: "2026-12-25",
      today: DAY,
    }),
    // SAFETY: openings.test.ts reads every rule in the file against this shape.
    x.rules ?? (RULES as Rule[]),
    // SAFETY: openings.test.ts reads every entry of the file against this shape.
    OPENINGS as Opening[],
  );
export const D = buffalo();

/** What typing this gives somebody, the way the app does it. */
export const typed = (said: string, id = 1): Thing =>
  shape(start(D, said, DAY, id));
export const holding = (thing: Thing, x: Partial<State> = {}): State => ({
  ...empty(),
  things: [thing],
  on: thing.id,
  ...x,
});
