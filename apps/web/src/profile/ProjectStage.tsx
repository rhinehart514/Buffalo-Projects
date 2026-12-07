"use client";

import type { ReactNode } from "react";

import stage from "./ProjectStage.module.css";

import type { ProductStage, ProductState } from "@/projectImport/productState";

/**
 * What moves a project on to each step, in words anyone can act on. The
 * product's own rules (projectImport/productState) decide; this only says
 * them plainly.
 */
export const MOVES_ON: Record<ProductStage, string> = {
  idea: "It starts here once it has a name.",
  building: "Its address, a picture or its code on GitHub moves it on.",
  live: "An address that opens a working page moves it on.",
  used: "Someone opening it moves it on.",
  paid: "Money in, through a connected account, moves it on.",
};

/** What moves it on, or that every step is reached. */
export function nextWords(product: ProductState): string {
  return product.next ? MOVES_ON[product.next.stage] : "Every step reached.";
}

/**
 * Where a project is on its five steps, in one line: the steps as a short
 * bar filled up to the step it is on, its word and what its evidence says,
 * then what moves it on, quieter, on the same line where it fits. Anything
 * passed as `activity` (its commits by day) sits at the line's far end.
 */
export function ProjectStage({
  product,
  activity,
}: {
  product: ProductState;
  activity?: ReactNode;
}) {
  const at = product.path.findIndex((step) => step.stage === product.stage);
  return (
    <p className={stage["stage"]}>
      <span
        role="img"
        className={stage["steps"]}
        aria-label={`${product.word}, step ${at + 1} of ${product.path.length}: ${product.path
          .map((step) => step.word)
          .join(", ")}`}
      >
        {product.path.map((step, index) => (
          <span
            key={step.stage}
            data-state={
              index === at ? "here" : step.reached ? "reached" : "ahead"
            }
          />
        ))}
      </span>
      <span className={stage["word"]}>
        {product.proof ? `${product.word} · ${product.proof}.` : product.word}
      </span>
      <span className={stage["next"]}>{nextWords(product)}</span>
      {activity ? <span className={stage["activity"]}>{activity}</span> : null}
    </p>
  );
}
