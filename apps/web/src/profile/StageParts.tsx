"use client";

import styles from "./Stage.module.css";

import type { ProductStage, ProductState } from "@/projectImport/productState";

/** Idea is quiet, Building is ink, and the three that reached people are good. */
const TONE: Record<ProductStage, "quiet" | "ink" | "good"> = {
  idea: "quiet",
  building: "ink",
  live: "ink",
  used: "ink",
  paid: "good",
};

/** The word with what proves it on the line beneath, for a table cell. */
export function StageCell({ product }: { product: ProductState }) {
  return (
    <span className={styles["cell"]} title={product.line}>
      <span className={styles["cellWord"]}>
        {/* How far along, before the word for it: five steps, the reached ones ink. */}
        <span className={styles["ticks"]} aria-hidden>
          {product.path.map((step) => (
            <span
              key={step.stage}
              className={styles["tick"]}
              data-reached={step.reached ? "" : undefined}
            />
          ))}
        </span>
        <span className={styles["word"]} data-tone={TONE[product.stage]}>
          {product.word}
        </span>
        {product.quiet ? <span className={styles["quiet"]}>quiet</span> : null}
      </span>
      <span className={styles["sub"]} title={product.proof}>
        {product.proof}
      </span>
    </span>
  );
}

/** The word alone, in a line that has no room for its proof: the proof is its title. */
export function StageInline({ product }: { product: ProductState }) {
  return (
    <span
      className={styles["word"]}
      data-tone={TONE[product.stage]}
      title={product.line}
    >
      {product.word}
    </span>
  );
}
