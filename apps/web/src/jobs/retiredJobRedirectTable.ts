import {
  RetiredJobRedirectTableSchema,
  type RetiredJobRedirectTable,
} from "./retiredJobRedirects";

import tableJson from "@/data/job-redirects.json";

let parsed: RetiredJobRedirectTable | null = null;

/** The committed redirect table, parsed on first use by the middleware. */
export function retiredJobRedirectTable(): RetiredJobRedirectTable {
  parsed ??= RetiredJobRedirectTableSchema.parse(tableJson);
  return parsed;
}
