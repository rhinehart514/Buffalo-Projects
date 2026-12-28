import { z } from "zod";

import { businessName } from "../businessName";
import type { SocrataClient } from "../socrata";
import { cleanText, socrataText, sourceDay } from "../socrataRow";
import {
  BUFFALO_APPROVALS,
  BUFFALO_HOST,
  BUFFALO_LICENSES,
  BUFFALO_PERMITS,
  BUFFALO_ZONING,
  socrataRecordUrl,
  soqlString,
  type PublicDataset,
} from "../sources";
import type { TimedRead } from "../timedRead";

import { matchStreet, parseAddress, streetIndex, titled } from "./address";
import type {
  AddressRecords,
  CityRecords,
  LicenseRecord,
  RecordSource,
  TradeRecords,
  ZoningRecord,
} from "./contracts";
import {
  matchLicenseTypes,
  permitType,
  reviewName,
  reviewResult,
  zoneName,
} from "./labels";

import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import { todayIso } from "@/time/buffaloDate";

export const CITY_RECORDS_PATH = "/data/address";
export const CITY_RECORDS_TOOL = "look_up_city_records";
/** Permit and Inspection Services: permits, zoning and licenses. */
export const CITY_OFFICE_URL =
  "https://www.buffalony.gov/435/Permit-Inspection-Services";

const DAY = 86_400;
const HOUR = 3_600;
/** City Hall, the busiest address, has 99 licenses. */
const ROWS = 200;
/** How far along the street to look when the address has no parcel. */
const NEARBY = 30;

export interface CityRecordsQuery {
  address?: string | undefined;
  trade?: string | undefined;
  limit: number;
}

export interface CityRecordsSources {
  buffalo: SocrataClient;
  read: TimedRead;
  /** Businesses that asked to stay out; the caller owns that list. */
  optedOut: (name: string) => boolean;
  now?: () => Date;
}

/** A date the record could really hold; the city's list has some from 1800. */
function plausibleDay(value: string | undefined): string | null {
  const day = sourceDay(value ?? null);
  return day && day > "1950" && day < "2100" ? day : null;
}

const byDay = (value: string | null) => value ?? "";

const PermitRow = z.object({
  apno: z.string(),
  aptype: socrataText,
  issued: socrataText,
  value: socrataText,
  sbl: socrataText,
});
const PERMIT_FIELDS = ["apno", "aptype", "issued", "value", "sbl"] as const;

const LicenseRow = z.object({
  uniqkey: z.string(),
  licenseno: socrataText,
  businessname: socrataText,
  dbaname: socrataText,
  descript: socrataText,
  issdttm: socrataText,
  expdttm: socrataText,
  address: socrataText,
  prclid: socrataText,
});
const LICENSE_FIELDS = [
  "uniqkey",
  "licenseno",
  "businessname",
  "dbaname",
  "descript",
  "issdttm",
  "expdttm",
  "address",
  "prclid",
] as const;

const ApprovalRow = z.object({
  uniqueid: z.string(),
  apno: socrataText,
  reviewtype: socrataText,
  result: socrataText,
  resultdttm: socrataText,
  prclid: socrataText,
});
const APPROVAL_FIELDS = [
  "uniqueid",
  "apno",
  "reviewtype",
  "result",
  "resultdttm",
  "prclid",
] as const;

const ZoningRow = z.object({
  /** A few parcels have no number; their address stands in for it. */
  sbl: socrataText,
  hsenofr: socrataText,
  street: socrataText,
  gcode: socrataText,
});
const ZONING_FIELDS = ["sbl", "hsenofr", "street", "gcode"] as const;

/** A link to one row that asks only for the columns shown here. */
function rowUrl(
  dataset: PublicDataset,
  key: Readonly<Record<string, string>>,
  columns: readonly string[],
): string {
  return socrataRecordUrl(
    dataset.id,
    { ...key, $select: columns.join(",") },
    BUFFALO_HOST,
  );
}

/** The city repeats a license for each parcel it covers. */
function oncePerLicense(
  rows: readonly z.output<typeof LicenseRow>[],
): z.output<typeof LicenseRow>[] {
  return [
    ...new Map(
      [...rows].reverse().map((row) => [row.licenseno ?? row.uniqkey, row]),
    ).values(),
  ].reverse();
}

