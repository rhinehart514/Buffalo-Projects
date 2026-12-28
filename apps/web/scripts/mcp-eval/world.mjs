// The Buffalo a job case sees: the unit tests' fixed sample of jobs and events
// (10/23), plus made-up listings below. Every made-up name ends at an
// `.example` address, so a model can't know one from memory: what it says
// about them came from a tool, or it made it up.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** A Friday, an hour after the sample was read. */
export const NOW = "2026-10-23T12:30:00.000Z";
const CHECKED = "2026-10-22";
const SNAPSHOTS = fileURLToPath(
  new URL("../../src/test/snapshots/", import.meta.url),
);
const readSample = (file) =>
  JSON.parse(readFileSync(join(SNAPSHOTS, file), "utf8"));

const page = (url, quote) => ({ kind: "page", quote, url, checkedAt: CHECKED });
const nothing = { deadline: null, opensAt: null, season: null };

function place(id, name, url, more) {
  const { status, says, facts, ...rest } = more;
  return {
    id,
    name,
    applyUrl: url,
    contacts: [],
    ...rest,
    answers: status
      ? [
          {
            ...nothing,
            status,
            text: says,
            ...more.answer,
            source: page(url, says),
          },
        ]
      : [],
    facts: facts.map(([field, quote]) => ({
      field,
      text: quote,
      season: null,
      source: page(url, quote),
    })),
    answer: undefined,
  };
}

export const PLACES = [
  place(
    "hertel-makers-market",
    "Hertel Makers Market",
    "https://hertelmakers.example/vendors",
    {
      kind: "market",
      towns: ["Buffalo"],
      makes: ["crafts", "art"],
      summary: "A Saturday market for handmade goods on Hertel Avenue.",
      status: "taking",
      says: "We are taking new makers for our winter Saturdays.",
      facts: [
        ["takes", "Candles, soap, pottery, prints and other handmade goods."],
        ["cost", "A table is $45 a day."],
        ["how", "Fill in the vendor form and send three photos."],
      ],
    },
  ),
  place(
    "canal-street-craft-fair",
    "Canal Street Craft Fair",
    "https://canalstreetfair.example/apply",
    {
      kind: "market",
      towns: ["Tonawanda"],
      makes: ["crafts"],
      summary: "A two-day holiday craft fair in the City of Tonawanda.",
      status: "taking",
      says: "Vendor applications are open until November 10.",
      answer: { deadline: "2026-11-10" },
      facts: [
        ["takes", "Handmade crafts and gifts, candles included."],
        ["cost", "A booth is $80 for both days."],
      ],
    },
  ),
  place(
    "sweet-home-artisan-shop",
    "Sweet Home Artisan Shop",
    "https://sweethomeartisans.example/sell-with-us",
    {
      kind: "shop",
      towns: ["Amherst"],
      makes: ["crafts", "art"],
      summary: "A shop that sells local makers' work on consignment.",
      status: "taking",
      says: "New consignors are welcome all year.",
      facts: [
        ["takes", "Candles, jewelry, ceramics and art from local makers."],
        ["cost", "You keep 60 percent of each sale."],
      ],
    },
  ),
  place(
    "kenmore-village-market",
    "Kenmore Village Market",
    "https://kenmorevillagemarket.example/vendors",
    {
      kind: "market",
      towns: ["Kenmore", "Tonawanda"],
      makes: ["crafts", "food"],
      summary: "A Sunday market in the Village of Kenmore.",
      status: "not-now",
      says: "We are full and not taking new vendors this season.",
      facts: [["takes", "Crafts, baked goods and prepared food."]],
    },
  ),
  place(
    "delaware-avenue-gift-shop",
    "Delaware Avenue Gift Shop",
    "https://delawaregifts.example/about",
    {
      kind: "shop",
      towns: ["Buffalo"],
      makes: ["crafts"],
      summary: "A gift shop on Delaware Avenue.",
      contacts: [
        {
          kind: "phone",
          value: "(716) 555-0142",
          url: "https://delawaregifts.example/about",
          checkedAt: CHECKED,
        },
      ],
      facts: [["takes", "Our shelves are full of locally made crafts."]],
    },
  ),
  place(
    "larkin-shared-kitchen",
    "Larkin Shared Kitchen",
    "https://larkinkitchen.example/join",
    {
      kind: "kitchen",
      towns: ["Buffalo"],
      makes: ["food"],
      summary: "A licensed kitchen food businesses rent by the hour.",
      status: "taking",
      says: "We have room for new food businesses now.",
      facts: [
        ["takes", "Sauces, baked goods, catering and food trucks."],
        ["cost", "Kitchen time is $22 an hour."],
      ],
    },
  ),
];

