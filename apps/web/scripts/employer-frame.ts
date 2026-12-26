#!/usr/bin/env tsx
/**
 * The list of employers in Western New York, one record each, from open lists:
 *
 *   pnpm jobs:frame            build it from the lists read last time
 *   pnpm jobs:frame --fetch    read the lists again first (about 1.5 GB)
 *
 * The lists: places on the open map (Overture Maps), benefit-plan filings of
 * every size (Department of Labor), payroll loans of 2020-21 (SBA), and New
 * York State licenses. Everything stays in artifacts/employer-frame, which git
 * ignores: some small businesses carry a person's name. DuckDB runs through
 * mise. Runbook: docs/operations.md#the-employer-list.
 */
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { z } from "zod";

import { linkEmployers } from "../src/jobs/frame/link";
import {
  isEmployerPlace,
  ListingSchema,
  type Listing,
} from "../src/jobs/frame/listing";
import { EmployerFilingsSchema } from "../src/organizations/employerFilings";

import { atomicJsonWrite } from "./atomic-write";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const folder = join(appRoot, "artifacts", "employer-frame");
const raw = join(folder, "raw");
const OUTPUT = join(folder, "frame.json");
mkdirSync(raw, { recursive: true });

const DUCKDB = "aqua:duckdb/duckdb@1.5.0";
function duckdb(sql: string): string {
  return execFileSync(
    "mise",
    ["exec", DUCKDB, "--", "duckdb", "-json", "-c", sql],
    { encoding: "utf8", maxBuffer: 1 << 30, cwd: raw },
  );
}

/** The eight counties, with a margin the ZIP then trims. */
const BOX = { west: -79.77, east: -77.72, south: 41.99, north: 43.38 };
const OVERTURE = "https://overturemaps-us-west-2.s3.amazonaws.com";
const LOANS =
  "https://data.sba.gov/sites/default/files/distribution/SBA-OCA-2022-07-001";
/** The files that hold New York: the state runs from the end of 8 into 9. */
const LOAN_FILES = [
  "public_150k_plus_240930.csv",
  "public_up_to_150k_8_240930.csv",
  "public_up_to_150k_9_240930.csv",
];
const COUNTIES =
  "('ERIE','NIAGARA','CHAUTAUQUA','CATTARAUGUS','ALLEGANY','WYOMING','GENESEE','ORLEANS')";

/** New York State's license lists that name a business and its address. */
const LICENSES = [
  {
    file: "food-stores.json",
    dataset: "data.ny.gov/resource/9a8c-vfzj",
    county: "county",
    select:
      "entity_name as name, dba_name as other, street_number||' '||street_name as street, city, zip_code as zip",
    kind: "shopping",
  },
  {
    file: "liquor.json",
    dataset: "data.ny.gov/resource/9s3h-dpkz",
    county: "premisescounty",
    select:
      "legalname as name, dba as other, actualaddressofpremises as street, city, zipcode as zip",
    kind: "food_and_drink",
  },
  {
    file: "vehicles.json",
    dataset: "data.ny.gov/resource/nhjr-rpi2",
    county: "facility_county",
    select:
      "facility_name||coalesce(' '||facility_name_overflow,'') as name, facility_street as street, facility_city as city, facility_zip_code as zip",
    kind: "vehicle_service",
  },
  {
    file: "health.json",
    dataset: "health.data.ny.gov/resource/vn5v-hh5r",
    county: "county",
    select:
      "facility_name as name, operator_name as other, address1 as street, city, fac_zip as zip",
    kind: "health_care",
  },
] as const;

async function text(url: string): Promise<string> {
  const response = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!response.ok) {
    throw new Error(`${url} answered HTTP ${response.status}`);
  }
  return response.text();
}

function run(command: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    spawn(command, args, { cwd: raw, stdio: ["ignore", "inherit", "inherit"] })
      .once("error", reject)
      .once("exit", (code) =>
        code === 0
          ? resolve()
          : reject(new Error(`${command} exited with ${code}`)),
      );
  });
}

