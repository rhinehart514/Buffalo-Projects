import { z } from "zod";

import { isWnyLocationText } from "../geography";
import type { RawJobPosting } from "../types";

import {
  buildSource,
  collectorFailure,
  collectorResult,
  recordValue,
  arrayValue,
  boundedInteger,
} from "./http";
import type { CollectorSourceOptions } from "./types";

import type { CollectorFailure } from "@/lib/http/collectionFailure";
import {
  CollectorError,
  fetchJsonWithStatus,
  hostPolicyForUrl,
} from "@/lib/http/collectionTransport";
import type { CollectorFetchOptions } from "@/lib/http/collectionTypes";

/** Standalone until the parent wires the shared config union and dispatch. */
export interface OracleCollectorConfig extends CollectorSourceOptions {
  host: string;
  siteNumber: string;
  /** Explicit source location facet; never an unbounded national query. */
  selectedLocationsFacet: string;
  pageSize?: number;
  maxPages?: number;
  fetchDetails?: boolean;
}
type Row = {
  Id: string | number;
  Title: string;
  PrimaryLocation?: string;
  secondaryLocations?: { Name: string }[];
  PostedDate?: string;
  ExternalDescriptionStr?: string;
};
function validRow(row: unknown): row is Row {
  const r = row as Row | null;
  return (
    !!r &&
    (typeof r.Id === "string" || typeof r.Id === "number") &&
    !!String(r.Id) &&
    typeof r.Title === "string"
  );
}
export function oracleLocations(row: Row): string[] {
  return [
    row.PrimaryLocation,
    ...(row.secondaryLocations ?? []).map((x) => x.Name),
  ].filter((x): x is string => typeof x === "string");
}
export async function collectOracleJobsResult(
  config: OracleCollectorConfig,
  options: CollectorFetchOptions = {},
) {
  if (
    !/^[a-z0-9.-]+\.oraclecloud\.com$/i.test(config.host) ||
    !/^[\w-]+$/.test(config.siteNumber) ||
    !/^\d+$/.test(config.selectedLocationsFacet)
  ) {
    throw new Error("Invalid Oracle tenant/site/location facet");
  }
  const origin = `https://${config.host}`;
  const base = `${origin}/hcmRestApi/resources/latest`;
  const source = buildSource(
    config,
    `oracle:${config.host}:${config.siteNumber}`,
    `${origin}/hcmUI/CandidateExperience/en/sites/${config.siteNumber}`,
    "Oracle Recruiting Cloud",
  );
  const size = boundedInteger(config.pageSize, 200, 200);
  const maxPages = boundedInteger(config.maxPages, 20, 50);
  const jobs: RawJobPosting[] = [],
    failures: CollectorFailure[] = [],
    details: CollectorFailure[] = [];
  const seen = new Set<string>();
  let pages = 0,
    offset = 0,
    total: number | null = null,
    status: number | null = null,
    excluded = 0;
  const get = async (url: string) =>
    fetchJsonWithStatus<unknown>(url, {
      ...options,
      ...hostPolicyForUrl(url),
      headers: { Accept: "application/json", ...options.headers },
    });
  while (pages < maxPages) {
    const url = `${base}/recruitingCEJobRequisitions?${new URLSearchParams({ onlyData: "true", expand: "requisitionList.secondaryLocations", finder: `findReqs;siteNumber=${config.siteNumber},selectedLocationsFacet=${config.selectedLocationsFacet},limit=${size},offset=${offset}` })}`;
    try {
      const response = await get(url);
      status = response.status;
      pages++;
      const envelope = recordValue(
        arrayValue(recordValue(response.data)?.["items"])[0],
      );
      const parsed = z
        .object({
          TotalJobsCount: z.number().int().nonnegative(),
          requisitionList: z.array(z.unknown()),
        })
        .safeParse(envelope);
      if (!parsed.success) {
        throw new CollectorError(
          "Oracle omitted valid total/list",
          "invalid_response",
        );
      }
      const rows = parsed.data.requisitionList;
      const reportedTotal = parsed.data.TotalJobsCount;
      if (total !== null && total !== reportedTotal) {
        throw new CollectorError(
          "Oracle total changed during pagination; recheck inventory",
          "invalid_response",
        );
      }
      total = reportedTotal;
      if (rows.length > size || (rows.length === 0 && offset < total)) {
        throw new CollectorError(
          "Oracle pagination made no progress or exceeded requested size",
          "invalid_response",
        );
      }
      for (const row of rows) {
        if (!validRow(row)) {
          throw new CollectorError(
            "Oracle listing omitted identity/title",
            "invalid_response",
          );
        }
        const id = String(row.Id);
        if (seen.has(id)) {
          throw new CollectorError(
            "Oracle repeated identity across pagination",
            "invalid_response",
          );
        }
        seen.add(id);
        const locations = oracleLocations(row);
        if (
          !locations.some(
            (x) => /,\s*(NY|New York)\b/i.test(x) && isWnyLocationText(x),
          )
        ) {
          excluded++;
          continue;
        }
        const jobUrl = `${origin}/hcmUI/CandidateExperience/en/sites/${config.siteNumber}/job/${encodeURIComponent(id)}`;
        let description: string | null = null;
        if (config.fetchDetails !== false) {
          const detailUrl = `${base}/recruitingCEJobRequisitionDetails?${new URLSearchParams({ onlyData: "true", finder: `ById;Id="${id}",siteNumber=${config.siteNumber}` })}`;
          try {
            const detailResponse = await get(detailUrl);
            const parsedDetail = z
              .object({
                items: z
                  .array(
                    z.object({
                      Id: z.union([z.string(), z.number()]).nullish(),
                      ExternalDescriptionStr: z.string(),
                    }),
                  )
                  .min(1),
              })
              .safeParse(detailResponse.data);
            if (!parsedDetail.success) {
              throw new CollectorError(
                "Oracle detail missing description or mismatched identity",
                "invalid_response",
              );
            }
            const detail = parsedDetail.data.items[0];
            if (!detail || (detail.Id != null && String(detail.Id) !== id)) {
              throw new CollectorError(
                "Oracle detail missing description or mismatched identity",
                "invalid_response",
              );
            }
            description = detail.ExternalDescriptionStr;
          } catch (error) {
            details.push(collectorFailure(error, "detail", detailUrl, id));
          }
        }
        jobs.push({
          source,
          externalId: id,
          title: row.Title,
          employer: source.organization,
          url: jobUrl,
          applicationUrl: jobUrl,
          location: locations.join("; "),
          description,
          postedAt: row.PostedDate ?? null,
        });
      }
      offset += rows.length;
      if (offset >= total) {
        break;
      }
      if (rows.length < size) {
        throw new CollectorError(
          "Oracle short page before reported total",
          "invalid_response",
        );
      }
    } catch (error) {
      failures.push(collectorFailure(error, "listing", url));
      break;
    }
  }
  const truncated = total !== null && offset < total;
  if (truncated && !failures.length) {
    failures.push(
      collectorFailure(
        new CollectorError(
          `Oracle read ${offset} of ${total}; page budget exhausted`,
          "truncated",
        ),
        "listing",
        base,
      ),
    );
  }
  const result = collectorResult(
    jobs,
    pages,
    status,
    details,
    failures,
    truncated,
  );
  result.evidence = {
    sourceTotal: total,
    outOfScopeCount: excluded,
    notes: [
      "Source-stated descriptions preserved; structured salary intentionally absent. Oracle internal-use candidate interface; quarantined pending access and redistribution review.",
    ],
  };
  return result;
}