function licenseRecord(row: z.output<typeof LicenseRow>): LicenseRecord {
  const written = [row.businessname, row.dbaname];
  const shown = written.map((name) => businessName(name));
  // The link leaves out a name column that holds anything withheld here.
  const columns = LICENSE_FIELDS.filter(
    (field) =>
      !(field === "businessname" && shown[0] !== cleanText(written[0])) &&
      !(field === "dbaname" && shown[1] !== cleanText(written[1])),
  );
  return {
    id: row.licenseno ?? row.uniqkey,
    type: cleanText(row.descript) ?? "License",
    names: [...new Set(shown.filter((name) => name !== null))],
    address: titled(cleanText(row.address) ?? ""),
    issued: plausibleDay(row.issdttm),
    expires: plausibleDay(row.expdttm),
    recordUrl: rowUrl(BUFFALO_LICENSES, { uniqkey: row.uniqkey }, columns),
  };
}

/** Reads each dataset on its own, so one that fails is named and the rest stand. */
function sourceReader({ buffalo, read }: CityRecordsSources) {
  const reads = new Map<PublicDataset, { ok: boolean; at: string | null }>();
  return {
    async rows<Row extends z.ZodType>(
      dataset: PublicDataset,
      query: Parameters<SocrataClient["select"]>[1],
      row: Row,
      seconds = HOUR,
    ): Promise<z.output<Row>[] | null> {
      try {
        const { value, checkedAt } = await read(
          [dataset.id, JSON.stringify(query)],
          seconds,
          () => buffalo.select(dataset.id, query, row),
        );
        const before = reads.get(dataset);
        reads.set(
          dataset,
          before?.ok === false ? before : { ok: true, at: checkedAt },
        );
        return value;
      } catch (error) {
        console.error(
          `[public-records] ${dataset.name} did not answer`,
          error instanceof Error ? error.message : "unknown error",
        );
        reads.set(dataset, { ok: false, at: null });
        return null;
      }
    },
    async report(): Promise<RecordSource[]> {
      return Promise.all(
        [...reads].map(async ([dataset, { ok, at }]) => ({
          name: dataset.name,
          publisher: dataset.publisher,
          url: dataset.url,
          ok,
          checkedAt: at,
          updatedAt: ok
            ? await read([dataset.id, "updated"], HOUR, () =>
                buffalo.rowsUpdatedAt(dataset.id),
              ).then(
                ({ value }) => value,
                () => null,
              )
            : null,
        })),
      );
    },
  };
}
type SourceReader = ReturnType<typeof sourceReader>;

const NOTHING_READ = {
  address: null,
  candidates: [],
  zoning: null,
  permits: null,
  licenses: null,
  approvals: null,
};

