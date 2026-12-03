// The Projects workspace's list: which rows it holds, and which project /app
// opens when none is named. Pure: rows come in, answers go out.

import type { ProjectRow } from "./tableModel";

import type { ProductStage } from "@/projectImport/productState";

/** Rows with a page of their own: yours, a teammate's, or one you co-own. */
export function listRows(rows: readonly ProjectRow[]): ProjectRow[] {
  return rows.filter((row) => Boolean(row.projectId || row.coOwnerOf));
}

/** The Stages that reached past the builder: their dot is filled. */
const REACHED: ReadonlySet<ProductStage> = new Set(["live", "used", "paid"]);

export function stageReached(row: Pick<ProjectRow, "product">): boolean {
  return row.product !== null && REACHED.has(row.product.stage);
}

function movedAt(row: ProjectRow): number {
  const at = row.product?.lastAt;
  return at ? Date.parse(at) : Number.NEGATIVE_INFINITY;
}

/**
 * The project /app opens beside the list: the one of your own that moved
 * last, else the first in the list. Null when there is nothing to open.
 */
export function latestProject(rows: readonly ProjectRow[]): ProjectRow | null {
  const open = listRows(rows);
  const own = open.filter((row) => row.owner === null);
  const pool = own.length > 0 ? own : open;
  let best: ProjectRow | null = null;
  for (const row of pool) {
    if (best === null || movedAt(row) > movedAt(best)) {
      best = row;
    }
  }
  return best;
}
