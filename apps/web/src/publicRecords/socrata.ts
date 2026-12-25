import { z } from "zod";

import { SOCRATA_HOST } from "./sources";

/**
 * Read-only access to a public Socrata dataset: no key, GET only. An app
 * token is optional and only raises the anonymous rate limit; it is sent as
 * a header, never in a URL that could reach a log or a record.
 */
type FetchLike = (
  url: string,
  init: { headers: Headers; signal: AbortSignal },
) => Promise<Pick<Response, "ok" | "status" | "json">>;

export interface SocrataClient {
  rows<Row extends z.ZodType>(
    datasetId: string,
    query: { where: string; order: string },
    row: Row,
  ): Promise<Array<z.output<Row>>>;
  /**
   * One bounded page of named columns, for a read made while someone waits.
   * Columns are always named: a dataset's other columns can hold people's
   * names or whole parcel outlines.
   */
  select<Row extends z.ZodType>(
    datasetId: string,
    query: {
      select: readonly string[];
      where?: string;
      group?: string;
      order: string;
      limit: number;
    },
    row: Row,
  ): Promise<Array<z.output<Row>>>;
  /** When the publisher last changed the rows, or null if it does not say. */
  rowsUpdatedAt(datasetId: string): Promise<string | null>;
}

const PAGE = 5_000;
/** A WNY read is a few hundred rows; this many means the filter broke. */
const MAX_ROWS = 50_000;

const ViewSchema = z.object({ rowsUpdatedAt: z.number().optional() });

export function socrataClient(
  fetcher: FetchLike,
  options: {
    appToken?: string | undefined;
    timeoutMs?: number;
    host?: string;
  } = {},
): SocrataClient {
  const headers = new Headers({ Accept: "application/json" });
  if (options.appToken) {
    headers.set("X-App-Token", options.appToken);
  }
  const host = options.host ?? SOCRATA_HOST;
  const timeoutMs = options.timeoutMs ?? 30_000;
  async function read<Schema extends z.ZodType>(
    url: string,
    schema: Schema,
  ): Promise<z.output<Schema>> {
    const response = await fetcher(url, {
      headers,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      throw new Error(`${url.split("?")[0]} answered ${response.status}`);
    }
    const parsed = schema.safeParse(await response.json());
    if (!parsed.success) {
      throw new Error(`${url.split("?")[0]} returned an unexpected shape`);
    }
    return parsed.data;
  }
  return {
    async rows(datasetId, { where, order }, row) {
      const rows: Array<z.output<typeof row>> = [];
      for (let offset = 0; offset < MAX_ROWS; offset += PAGE) {
        const query = new URLSearchParams({
          $where: where,
          $order: order,
          $limit: String(PAGE),
          $offset: String(offset),
        });
        const page = await read(
          `${host}/resource/${datasetId}.json?${query.toString()}`,
          z.array(row),
        );
        rows.push(...page);
        if (page.length < PAGE) {
          return rows;
        }
      }
      throw new Error(
        `${datasetId} returned over ${MAX_ROWS} rows for ${where}`,
      );
    },
    async select(datasetId, { select, where, group, order, limit }, row) {
      const query = new URLSearchParams({
        $select: select.join(","),
        $order: order,
        $limit: String(limit),
      });
      if (where) {
        query.set("$where", where);
      }
      if (group) {
        query.set("$group", group);
      }
      return read(
        `${host}/resource/${datasetId}.json?${query.toString()}`,
        z.array(row),
      );
    },
    async rowsUpdatedAt(datasetId) {
      const view = await read(
        `${host}/api/views/${datasetId}.json`,
        ViewSchema,
      );
      return view.rowsUpdatedAt === undefined
        ? null
        : new Date(view.rowsUpdatedAt * 1000).toISOString();
    },
  };
}
