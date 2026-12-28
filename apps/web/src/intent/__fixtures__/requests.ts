import type { Want } from "../contracts";

/** What a reading holds, flat, so a request can name only what it is about. */
export interface Expected {
  /** The kind of work, by its id in work.ts. */
  work?: string;
  town?: string;
  least?: number;
  most?: number;
  per?: "hour" | "year";
  shift?: string;
  without?: readonly string[];
  hours?: string;
  noDegree?: true;
  newToIt?: true;
  from?: string;
  to?: string;
  topic?: string;
  amount?: number;
  money?: string;
  /** What the money, permit or place is for: one word it must hold. */
  about?: string;
  makes?: string;
  place?: string;
  employer?: string;
}

export interface Request {
  readonly said: string;
  readonly want: Want;
  /** Everything else the same sentence asks for. */
  readonly also?: readonly Want[];
  readonly has?: Expected;
  /** Filters it must not claim: nobody said them. */
  readonly not?: readonly (keyof Expected)[];
  /** No record offered as a match may read like this. */
  readonly never?: RegExp;
  /** The fixed sample has none, or we never do: it has to say so. */
  readonly nothing?: true;
}

/** The day the fixed sample was read, a Friday. */
export const ASKED_ON = "2026-10-23";

const STUDENT = /student|undergrad|admitted/iu;
const FACTORY = /manufactur/iu;
const NIGHT = /night|3rd shift|third shift|overnight/iu;

