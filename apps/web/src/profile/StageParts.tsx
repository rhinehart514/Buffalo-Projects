"use client";

import { useId } from "react";

import styles from "./Stage.module.css";

import type { ProductStage, ProductState } from "@/projectImport/productState";

/** Idea is quiet, Building is ink, and the three that reached people are good. */
const TONE: Record<ProductStage, "quiet" | "ink" | "good"> = {
  idea: "quiet",
  building: "ink",
  live: "good",
  used: "good",
  paid: "good",
};

/**
 * A project's state as its coloured word. What proves it opens on hover and
 * on focus, so the word is never taken on trust; "quiet" trails it when
 * nothing has moved in a month.
 */
export function StageWord({
  product,
  size = "body",
}: {
  product: ProductState;
  size?: "body" | "title";
}) {
  const id = useId();
  return (
    <span
      className={styles["stage"]}
      data-size={size}
      // The word is read with its proof, so a screen reader hears both.
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- focus is how the proof opens without a pointer
      tabIndex={0}
      aria-describedby={id}
    >
      <span className={styles["word"]} data-tone={TONE[product.stage]}>
        {product.word}
      </span>
      {product.quiet ? <span className={styles["quiet"]}>quiet</span> : null}
      <span id={id} role="tooltip" className={styles["proof"]}>
        {product.proof}
        <span>last moved {product.last}</span>
      </span>
    </span>
  );
}

/** The word with what proves it on the line beneath, for a table cell. */
export function StageCell({ product }: { product: ProductState }) {
  return (
    <span className={styles["cell"]} title={product.line}>
      <span className={styles["cellWord"]}>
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

/** What the project page says about where the product stands: the word, then the path. */
export function StageBlock({ product }: { product: ProductState }) {
  return (
    <section className={styles["block"]} aria-label="Where it stands">
      <StageWord product={product} size="title" />
      <StagePath product={product} />
    </section>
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