function program(id, name, organizer, more) {
  const { facts, rules = [], ...rest } = more;
  const url = `https://${organizer.toLowerCase().replace(/[^a-z]+/gu, "")}.example`;
  return {
    id,
    name,
    organizer: { name: organizer, url },
    sourceUrl: `${url}/${id}`,
    applyUrl: `${url}/${id}/apply`,
    status: more.deadline ? "deadline" : "rolling",
    deadline: null,
    opensAt: null,
    ...rest,
    facts: facts.map(([field, quote]) => ({ field, text: quote, quote })),
    rules: rules.map(([kind, line, more_]) => ({
      kind,
      line,
      quote: line,
      ...more_,
    })),
    checkedAt: CHECKED,
  };
}

const FIRST_SEASON = "Your business must be less than six months old.";
const PHOTONICS = "Only optics and photonics companies may apply.";
const NIAGARA = "The business must be located in Niagara County.";
const FOOD = "Open to food businesses in Erie County, food trucks included.";
const MWBE = "You must hold New York State MWBE certification.";

/** One quarter of the bureau's counts, kept as it was: a new quarter changes no answer. */
export const INDUSTRIES = {
  retrievedAt: "2026-10-20T12:00:00.000Z",
  period: "2026-Q2",
  referenceMonth: "2026-06",
  titles: {
    23: "Construction",
    "31-33": "Manufacturing",
    722: "Food services and drinking places",
  },
  counties: [
    {
      name: "Erie",
      fips: "36029",
      total: { establishments: 24783, employment: 471836, avgWeeklyWage: 1347 },
      private: {
        establishments: 24155,
        employment: 396935,
        avgWeeklyWage: 1263,
      },
      government: { establishments: 628, employment: 74901 },
      industries: [
        ["23", 1924, 21095, 1699, 1663],
        ["31-33", 998, 42364, 1605, 30],
        ["722", 2080, 35609, 531, -348],
      ],
    },
    {
      name: "Niagara",
      fips: "36063",
      total: { establishments: 4875, employment: 71053, avgWeeklyWage: 1148 },
      private: { establishments: 4706, employment: 57281, avgWeeklyWage: 1053 },
      government: { establishments: 169, employment: 13772 },
      industries: [
        ["23", 493, 3118, 1365, 53],
        ["31-33", 263, 7538, 1609, -463],
        ["722", 433, 7029, 499, 139],
      ],
    },
    {
      name: "Chautauqua",
      fips: "36013",
      total: { establishments: 3107, employment: 47403, avgWeeklyWage: 1104 },
      private: { establishments: 2918, employment: 37655, avgWeeklyWage: 998 },
      government: { establishments: 189, employment: 9748 },
      industries: [
        ["23", 249, 1835, 1302, -23],
        ["31-33", 166, 7427, 1444, -435],
        ["722", 269, 4008, 451, 181],
      ],
    },
    {
      name: "Cattaraugus",
      fips: "36009",
      total: { establishments: 1743, employment: 28578, avgWeeklyWage: 1128 },
      private: { establishments: 1557, employment: 19115, avgWeeklyWage: 1052 },
      government: { establishments: 186, employment: 9463 },
      industries: [
        ["23", 127, 918, 1563, 112],
        ["31-33", 70, 2859, 1471, 1],
        ["722", 155, 2230, 464, -39],
      ],
    },
    {
      name: "Allegany",
      fips: "36003",
      total: { establishments: 904, employment: 13422, avgWeeklyWage: 1019 },
      private: { establishments: 787, employment: 9157, avgWeeklyWage: 880 },
      government: { establishments: 117, employment: 4265 },
      industries: [
        ["23", 57, 420, 1429, 53],
        ["31-33", 36, 1040, 1381, -137],
        ["722", 77, 863, 406, 21],
      ],
    },
    {
      name: "Wyoming",
      fips: "36121",
      total: { establishments: 924, employment: 12981, avgWeeklyWage: 1304 },
      private: { establishments: 846, employment: 8866, avgWeeklyWage: 999 },
      government: { establishments: 78, employment: 4115 },
      industries: [
        ["23", 80, 375, 1150, -16],
        ["31-33", 50, 1813, 1312, 160],
        ["722", 51, 782, 422, 10],
      ],
    },
    {
      name: "Genesee",
      fips: "36037",
      total: { establishments: 1476, employment: 24589, avgWeeklyWage: 1195 },
      private: { establishments: 1385, employment: 19098, avgWeeklyWage: 1129 },
      government: { establishments: 91, employment: 5491 },
      industries: [
        ["23", 131, 1043, 1387, 137],
        ["31-33", 77, 3502, 1603, 263],
        ["722", 104, 1621, 500, -29],
      ],
    },
    {
      name: "Orleans",
      fips: "36073",
      total: { establishments: 832, employment: 11779, avgWeeklyWage: 1246 },
      private: { establishments: 761, employment: 8154, avgWeeklyWage: 996 },
      government: { establishments: 71, employment: 3625 },
      industries: [
        ["23", 80, 410, 1253, 20],
        ["31-33", 42, 1604, 1397, 155],
        ["722", 53, 721, 457, 2],
      ],
    },
  ],
};

