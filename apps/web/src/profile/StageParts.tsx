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

/**
 * The five steps as one short line. Reached steps are ink, the next is named
 * with what would prove it, and the rest wait.
 */
export function StagePath({ product }: { product: ProductState }) {
  return (
    <div className={styles["path"]}>
      <ol
        className={styles["steps"]}
        aria-label={`${product.line}. ${product.next?.line ?? "Every step reached."}`}
      >
        {product.path.map((step) => (
          <li
            key={step.stage}
            className={styles["step"]}
            data-state={
              step.stage === product.stage
                ? "here"
                : step.reached
                  ? "reached"
                  : step.stage === product.next?.stage
                    ? "next"
                    : "ahead"
            }
            aria-current={step.stage === product.stage ? "step" : undefined}
          >
            <span aria-hidden className={styles["bar"]} />
            <span>{step.word}</span>
          </li>
        ))}
      </ol>
      {product.next ? (
        <span className={styles["nextLine"]}>{product.next.line}</span>
      ) : null}
    </div>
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