async function addressRecords(
  asked: string,
  limit: number,
  source: SourceReader,
  optedOut: (name: string) => boolean,
): Promise<AddressRecords> {
  const unread = (
    status: AddressRecords["status"],
    message: string,
  ): AddressRecords => ({ ...NOTHING_READ, asked, status, message });

  const parsed = parseAddress(asked);
  if (parsed.kind === "outside_city") {
    return unread(
      "outside_city",
      `That address reads as ${parsed.place}. These records cover the City of Buffalo only; every other town, village and city in Western New York keeps its own.`,
    );
  }
  if (parsed.kind === "no_number") {
    return unread(
      "needs_number",
      "Start with the building's number, such as 341 Delaware Ave.",
    );
  }
  if (parsed.kind === "no_street") {
    return unread(
      "needs_street",
      "Add the street after the number, such as 341 Delaware Ave.",
    );
  }

  const streets = await source.rows(
    BUFFALO_ZONING,
    { select: ["street"], group: "street", order: "street", limit: 5_000 },
    z.object({ street: socrataText }),
    DAY,
  );
  if (!streets?.length) {
    return unread(
      "unavailable",
      "The city's list of streets did not answer, so the address could not be matched. Try again later.",
    );
  }
  const match = matchStreet(
    parsed.street,
    streetIndex(streets.flatMap(({ street }) => street ?? [])),
  );
  if (match.kind === "none") {
    return unread(
      "not_found",
      `No street in the City of Buffalo matched "${titled(parsed.street)}". These records cover the City of Buffalo only.`,
    );
  }
  if (match.kind === "several") {
    return {
      ...unread(
        "several",
        "More than one Buffalo street fits. Ask again with one of these.",
      ),
      candidates: match.streets.map((street) => `${parsed.number} ${street}`),
    };
  }

  const inList = (values: readonly string[]) =>
    `in(${values.map(soqlString).join(",")})`;
  const here = match.spellings.map((street) => `${parsed.number} ${street}`);
  const [permits, licenses, approvals, parcels] = await Promise.all([
    source.rows(
      BUFFALO_PERMITS,
      {
        select: PERMIT_FIELDS,
        where: `upper(stname) ${inList(here)}`,
        order: "issued DESC",
        limit: ROWS + 1,
      },
      PermitRow,
    ),
    source.rows(
      BUFFALO_LICENSES,
      {
        select: LICENSE_FIELDS,
        where: `upper(address) ${inList(here)}`,
        order: "issdttm DESC",
        limit: ROWS + 1,
      },
      LicenseRow,
    ),
    source.rows(
      BUFFALO_APPROVALS,
      {
        select: APPROVAL_FIELDS,
        where: `upper(address) ${inList(here)}`,
        order: "resultdttm DESC",
        limit: ROWS + 1,
      },
      ApprovalRow,
    ),
    source.rows(
      BUFFALO_ZONING,
      {
        select: ZONING_FIELDS,
        where: `upper(street) ${inList(match.spellings)} and hsenofr between ${Math.max(1, parsed.number - NEARBY)} and ${parsed.number + NEARBY}`,
        order: "hsenofr",
        limit: ROWS,
      },
      ZoningRow,
    ),
  ]);

  const address = `${parsed.number} ${match.street}`;
  const zoned = (
    rows: readonly z.output<typeof ZoningRow>[],
    basis: ZoningRecord["basis"],
  ): ZoningRecord[] => {
    const once = new Map<string, ZoningRecord>();
    for (const row of rows) {
      const at = titled(`${row.hsenofr ?? ""} ${row.street ?? ""}`).trim();
      if (row.gcode && !once.has(`${at} ${row.gcode}`)) {
        once.set(`${at} ${row.gcode}`, {
          address: at,
          zone: row.gcode,
          zoneName: zoneName(row.gcode),
          basis,
          recordUrl: rowUrl(
            BUFFALO_ZONING,
            row.sbl
              ? { sbl: row.sbl }
              : { hsenofr: row.hsenofr ?? "", street: row.street ?? "" },
            ZONING_FIELDS,
          ),
        });
      }
    }
    return [...once.values()];
  };
  const away = (row: z.output<typeof ZoningRow>) =>
    Math.abs(Number(row.hsenofr) - parsed.number);
  let zoning =
    parcels &&
    zoned(
      parcels.filter((row) => away(row) === 0),
      "address",
    );
  if (parcels && !zoning?.length) {
    // No parcel is listed at this number: try the parcel its other records name.
    const ids = [
      ...new Set(
        [
          ...(permits ?? []).map(({ sbl }) => sbl),
          ...(licenses ?? []).map(({ prclid }) => prclid),
          ...(approvals ?? []).map(({ prclid }) => prclid),
        ].flatMap((id) => id ?? []),
      ),
    ].slice(0, 10);
    const same = ids.length
      ? await source.rows(
          BUFFALO_ZONING,
          {
            select: ZONING_FIELDS,
            where: `sbl ${inList(ids)}`,
            order: "sbl",
            limit: ids.length,
          },
          ZoningRow,
        )
      : [];
    zoning =
      same &&
      (same.length
        ? zoned(same, "parcel")
        : zoned(
            [...parcels].sort((a, b) => away(a) - away(b)),
            "nearby",
          ).slice(0, 4));
  }

  const page = <Row, Shown extends object>(
    rows: readonly Row[] | null,
    show: (row: Row) => Shown | null,
    more = (rows?.length ?? 0) > ROWS,
  ) => {
    if (!rows) {
      return null;
    }
    const shown = rows.slice(0, ROWS).flatMap((row) => show(row) ?? []);
    return {
      total: shown.length,
      more,
      rows: shown.slice(0, limit),
    };
  };
  const permitPage = page(permits, (row) => ({
    id: row.apno,
    type: permitType(cleanText(row.aptype) ?? "Permit"),
    issued: plausibleDay(row.issued),
    // Zero is how the city leaves it blank.
    declaredValue: Number(row.value) || null,
    recordUrl: rowUrl(BUFFALO_PERMITS, { apno: row.apno }, [
      ...PERMIT_FIELDS,
      "stname",
    ]),
  }));
  const licensePage = page(
    licenses &&
      oncePerLicense(licenses).sort((a, b) =>
        byDay(plausibleDay(b.issdttm)).localeCompare(
          byDay(plausibleDay(a.issdttm)),
        ),
      ),
    (row) => {
      const license = licenseRecord(row);
      return license.names.some(optedOut) ? null : license;
    },
    (licenses?.length ?? 0) > ROWS,
  );
  const approvalPage = page(approvals, (row) => ({
    id: row.apno ?? row.uniqueid,
    review: reviewName(cleanText(row.reviewtype) ?? "Review"),
    result: reviewResult(cleanText(row.result) ?? "Not stated"),
    decided: plausibleDay(row.resultdttm),
    recordUrl: rowUrl(BUFFALO_APPROVALS, { uniqueid: row.uniqueid }, [
      ...APPROVAL_FIELDS,
      "address",
    ]),
  }));

  const pages = [permitPage, licensePage, approvalPage];
  const nothing =
    pages.every((found) => found?.total === 0) &&
    zoning?.every(({ basis }) => basis === "nearby");
  return {
    asked,
    status: "matched",
    address,
    candidates: [],
    message: [
      match.reread
        ? `Read as ${address}. If that is not the address, check the spelling.`
        : `The city's records for ${address}.`,
      nothing
        ? "The street is in the city's records, but nothing is listed at this number."
        : "",
    ]
      .filter(Boolean)
      .join(" "),
    zoning,
    permits: permitPage,
    licenses: licensePage,
    approvals: approvalPage,
  };
}