export const REQUESTS: readonly Request[] = [
  // ---------- work, by what it is ----------
  {
    said: "looking for a nursing job",
    want: "job",
    has: { work: "nursing" },
    never: /engineer|accountant|store associate/iu,
  },
  {
    said: "nursing jobs",
    want: "job",
    has: { work: "nursing" },
    never: /engineer|store associate/iu,
  },
  {
    said: "im a nurse looking for something new",
    want: "job",
    has: { work: "nursing" },
  },
  { said: "any openings for nurses?", want: "job", has: { work: "nursing" } },
  {
    said: "nurse part time",
    want: "job",
    has: { work: "nursing", hours: "part_time" },
  },
  {
    said: "RN position in Lockport",
    want: "job",
    has: { work: "nursing", town: "Lockport" },
  },
  { said: "warehouse work", want: "job", has: { work: "warehouse" } },
  {
    said: "need a second shift warehouse job no degree",
    want: "job",
    has: { work: "warehouse", shift: "evening", noDegree: true },
    never: /engineer|nurse/iu,
  },
  {
    said: "2nd shift warehouse",
    want: "job",
    has: { work: "warehouse", shift: "evening" },
  },
  {
    said: "second shift machinist",
    want: "job",
    has: { work: "machining", shift: "evening" },
    never: STUDENT,
    nothing: true,
  },
  {
    said: "machinist evenings",
    want: "job",
    has: { work: "machining", shift: "evening" },
    nothing: true,
  },
  {
    said: "Looking for a welding job, no nights",
    want: "job",
    has: { work: "welding", without: ["night"] },
    never: NIGHT,
  },
  {
    said: "welder, can't do overnights",
    want: "job",
    has: { work: "welding", without: ["night"] },
    never: NIGHT,
  },
  {
    said: "welding but not third shift",
    want: "job",
    has: { work: "welding", without: ["night"] },
    never: NIGHT,
  },
  {
    said: "pharmacist jobs no evenings",
    want: "job",
    has: { work: "pharmacy", without: ["evening"] },
    never: /evening/iu,
  },
  {
    said: "nurse days only",
    want: "job",
    has: { work: "nursing", shift: "day" },
    never: NIGHT,
  },
  {
    said: "third shift nurse",
    want: "job",
    has: { work: "nursing", shift: "night" },
  },
  { said: "cook at a restaurant", want: "job", has: { work: "cooking" } },
  {
    said: "line cook job $20 an hour",
    want: "job",
    has: { work: "cooking", least: 20, per: "hour" },
  },
  {
    said: "software developer jobs paying at least 80k",
    want: "job",
    has: { work: "software", least: 80000, per: "year" },
    never: /nurse|cook/iu,
  },
  { said: "remote software job", want: "job", has: { work: "software" } },
  {
    said: "truck driver job in Cheektowaga",
    want: "job",
    has: { work: "driving", town: "Cheektowaga" },
  },
  { said: "cdl a jobs home daily", want: "job", has: { work: "driving" } },
  { said: "electrician apprentice", want: "job", has: { work: "electrical" } },
  {
    said: "plumber jobs near Hamburg",
    want: "job",
    has: { work: "plumbing", town: "Hamburg" },
  },
  { said: "bank teller", want: "job", has: { work: "banking" } },
  {
    said: "accounting jobs in Amherst",
    want: "job",
    has: { work: "accounting", town: "Amherst" },
  },
  { said: "teaching assistant job", want: "job", has: { work: "teaching" } },
  { said: "daycare worker", want: "job", has: { work: "childcare" } },
  {
    said: "janitor or cleaning job evenings",
    want: "job",
    has: { work: "cleaning", shift: "evening" },
  },
  {
    said: "security guard weekends",
    want: "job",
    has: { work: "security", shift: "weekend" },
  },
  {
    said: "retail job in Orchard Park",
    want: "job",
    has: { work: "retail", town: "Orchard Park" },
  },
  {
    said: "cashier part time in Hamburg",
    want: "job",
    has: { work: "retail", town: "Hamburg", hours: "part_time" },
  },
  { said: "receptionist", want: "job", has: { work: "office" } },
  { said: "data entry from home", want: "job", has: { work: "office" } },
  { said: "pharmacy tech", want: "job", has: { work: "pharmacy" } },
  { said: "marine biologist jobs", want: "job", nothing: true },
  { said: "astronaut job", want: "job", nothing: true },
  { said: "zookeeper position", want: "job", nothing: true },
  {
    said: "construction laborer $25/hr",
    want: "job",
    has: { work: "construction", least: 25, per: "hour" },
  },
  { said: "maintenance mechanic", want: "job", has: { work: "maintenance" } },
  { said: "jobs at Wegmans", want: "job", has: { employer: "wegmans" } },
  { said: "is M&T Bank hiring", want: "job", has: { employer: "m&t" } },
  // ---------- work, by the situation ----------
  { said: "I just got laid off", want: "job", not: ["work"] },
  {
    said: "i got fired yesterday and need money fast",
    want: "job",
    not: ["work", "money"],
  },
  { said: "laid off welder need work", want: "job", has: { work: "welding" } },
  {
    said: "lost my job at the plant, was a machinist for 12 years",
    want: "job",
    has: { work: "machining" },
  },
  { said: "need a job asap", want: "job", not: ["work"] },
  { said: "who's hiring right now", want: "job", not: ["work"] },
  { said: "first job no experience", want: "job", has: { newToIt: true } },
  { said: "jobs for a 16 year old", want: "job", not: ["least"] },
  { said: "jobs that hire felons", want: "job" },
  { said: "work from home", want: "job", not: ["work"] },
  {
    said: "part time work on weekends",
    want: "job",
    has: { hours: "part_time", shift: "weekend" },
  },
  {
    said: "$25 an hour no degree",
    want: "job",
    has: { least: 25, per: "hour", noDegree: true },
  },
  {
    said: "jobs under $20 an hour",
    want: "job",
    has: { most: 20 },
    not: ["least"],
  },
  {
    said: "something that pays 60k",
    want: "job",
    has: { least: 60000, per: "year" },
  },
  {
    said: "day shift jobs in Tonawanda",
    want: "job",
    has: { shift: "day", town: "Tonawanda" },
  },
  { said: "jobs in Rochester", want: "job", nothing: true },
  { said: "summer internship for college student", want: "job" },
  // ---------- typos, slang, greetings, another language ----------
  { said: "need a jbo in a warehous", want: "job", has: { work: "warehouse" } },
  { said: "weldng job", want: "job", has: { work: "welding" } },
  { said: "nursng home jobs", want: "job", has: { work: "nursing" } },
  { said: "yo im broke need a gig", want: "job" },
  { said: "trynna find work as a cook", want: "job", has: { work: "cooking" } },
  {
    said: "hola! looking for a cleaning job",
    want: "job",
    has: { work: "cleaning" },
  },
  {
    said: "buenos dias, I need warehouse work",
    want: "job",
    has: { work: "warehouse" },
  },
  {
    said: "hola busco trabajo de cocinero",
    want: "job",
    has: { work: "cooking" },
  },
  {
    said: "hey good morning, any driving jobs",
    want: "job",
    has: { work: "driving" },
    not: ["shift"],
  },
  { said: "hi there :) nurse", want: "job", has: { work: "nursing" } },
  // ---------- permits, licences and the steps ----------
  {
    said: "how do I get a food truck permit",
    want: "steps",
    has: { about: "food truck" },
  },
  { said: "food truck license", want: "steps", has: { about: "food truck" } },
  {
    said: "do i need a permit to sell hot dogs from a cart",
    want: "steps",
    has: { about: "cart" },
  },
  {
    said: "what licenses do I need for a coffee cart",
    want: "steps",
    has: { about: "coffee cart" },
  },
  {
    said: "permit for a food stand at a festival",
    want: "steps",
    has: { about: "food stand" },
  },
  {
    said: "how do i register a business name",
    want: "steps",
    has: { about: "business name" },
  },
  { said: "how to form an LLC", want: "steps", has: { about: "llc" } },
  { said: "how do I get an EIN", want: "steps", has: { about: "ein" } },
  {
    said: "can I sell cookies I bake at home legally",
    want: "steps",
    has: { about: "cookies" },
  },
  {
    said: "do I need a license to sell hot sauce",
    want: "steps",
    has: { about: "hot sauce" },
  },
  { said: "how do i get my cdl", want: "steps", has: { about: "cdl" } },
  { said: "how do I become a CNA", want: "steps", has: { about: "cna" } },
  {
    said: "file for unemployment",
    want: "steps",
    has: { about: "unemployment" },
  },
  {
    said: "how do I trademark my logo",
    want: "steps",
    has: { about: "trademark" },
  },
  {
    said: "liquor license for my bar",
    want: "steps",
    has: { about: "liquor" },
    nothing: true,
  },
  {
    said: "permit to build a deck",
    want: "steps",
    has: { about: "deck" },
    nothing: true,
  },
  {
    said: "tattoo shop license",
    want: "steps",
    has: { about: "tattoo" },
    nothing: true,
  },
  {
    said: "fishing license",
    want: "steps",
    has: { about: "fishing" },
    nothing: true,
  },
  { said: "sales tax certificate", want: "steps", has: { about: "sales tax" } },
  // ---------- the city's own records ----------
  {
    said: "who pulled permits at 1200 Main St",
    want: "records",
    has: { about: "1200 main st" },
  },
  {
    said: "code violations at 45 Grant Street",
    want: "records",
    has: { about: "45 grant street" },
  },
  {
    said: "who owns 500 Seneca Street",
    want: "records",
    has: { about: "500 seneca street" },
  },
  { said: "is this plumber licensed in the city of Buffalo", want: "records" },
  { said: "building permits issued last month in Buffalo", want: "records" },
  // ---------- meeting people ----------
  {
    said: "I want to meet a cofounder",
    want: "meet",
    has: { topic: "startups" },
    never: /story ?time|toddler/iu,
  },
  {
    said: "looking for a co-founder",
    want: "meet",
    has: { topic: "startups" },
  },
  { said: "find a business partner", want: "meet" },
  {
    said: "need a technical cofounder for my app",
    want: "meet",
    has: { topic: "startups" },
  },
  {
    said: "where do developers hang out",
    want: "meet",
    has: { topic: "tech" },
  },
  { said: "meet other founders", want: "meet", has: { topic: "startups" } },
  {
    said: "networking for small business owners",
    want: "meet",
    has: { topic: "small-business" },
  },
  { said: "I'm new here and want to make friends", want: "meet" },
  {
    said: "find other artists to work with",
    want: "meet",
    has: { topic: "arts-culture" },
  },
  { said: "looking for a mentor", want: "meet" },
  { said: "need a drummer for my band", want: "meet", has: { topic: "music" } },
  // ---------- money ----------
  {
    said: "grant for a community garden",
    want: "funding",
    has: { money: "grant", about: "garden" },
    never: FACTORY,
  },
  {
    said: "how do i get money for my nonprofit garden",
    want: "funding",
    has: { about: "garden" },
    never: FACTORY,
  },
  {
    said: "I run a nonprofit garden and need funding",
    want: "funding",
    has: { about: "garden" },
    never: FACTORY,
  },
  {
    said: "community garden funding",
    want: "funding",
    has: { about: "garden" },
    never: FACTORY,
  },
  {
    said: "any grants for nonprofits",
    want: "funding",
    has: { money: "grant", about: "nonprofit" },
  },
  { said: "small business grants", want: "funding", has: { money: "grant" } },
  {
    said: "I need $5,000 to start my business",
    want: "funding",
    has: { amount: 5000 },
    not: ["least"],
  },
  {
    said: "loan for 20 grand",
    want: "funding",
    has: { money: "loan", amount: 20000 },
  },
  {
    said: "where can I borrow money for equipment",
    want: "funding",
    has: { money: "loan", about: "equipment" },
  },
  {
    said: "investors for my startup",
    want: "funding",
    has: { money: "investment" },
  },
  { said: "raise a seed round", want: "funding" },
  {
    said: "grants for women owned businesses",
    want: "funding",
    has: { money: "grant", about: "women" },
    never: FACTORY,
  },
  {
    said: "grant for my documentary film",
    want: "funding",
    has: { money: "grant", about: "film" },
    never: FACTORY,
  },
  {
    said: "money for a mural",
    want: "funding",
    has: { about: "mural" },
    never: FACTORY,
  },
  {
    said: "accelerator for hardware",
    want: "funding",
    has: { money: "accelerator", about: "hardware" },
  },
  {
    said: "funding for my church roof",
    want: "funding",
    has: { about: "church" },
    nothing: true,
    never: FACTORY,
  },
  {
    said: "scholarship for nursing school",
    want: "funding",
    has: { about: "nursing" },
    nothing: true,
    never: FACTORY,
  },
  {
    said: "grant to fix my house",
    want: "funding",
    has: { about: "house" },
    nothing: true,
    never: FACTORY,
  },
  {
    said: "I need money for my farm",
    want: "funding",
    has: { about: "farm" },
    never: FACTORY,
  },
  // ---------- somewhere to sell or make ----------
  { said: "where can I sell hot sauce", want: "sell", has: { makes: "food" } },
  {
    said: "places to sell candles in Lockport",
    want: "sell",
    has: { makes: "crafts", town: "Lockport" },
  },
  {
    said: "shops that take consignment art",
    want: "sell",
    has: { makes: "art" },
  },
  {
    said: "farmers markets taking vendors",
    want: "sell",
    has: { place: "market" },
  },
  {
    said: "commercial kitchen to rent",
    want: "sell",
    has: { place: "kitchen" },
  },
  { said: "vender spots for jewelry", want: "sell", has: { makes: "crafts" } },
  {
    said: "i knit hats, where can i sell them",
    want: "sell",
    has: { makes: "crafts" },
  },
  { said: "sell eggs and vegetables", want: "sell", has: { makes: "farm" } },
  { said: "somewhere to sell used cars", want: "sell", nothing: true },
  {
    said: "selling hot sauce",
    want: "make",
    also: ["sell"],
    has: { makes: "food" },
  },
  // ---------- events ----------
  {
    said: "what's going on this weekend",
    want: "event",
    has: { from: "2026-10-24", to: "2026-10-25" },
  },
  {
    said: "events tonight",
    want: "event",
    has: { from: "2026-10-23", to: "2026-10-23" },
  },
  {
    said: "free stuff to do with kids saturday",
    want: "event",
    has: { topic: "family", from: "2026-10-24" },
  },
  {
    said: "startup events in November",
    want: "event",
    has: { topic: "startups", from: "2026-11-01", to: "2026-11-30" },
  },
  {
    said: "tech meetups next week",
    want: "event",
    has: { topic: "tech", from: "2026-10-26", to: "2026-11-01" },
  },
  {
    said: "live music tomorrow",
    want: "event",
    has: { topic: "music", from: "2026-10-24" },
  },
  { said: "job fairs", want: "event", has: { topic: "careers" } },
  { said: "pottery class", want: "event" },
  { said: "workshops about beekeeping", want: "event", nothing: true },
  {
    said: "library events for toddlers",
    want: "event",
    has: { topic: "library" },
  },
  { said: "sumo wrestling tournament", want: "event", nothing: true },
  {
    said: "events next weekend",
    want: "event",
    has: { from: "2026-10-31", to: "2026-11-01" },
  },
  // ---------- making something ----------
  { said: "app for landlords", want: "make" },
  { said: "starting a band", want: "make" },
  { said: "opening a coffee shop", want: "make" },
  { said: "I make hot sauce", want: "make", has: { makes: "food" } },
  { said: "I'm building a sensor that finds mice", want: "make" },
  { said: "I want to start a podcast", want: "make" },
  { said: "i want to start a cleaning business", want: "make", not: ["work"] },
  { said: "thinking about a food truck", want: "make" },
  { said: "I have an idea for a game", want: "make" },
  { said: "writing a book about buffalo", want: "make" },
  { said: "an app that finds nurses jobs", want: "make", not: ["work"] },
  { said: "I cut lawns and want more customers", want: "make" },
  { said: "I play in a band", want: "make" },
  { said: "I want to quit my job and sell cakes", want: "make", not: ["work"] },
  {
    said: "I run a bakery and need a baker",
    want: "hire",
    has: { work: "baking" },
  },
  {
    said: "hiring a welder for my shop",
    want: "hire",
    has: { work: "welding" },
  },
  // ---------- organizations ----------
  { said: "what is Launch NY", want: "organization" },
  {
    said: "tell me about the Community Foundation for Greater Buffalo",
    want: "organization",
  },
  {
    said: "companies in Buffalo that make medical devices",
    want: "organization",
  },
  {
    said: "nonprofits that help refugees",
    want: "organization",
    has: { about: "refugees" },
  },
  // ---------- several at once ----------
  {
    said: "I make hot sauce, need $5,000 and a kitchen in Lockport",
    want: "make",
    also: ["funding", "sell"],
    has: { amount: 5000, place: "kitchen", town: "Lockport" },
  },
  {
    said: "need a welding job and a grant for my art",
    want: "job",
    also: ["funding"],
    has: { work: "welding", money: "grant" },
  },
  // ---------- not here, and not anything ----------
  {
    said: "apartment for rent in north buffalo",
    want: "elsewhere",
    nothing: true,
  },
  { said: "best pizza near me", want: "elsewhere", nothing: true },
  { said: "will it snow tomorrow", want: "elsewhere", nothing: true },
  { said: "used cars under $5000", want: "elsewhere", nothing: true },
  { said: "I need a divorce lawyer", want: "elsewhere", nothing: true },
  { said: "food pantry open today", want: "elsewhere", nothing: true },
  { said: "bills game score", want: "elsewhere", nothing: true },
  { said: "find me a babysitter", want: "elsewhere", nothing: true },
  { said: "dentist that takes medicaid", want: "elsewhere", nothing: true },
  { said: "asdf", want: "unclear", nothing: true },
  { said: "hello", want: "unclear", nothing: true },
  { said: "help", want: "unclear", nothing: true },
  { said: "qwerty zxcv", want: "unclear", nothing: true },
  { said: "idk", want: "unclear", nothing: true },
];

/**
 * A third is kept back: the score on it says whether a fix reached the kind
 * or only the wording. Every third request, so each kind has some.
 */
export const isHeldBack = (index: number): boolean => index % 3 === 2;