async function fetchMap(): Promise<void> {
  const listing = await text(
    `${OVERTURE}/?list-type=2&prefix=release/&delimiter=/`,
  );
  const release = [...listing.matchAll(/release\/(\d{4}-\d{2}-\d{2}\.\d+)\//gu)]
    .map((match) => match[1]!)
    .sort()
    .at(-1);
  if (!release) {
    throw new Error("Overture Maps lists no release");
  }
  duckdb(`install httpfs; load httpfs; set s3_region='us-west-2';
    copy (select names.primary as name, websites, confidence,
      taxonomy.hierarchy as tax, basic_category as cat,
      brand.names.primary as brand, operating_status as st,
      addresses[1].region as rg, addresses[1].locality as loc,
      addresses[1].postcode as pc, addresses[1].freeform as addr,
      '${release}' as release
    from read_parquet('s3://overturemaps-us-west-2/release/${release}/theme=places/type=place/*')
    where bbox.xmin between ${BOX.west} and ${BOX.east}
      and bbox.ymin between ${BOX.south} and ${BOX.north}
      and addresses[1].region in ('NY','US-NY','New York'))
    to 'map.parquet'`);
}

async function fetchLicenses(): Promise<void> {
  for (const { file, dataset, county, select } of LICENSES) {
    const url = new URL(`https://${dataset}.json`);
    url.searchParams.set("$select", select);
    url.searchParams.set("$where", `upper(${county}) in ${COUNTIES}`);
    url.searchParams.set("$limit", "50000");
    atomicJsonWrite(join(raw, file), JSON.parse(await text(url.toString())));
  }
}

async function fetchLists(): Promise<void> {
  await Promise.all([
    fetchMap(),
    fetchLicenses(),
    run("pnpm", [
      "exec",
      "tsx",
      join(appRoot, "scripts", "refresh-employer-filings.ts"),
      "--minimum=1",
      `--out=${join(raw, "filings.json")}`,
    ]),
    ...LOAN_FILES.map((file) =>
      run("curl", ["-sSf", "--retry", "3", "-o", file, `${LOANS}/${file}`]),
    ),
  ]);
}

const RowSchema = z.object({
  name: z.string().nullish(),
  other: z.string().nullish(),
  street: z.string().nullish(),
  city: z.string().nullish(),
  zip: z.string().nullish(),
  site: z.string().nullish(),
  kinds: z.array(z.string()).nullish(),
  industryCode: z.string().nullish(),
  people: z.number().nullish(),
});
const rows = (json: string) =>
  z.array(RowSchema).parse(JSON.parse(json.trim() || "[]"));

function mapListings(): Listing[] {
  return rows(
    duckdb(`select name, brand as other, addr as street, loc as city,
      pc as zip, websites[1] as site,
      list_filter(list_append(coalesce(tax,[]),cat), lambda k: k is not null) as kinds
    from 'map.parquet'
    where name is not null and coalesce(st,'open')<>'permanently_closed'
      and confidence>=0.4`),
  ).flatMap(({ name, kinds, other, ...row }) =>
    name && isEmployerPlace(name, kinds ?? [])
      ? [
          ListingSchema.parse({
            ...row,
            list: "map",
            name,
            otherName: other,
            kind: [...new Set(kinds ?? [])].join("/"),
          }),
        ]
      : [],
  );
}

/** Loans to a business with someone on payroll besides its owner. */
function loanListings(): Listing[] {
  return rows(
    duckdb(`select BorrowerName as name, any_value(FranchiseName) as other,
      BorrowerAddress as street, BorrowerCity as city,
      left(BorrowerZip,5) as zip, any_value(NAICSCode) as industryCode,
      max(try_cast(JobsReported as integer)) as people
    from read_csv([${LOAN_FILES.map((file) => `'${file}'`).join(",")}],
      header=true, all_varchar=true, ignore_errors=true)
    where BorrowerState='NY' and left(BorrowerZip,2)='14'
      and try_cast(JobsReported as integer)>=2
      and BusinessType not in ('Sole Proprietorship','Self-Employed Individuals','Independent Contractors')
    group by all`),
  ).flatMap(({ name, other, ...row }) =>
    name
      ? [ListingSchema.parse({ ...row, list: "loans", name, otherName: other })]
      : [],
  );
}

function filingListings(): Listing[] {
  const { filings } = EmployerFilingsSchema.parse(
    JSON.parse(readFileSync(join(raw, "filings.json"), "utf8")),
  );
  return filings.map((filing) => ({
    list: "filings",
    name: filing.name,
    city: filing.city,
    zip: filing.zip,
    industryCode: filing.businessCode,
    people: filing.activeParticipants,
  }));
}

function licenseListings(): Listing[] {
  return LICENSES.flatMap(({ file, kind }) =>
    rows(readFileSync(join(raw, file), "utf8")).flatMap(
      ({ name, other, ...row }) =>
        name
          ? [
              ListingSchema.parse({
                ...row,
                list: "licenses",
                name,
                otherName: other,
                kind,
              }),
            ]
          : [],
    ),
  );
}

if (process.argv.includes("--fetch") || !existsSync(join(raw, "map.parquet"))) {
  await fetchLists();
} else if (process.argv.includes("--fetch-licenses")) {
  await fetchLicenses();
}
const listings = [
  ...mapListings(),
  ...filingListings(),
  ...loanListings(),
  ...licenseListings(),
];
const employers = linkEmployers(listings).sort(
  (a, b) =>
    (b.people ?? 0) - (a.people ?? 0) ||
    b.workplaces - a.workplaces ||
    a.id.localeCompare(b.id),
);
atomicJsonWrite(OUTPUT, { builtAt: new Date().toISOString(), employers });
const count = (test: (employer: (typeof employers)[number]) => boolean) =>
  employers.filter(test).length;
console.log(
  `${listings.length} lines -> ${employers.length} employers, ${count((e) => e.site !== null)} with a website; ${count((e) => Boolean(e.lists.filings ?? e.lists.loans))} with payroll evidence -> ${OUTPUT}`,
);
