"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";

import { builderViewHref, type BuilderView } from "./views";

import { SegmentedControl } from "@/components/ui/SegmentedControl";

const VIEWS = [
  { value: "builders", label: "Builders" },
  { value: "asks", label: "Open asks" },
] as const satisfies readonly { value: BuilderView; label: string }[];

/** Builders or their open asks: one list at a time, kept in the address. */
export function BuilderViews({
  view,
  className,
}: {
  view: BuilderView;
  className?: string;
}) {
  const router = useRouter();
  const [shown, show] = useOptimistic(view);
  const [, startTransition] = useTransition();
  return (
    <SegmentedControl
      label="Show"
      className={className}
      options={VIEWS}
      value={shown}
      onValueChange={(next) =>
        startTransition(() => {
          show(next);
          router.push(builderViewHref(next));
        })
      }
    />
  );
}