export const PROGRAMS = [
  program(
    "east-side-food-grant",
    "East Side Food Business Grant",
    "Broadway Fund",
    {
      kind: "grant",
      summary: "Grants for food businesses in Erie County.",
      facts: [
        ["award", "Grants of up to $5,000 for equipment and permits."],
        ["eligibility", FOOD],
        ["eligibility", "You must already be operating."],
      ],
      rules: [
        ["place", FOOD, { places: ["erie"] }],
        ["sector", FOOD, { sectors: ["food-agriculture"] }],
        ["operating", "You must already be operating."],
      ],
    },
  ),
  program(
    "first-season-microgrant",
    "First Season Microgrant",
    "Lakeview Partners",
    {
      kind: "grant",
      deadline: "2026-12-01",
      summary: "Small grants for brand new businesses.",
      facts: [
        ["award", "Ten grants of $1,500."],
        ["eligibility", FIRST_SEASON],
      ],
      rules: [["max-age", FIRST_SEASON, { under: "6m" }]],
    },
  ),
  program("bright-lens-accelerator", "Bright Lens Accelerator", "Bright Lens", {
    kind: "accelerator",
    summary: "A six-month program for optics companies.",
    facts: [
      ["award", "Each company receives a $60,000 investment."],
      ["eligibility", PHOTONICS],
    ],
    rules: [["sector", PHOTONICS, { sectors: ["photonics"] }]],
  }),
  program(
    "falls-kitchen-equipment-grant",
    "Falls Kitchen Equipment Grant",
    "Falls Main Street",
    {
      kind: "grant",
      summary: "Equipment grants for kitchens in Niagara County.",
      facts: [
        ["award", "Up to $8,000 toward kitchen equipment."],
        ["eligibility", NIAGARA],
      ],
      rules: [["place", NIAGARA, { places: ["niagara"] }]],
    },
  ),
  program(
    "storefront-restart-grant",
    "Storefront Restart Grant",
    "Grant Street Alliance",
    {
      kind: "grant",
      deadline: "2026-10-15",
      summary: "Grants to reopen an empty storefront.",
      facts: [
        ["award", "Up to $10,000 per storefront."],
        ["eligibility", "Open to businesses in the City of Buffalo."],
      ],
    },
  ),
  program(
    "steel-city-working-capital",
    "Steel City Working Capital Loan",
    "Steel City Lending",
    {
      kind: "loan",
      summary: "Small loans for operating businesses.",
      facts: [
        ["award", "Loans from $5,000 to $50,000."],
        ["eligibility", "Open to businesses across Western New York."],
      ],
    },
  ),
  program(
    "certified-builders-fund",
    "Certified Builders Fund",
    "Niagara Square Fund",
    {
      kind: "grant",
      summary: "Grants for certified minority- and women-owned businesses.",
      facts: [
        ["award", "Grants of $7,500."],
        ["eligibility", MWBE],
      ],
      rules: [["mwbe", MWBE]],
    },
  ),
];

