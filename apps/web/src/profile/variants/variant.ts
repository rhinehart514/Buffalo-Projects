"use client";

// HARNESS: which board structure ?__variant= asks for. Kept apart from
// BoardVariants so the board itself loads only while a variant is set.

import { useSearchParams } from "next/navigation";

export const GROUPS = [
  {
    id: "density",
    heading: "Ledger density",
    variants: [
      { id: "tight", label: "Tight" },
      { id: "owed", label: "Owed" },
      { id: "full", label: "Full" },
    ],
  },
  {
    id: "structure",
    heading: "Round 1: structure",
    variants: [
      { id: "ledger", label: "Ledger" },
      { id: "path", label: "Path" },
      { id: "shelf", label: "Shelf" },
    ],
  },
] as const;

export type VariantId = (typeof GROUPS)[number]["variants"][number]["id"];
export const ORDER: readonly VariantId[] = GROUPS.flatMap((group) =>
  group.variants.map((variant) => variant.id),
);

export function isVariant(value: string | null): value is VariantId {
  return ORDER.some((id) => id === value);
}

export function useBoardVariant(): VariantId | null {
  const value = useSearchParams().get("__variant");
  return isVariant(value) ? value : null;
}
