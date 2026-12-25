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
import { Tooltip } from "@/components/ui/Tooltip";
import { BellSimple } from "@/icons";
import type { PublicMapLayer } from "@/search/types";

export function SaveSearchButtonContent({
  query,
  layers,
  worded = false,
  ...dependencies
}: {
  query: string;
  layers: readonly PublicMapLayer[];
  /** Says "Save this search" beside the bell, for a list's filter row. */
  worded?: boolean;
} & SaveSearchDependencies) {
  const { outcome, save } = useSaveSearchState(query, layers, dependencies);
  const label = saveSearchLabel(outcome);
  if (dependencies.signedOut) {
    // Account outcomes never apply to a visitor; the bell only opens the form.
    const idle = "Email me new matches";
    return (
      <Popover.Root>
        <Tooltip label={idle}>
          <Popover.Trigger
            render={
              <Button
                type="button"
                variant={worded ? "outline" : "ghost"}
                size={worded ? "sm" : "icon"}
                aria-label={worded ? undefined : idle}
              />
            }
          >
            <BellSimple aria-hidden />
            {worded ? "Save this search" : null}
          </Popover.Trigger>
        </Tooltip>
        <Popover.Content
          align="end"
          className="flex w-80 max-w-[calc(100vw-32px)] flex-col gap-2 p-4"
        >
          <Popover.Title className="text-body font-medium">
            Email me new matches
          </Popover.Title>
          <Popover.Description className="text-meta text-ink-2">
            {`New jobs and events for “${query.trim()}”, sent to your inbox.`}
          </Popover.Description>
          <EmailAlertForm query={query} layers={layers} />
        </Popover.Content>
      </Popover.Root>
    );
  }
  return (
    <>
      <Tooltip label={label}>
        <Button
          type="button"
          variant={worded ? "outline" : "ghost"}
          size={worded ? "sm" : "icon"}
          onClick={() => void save({ toasts: true })}
          disabled={outcome.status === "saving" || outcome.status === "saved"}
          aria-label={worded ? undefined : label}
        >
          <BellSimple
            aria-hidden
            weight={outcome.status === "saved" ? "fill" : "regular"}
          />
          {worded
            ? outcome.status === "saved"
              ? "Search saved"
              : "Save this search"
            : null}
        </Button>
      </Tooltip>
      <span role="status" className="sr-only">
        {outcome.status === "idle" ? "" : label}
      </span>
    </>
  );
}

export function SaveSearchButton({
  query,
  layers,
  worded = false,
}: {
  query: string;
  layers: readonly PublicMapLayer[];
  worded?: boolean;
}) {
  return (
    <SaveSearchButtonContent
      query={query}
      layers={layers}
      worded={worded}
      {...useSaveSearchDependencies()}
    />
  );
}