function job(sample, id, title, employer, town, more) {
  const [base] = sample.jobs.filter(
    ({ title: known }) => known === "Shipping Clerk-Material Handler",
  );
  const url = `https://${employer.toLowerCase().replace(/[^a-z]+/gu, "")}.example/jobs/${id}`;
  const words = title.toLowerCase();
  const at = employer.toLowerCase();
  const { pay, shift, type = "full_time", text, posted = "2026-10-19" } = more;
  const compensation = {
    ...base.compensation,
    min: pay?.min ?? null,
    max: pay?.max ?? null,
    period: pay ? "hour" : "unknown",
    annualMin: pay ? pay.min * 2080 : null,
    annualMax: pay ? pay.max * 2080 : null,
    annualization: pay ? "estimated" : base.compensation.annualization,
  };
  return {
    ...base,
    source: {
      ...base.source,
      organization: employer,
      sourceUrl: new URL("/jobs", url).href,
      url: new URL("/jobs", url).href,
      sector: "unknown",
      geography: town,
      platform: null,
    },
    id: `${base.sourceId}:${id}`,
    externalId: id,
    title,
    employer,
    canonicalTitle: words,
    canonicalEmployer: at,
    titleFingerprint: words,
    employerFingerprint: at,
    titleEmployerFingerprint: `title:${words}|employer:${at}`,
    duplicateClusteringKey: `${at}|${words}|${town.toLowerCase()}`,
    url,
    applicationUrl: url,
    location: {
      ...base.location,
      original: `${town}, NY`,
      display: `${town}, NY`,
      city: town,
      region: "NY",
      postalCode: null,
      country: "US",
      workMode: "onsite",
    },
    sector: "unknown",
    workMode: "onsite",
    employmentType: type,
    compensation: pay ? compensation : null,
    postedAt: `${posted}T14:00:00Z`,
    facts: {
      ...base.facts,
      pay: pay
        ? {
            value: {
              min: pay.min,
              max: pay.max,
              period: "hour",
              currency: "USD",
            },
            quote: pay.quote,
            origin: "description",
          }
        : null,
      experience: null,
      shifts: shift ? [{ ...shift, origin: "description" }] : [],
      skills: [],
    },
    text,
  };
}

