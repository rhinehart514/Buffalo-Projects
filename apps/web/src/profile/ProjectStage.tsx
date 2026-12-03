"use client";

import stage from "./ProjectStage.module.css";

import type { ProductStage, ProductState } from "@/projectImport/productState";

/**
 * What moves a project on to each step, in words anyone can act on. The
 * product's own rules (projectImport/productState) decide; this only says
 * them plainly.
 */
export const MOVES_ON: Record<ProductStage, string> = {
  idea: "It starts here once it has a name.",
  building:
    "Moves to Building once it has an address, a picture of it, or code on GitHub.",
  live: "Moves to Live once its address opens a working page.",
  used: "Moves to Used when someone opens it.",
  paid: "Moves to Paid when a connected account shows money coming in.",
};

/** The sentence under the steps: what moves it on, or that every step is reached. */
export function nextWords(product: ProductState): string {
  return product.next ? MOVES_ON[product.next.stage] : "Every step reached.";
}

/**
 * Where a project is on its five steps, read in one glance: the steps as
 * one bar filled up to the step it is on, that step's name in ink, what its
 * evidence says ("answered today"), and the one line that says what moves it
 * to the next.
 */
export function ProjectStage({ product }: { product: ProductState }) {
  const at = product.path.findIndex((step) => step.stage === product.stage);
  return (
    <div className={stage["stage"]}>
      <ol
        className={stage["steps"]}
        aria-label={`${product.word}, step ${at + 1} of ${product.path.length}`}
      >
        {product.path.map((step, index) => (
          <li
            key={step.stage}
            data-state={
              index === at ? "here" : step.reached ? "reached" : "ahead"
            }
            aria-current={index === at ? "step" : undefined}
          >
            <span aria-hidden className={stage["bar"]} />
            <span>{step.word}</span>
          </li>
        ))}
      </ol>
      {product.proof ? <p className={stage["proof"]}>{product.proof}</p> : null}
      <p className={stage["next"]}>{nextWords(product)}</p>
    </div>
  );
}
