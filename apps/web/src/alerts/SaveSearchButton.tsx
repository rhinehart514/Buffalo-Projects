"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { alertsRequest } from "./client";
import { MANAGE_ALERTS_PATH, MAX_SAVED_SEARCHES } from "./contracts";
import { EmailAlertForm } from "./EmailAlertForm";
import {
  useSaveSearchState,
  type SaveSearchOutcome,
  type SaveSearchDependencies,
} from "./saveSearchState";
import { sendVerificationEmail } from "./sendVerificationEmail";

import { Button } from "@/components/ui/Button";
import { Popover } from "@/components/ui/Popover";
import { BellSimple } from "@/icons";
import type { PublicMapLayer } from "@/map/types";
import { useAuthStore } from "@/stores/authStore";

/** The signed-in person, the router, and toasts for the live map. */
export function useSaveSearchDependencies(): SaveSearchDependencies {
  const viewer = useAuthStore((state) =>
    state.initialized && !state.loading ? state.user : null,
  );
  const signedOut = useAuthStore(
    (state) => state.initialized && !state.loading && !state.user,
  );
  const router = useRouter();
  const manage = {
    label: "Manage",
    onClick: () => router.push(MANAGE_ALERTS_PATH),
  };
  return {
    viewer,
    signedOut,
    returnPath: () => `${window.location.pathname}${window.location.search}`,
    navigate: (path) => router.push(path),
    request: alertsRequest,
    announce: (outcome) => {
      if (outcome.status === "error") {
        toast.error(
          saveSearchLabel(outcome),
          outcome.full ? { action: manage } : {},
        );
      } else if (outcome.status === "saved" && outcome.verified) {
        toast.success("Search saved", {
          description: "New matches arrive by email.",
          action: manage,
        });
      } else if (outcome.status === "saved") {
        toast.success("Search saved", {
          description:
            "Alert emails only go to a verified address. Verify yours to receive them.",
          action: {
            label: "Send verification email",
            onClick: () =>
              void sendVerificationEmail().then(
                () => toast.success("Verification email sent."),
                () => toast.error("Could not send the verification email."),
              ),
          },
        });
      }
    },
  };
}

export function saveSearchLabel(outcome: SaveSearchOutcome) {
  switch (outcome.status) {
    case "idle":
      return "Get email alerts for this search";
    case "saving":
      return "Saving this search…";
    case "saved":
      return "Search saved. Manage alerts in Settings.";
    case "error":
      return outcome.full
        ? `You have ${MAX_SAVED_SEARCHES} saved searches. Remove one in Settings to add another.`
        : outcome.message;
  }
}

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
