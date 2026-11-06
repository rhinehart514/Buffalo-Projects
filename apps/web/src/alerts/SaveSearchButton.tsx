"use client";

import { EmailAlertForm } from "./EmailAlertForm";
import { useSaveSearchDependencies } from "./saveSearchClient";
import {
  useSaveSearchState,
  saveSearchLabel,
  type SaveSearchDependencies,
} from "./saveSearchState";

import { Button } from "@/components/ui/Button";
import { Popover } from "@/components/ui/Popover";
import { BellSimple } from "@/icons";
import type { PublicMapLayer } from "@/map/types";

export function SaveSearchButtonContent({
  query,
  layers,
  ...dependencies
}: {
  query: string;
  layers: readonly PublicMapLayer[];
} & SaveSearchDependencies) {
  const { outcome, save } = useSaveSearchState(query, layers, dependencies);
  const label = saveSearchLabel(outcome);
  if (dependencies.signedOut) {
    // Account outcomes never apply to a visitor; the bell only opens the form.
    const idle = saveSearchLabel({ status: "idle" });
    return (
      <Popover.Root>
        <Popover.Trigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={idle}
              title={idle}
            />
          }
        >
          <BellSimple aria-hidden />
        </Popover.Trigger>
        <Popover.Content
          align="end"
          className="flex w-80 max-w-[calc(100vw-32px)] flex-col gap-2 p-4"
        >
          <Popover.Title className="text-sm font-semibold">
            Email me new matches
          </Popover.Title>
          <Popover.Description className="text-xs text-foreground-secondary">
            {`New jobs and events for “${query.trim()}”, sent to your inbox.`}
          </Popover.Description>
          <EmailAlertForm
            query={query}
            layers={layers}
            onSignIn={() => void save({ toasts: true })}
          />
        </Popover.Content>
      </Popover.Root>
    );
  }
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => void save({ toasts: true })}
        disabled={outcome.status === "saving" || outcome.status === "saved"}
        aria-label={label}
        title={label}
      >
        <BellSimple
          aria-hidden
          weight={outcome.status === "saved" ? "fill" : "regular"}
        />
      </Button>
      <span role="status" className="sr-only">
        {outcome.status === "idle" ? "" : label}
      </span>
    </>
  );
}

/** The search box's bell: saves its words as an alert. */
export function SaveSearchButton({
  query,
  layers,
}: {
  query: string;
  layers: readonly PublicMapLayer[];
}) {
  return (
    <SaveSearchButtonContent
      query={query}
      layers={layers}
      {...useSaveSearchDependencies()}
    />
  );
}
