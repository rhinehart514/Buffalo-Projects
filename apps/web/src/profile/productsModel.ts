// The team's products at a glance: every project the team can see, grouped by
// where it stands, with what proves it, when it last moved and whose move it
// is. Pure: it reads the rows the profile already composed.

import type { Tone } from "./contracts";
import type { PersonRef } from "./modelShared";
import type { ProjectRow } from "./tableModel";

import {
  PRODUCT_STAGES,
  type ProductStage,
} from "@/projectImport/productState";

export interface ProductLine {
  readonly row: ProjectRow;
  /** A teammate, or null when the project is yours. */
  readonly owner: PersonRef | null;
  /** Whose move it is: "Your move" or a teammate's; empty when it waits on someone outside. */
  readonly who: string;
  /** What the move is; empty when nothing is asked of anyone. */
  readonly text: string;
  readonly tone: Tone;
}

export interface ProductGroup {
  readonly stage: ProductStage;
  readonly word: string;
  readonly lines: readonly ProductLine[];
}

function firstName(person: PersonRef): string {
  return person.name.split(/\s+/)[0] ?? person.name;
}

/** Whose move a project is, from what its row already says. */
function moveOf(row: ProjectRow): Pick<ProductLine, "who" | "text" | "tone"> {
  if (row.owner) {
    // A teammate's project is theirs to act on; the team reads where it stands.
    return { who: `${firstName(row.owner)}’s move`, text: "", tone: "quiet" };
  }
  if (row.needsYou) {
    return { who: "Your move", text: row.next.text, tone: "yours" };
  }
  return row.next.text
    ? { who: "", text: row.next.text, tone: "waiting" }
    : { who: "", text: "", tone: "quiet" };
}

/**
 * The projects the team can see: yours let out as far as the team or wider,
 * and each teammate's. Private stays private. Empty groups are left out.
 */
export function teamProducts(rows: readonly ProjectRow[]): ProductGroup[] {
  const lines = rows.flatMap((row): ProductLine[] => {
    if (!row.projectId && !row.owner) {
      return [];
    }
    const seen =
      row.owner || (row.sharing.level && row.sharing.level !== "private");
    if (!row.product || !seen) {
      return [];
    }
    return [{ row, owner: row.owner, ...moveOf(row) }];
  });
  return PRODUCT_STAGES.flatMap((stage) => {
    const here = lines.filter((line) => line.row.product?.stage === stage);
    const [first] = here;
    return first?.row.product
      ? [
          {
            stage,
            word: first.row.product.word,
            // Whoever is asked something leads; then the longest quiet last.
            lines: [...here].sort(
              (a, b) =>
                Number(b.tone === "yours") - Number(a.tone === "yours") ||
                Number(a.row.product?.quiet) - Number(b.row.product?.quiet),
            ),
          },
        ]
      : [];
  });
}