async function tradeRecords(
  asked: string,
  limit: number,
  source: SourceReader,
  { optedOut, now }: CityRecordsSources,
): Promise<TradeRecords> {
  const nothing = { asked, types: [], total: 0, namesWithheld: 0, rows: [] };
  const unavailable = {
    ...nothing,
    status: "unavailable",
    message: "The city's license list did not answer. Try again later.",
    allTypes: [],
  } as const;
  const listed = await source.rows(
    BUFFALO_LICENSES,
    {
      select: ["descript", "count(distinct licenseno) as total"],
      group: "descript",
      order: "descript",
      limit: 500,
    },
    z.object({ descript: socrataText, total: z.coerce.number() }),
    DAY,
  );
  if (!listed?.length) {
    return { ...unavailable, allTypes: [] };
  }
  const allTypes = listed.flatMap(({ descript }) => descript ?? []);
  const types = matchLicenseTypes(asked, allTypes);
  if (!types.length) {
    return {
      ...nothing,
      status: "not_found",
      message:
        "No city license type matched those words. That does not mean the trade needs no license: the city, county or state may license it under another name.",
      allTypes,
    };
  }
  const rows = await source.rows(
    BUFFALO_LICENSES,
    {
      select: LICENSE_FIELDS,
      // A few issue dates are typed into next year; they would sort first.
      where: `descript in(${types.map(soqlString).join(",")}) and issdttm <= ${soqlString(`${todayIso(now?.())}T23:59:59`)}`,
      order: "issdttm DESC",
      limit: ROWS,
    },
    LicenseRow,
  );
  if (!rows) {
    return { ...unavailable, allTypes: [] };
  }
  const licenses = oncePerLicense(rows)
    .map(licenseRecord)
    .filter(({ names }) => !names.some(optedOut));
  const named = licenses.filter(({ names }) => names.length);
  return {
    asked,
    status: "matched",
    message:
      "The newest licenses the city issued. Each date is the one on the record; a license past its expiry date may have been renewed, because the city does not publish renewals here.",
    types,
    total: listed
      .filter(({ descript }) => descript && types.includes(descript))
      .reduce((sum, row) => sum + row.total, 0),
    namesWithheld: licenses.length - named.length,
    rows: named.slice(0, limit),
    allTypes: [],
  };
}

/** What the City of Buffalo's own records say about an address or a trade. */
export async function readCityRecords(
  query: CityRecordsQuery,
  sources: CityRecordsSources,
): Promise<CityRecords> {
  const source = sourceReader(sources);
  const [address, trade] = await Promise.all([
    query.address
      ? addressRecords(query.address, query.limit, source, sources.optedOut)
      : null,
    query.trade
      ? tradeRecords(query.trade, query.limit, source, sources)
      : null,
  ]);
  return {
    coverage: {
      area: "City of Buffalo",
      sources: await source.report(),
      cityOffice: CITY_OFFICE_URL,
      page: `${PUBLIC_SITE_URL}${CITY_RECORDS_PATH}`,
      license:
        "Public domain (https://www.usa.gov/government-works). The city gives no warranty, and says this data is not its official record.",
      note: "Records as the city published them, not a decision or advice. Approvals leave out denied applications, and nothing here says a business is licensed or a use is allowed today. The city office decides. People's names are left out.",
    },
    address,
    trade,
  };
}
