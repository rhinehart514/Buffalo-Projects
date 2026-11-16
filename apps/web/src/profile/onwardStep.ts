// What would move a project a step on, when nothing else is waiting on it.
// Shared by the Projects table's Next cell and the home's project rows, so
// both say the same thing. Pure.

import type { ProjectRow } from "./tableModel";

export interface OnwardStep {
  readonly text: string;
  /** What taking the step does, in a few quiet words. */
  readonly meta?: string | undefined;
  /** True when the step is sending it; otherwise it is done on the project. */
  readonly send: boolean;
}

export function onwardStep(
  row: Pick<ProjectRow, "projectId" | "owner" | "product">,
): OnwardStep | null {
  const product = row.product;
  if (!row.projectId || row.owner || !product?.next) {
    return null;
  }
  if (product.stage === "live" || product.stage === "used") {
    return {
      text: "Send it to someone",
      meta:
        product.stage === "live"
          ? "Moves to Used when they open it"
          : undefined,
      send: true,
    };
  }
  return {
    text:
      product.stage === "idea"
        ? "Add an address or a picture"
        : "Add a working link",
    meta: `Moves to ${product.next.word}`,
    send: false,
  };
}