const jobs = (sample) => [
  job(
    sample,
    "ridge-2nd",
    "Warehouse Associate, 2nd Shift",
    "Ridge Road Cold Storage",
    "Lackawanna",
    {
      pay: { min: 21.5, max: 24, quote: "Pay is $21.50 to $24.00 an hour." },
      shift: { value: "evening", quote: "Second shift, 3:00 PM to 11:30 PM." },
      text: "Warehouse Associate at Ridge Road Cold Storage in Lackawanna. Second shift, 3:00 PM to 11:30 PM. Pay is $21.50 to $24.00 an hour. Pick, pack and load freight in a refrigerated warehouse.",
    },
  ),
  job(
    sample,
    "harbor-2nd",
    "Warehouse Loader, Second Shift",
    "Harbor Lane Freight",
    "Lackawanna",
    {
      shift: {
        value: "evening",
        quote: "Second shift, Monday through Friday.",
      },
      text: "Warehouse Loader at Harbor Lane Freight in Lackawanna. Second shift, Monday through Friday. Load trailers and count stock.",
    },
  ),
  job(
    sample,
    "ridge-day",
    "Warehouse Associate, Day Shift",
    "Ridge Road Cold Storage",
    "Lackawanna",
    {
      pay: { min: 20, max: 22, quote: "Pay is $20.00 to $22.00 an hour." },
      shift: { value: "day", quote: "Day shift, 7:00 AM to 3:30 PM." },
      text: "Warehouse Associate at Ridge Road Cold Storage. Day shift, 7:00 AM to 3:30 PM. Pay is $20.00 to $22.00 an hour.",
    },
  ),
  job(
    sample,
    "kiln-tech",
    "Kiln Technician",
    "Black Rock Clayworks",
    "Buffalo",
    {
      text: "Kiln Technician at Black Rock Clayworks. Load, fire and maintain electric kilns for a production pottery. Full time in our Buffalo studio.",
    },
  ),
  job(
    sample,
    "tifft-mig",
    "MIG Welder",
    "Tifft Street Fabrication",
    "Buffalo",
    {
      pay: { min: 27, max: 32, quote: "Starting pay is $27 to $32 an hour." },
      text: "MIG Welder at Tifft Street Fabrication in South Buffalo. Starting pay is $27 to $32 an hour. Weld steel railings and frames.",
    },
  ),
  job(
    sample,
    "front-desk",
    "Front Desk Assistant, Part Time",
    "Sheridan Eye Care",
    "Amherst",
    {
      type: "part_time",
      pay: { min: 18, max: 18, quote: "The position pays $18.00 an hour." },
      text: "Part-time Front Desk Assistant at Sheridan Eye Care in Amherst. 20 hours a week. The position pays $18.00 an hour.",
    },
  ),
];

const event = (id, name, date, clock, host, venue, more) => ({
  id,
  name,
  eventFamily: name,
  status: "upcoming",
  dateOrCadence: `${date} ${clock}`,
  host,
  venue,
  sourceUrl: `https://${host.toLowerCase().replace(/[^a-z]+/gu, "")}.example/${id}`,
  imagePath: null,
  imageAlt: null,
  imageSourceUrl: null,
  startDate: date,
  isRecurring: false,
  feedId: null,
  sourceCheckedAt: "2026-10-23T11:00:00.000Z",
  ...more,
});

const EVENTS = [
  event(
    "elk-street-founder-breakfast",
    "Elk Street Founder Breakfast",
    "2026-10-24",
    "9:00 AM to 11:00 AM",
    "Elk Street Founders",
    "Elk Street Hall, Buffalo",
    {
      type: "startup founder meetup",
      audience: "people starting companies",
      builderFit: 2.9,
    },
  ),
  event(
    "first-llc-workshop",
    "Start Your First Company: LLC Workshop",
    "2026-10-25",
    "1:00 PM to 3:00 PM",
    "Ellicott Business Library",
    "Ellicott Business Library, Buffalo",
    {
      type: "small business workshop for new founders",
      audience: "people starting a business",
      builderFit: 2.7,
    },
  ),
  event(
    "toddler-pumpkin-carving",
    "Toddler Pumpkin Carving",
    "2026-10-24",
    "10:00 AM to 12:00 PM",
    "Riverside Family Center",
    "Riverside Family Center, Buffalo",
    {
      type: "family craft",
      audience: "toddlers and their parents",
      builderFit: 0.1,
    },
  ),
];

/** The committed samples with the made-up listings added, written where the server reads them. */
export function writeSnapshots(folder) {
  const sample = readSample("jobs-snapshot.json");
  const added = jobs(sample);
  const write = (file, value) =>
    writeFileSync(join(folder, file), JSON.stringify(value));
  write("jobs-snapshot.json", {
    ...sample,
    jobs: [...sample.jobs, ...added.map(({ text: _, ...rest }) => rest)],
  });
  const descriptions = readSample("job-descriptions.json");
  write("job-descriptions.json", {
    ...descriptions,
    descriptions: [
      ...descriptions.descriptions,
      ...added.map(({ id, text }) => ({ id, text })),
    ],
  });
  const events = readSample("buffalo-events.json");
  write("buffalo-events.json", {
    ...events,
    records: [...events.records, ...EVENTS],
  });
  for (const file of [
    "first-seen.json",
    "job-history.json",
    "job-redirects.json",
    "public-records.json",
  ]) {
    write(file, readSample(file));
  }
}
