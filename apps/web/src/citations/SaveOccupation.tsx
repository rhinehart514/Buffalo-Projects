"use client";

import { citationKitPath } from "./kit";
import {
  useSavedOccupations,
  type SavedOccupationsState,
} from "./useSavedOccupations";

import { Button, ButtonLink } from "@/components/ui/Button";

export function SaveOccupationContent({
  socCode,
  saved,
}: {
  socCode: string;
  saved: SavedOccupationsState;
}) {
  if (saved.viewer === "checking") {
    return null;
  }
  if (saved.viewer === "signed-out") {
    return (
      <div>
        <ButtonLink
          variant="outline"
          href={`/signin?redirect=${encodeURIComponent(citationKitPath(socCode))}`}
        >
          Sign in to keep it
        </ButtonLink>
        <p className="mt-2 text-[12px] leading-5 text-[var(--bp-text-muted)]">
          Copying needs no account. An account keeps your occupations in one
          place, each with today’s figures.
        </p>
      </div>
    );
  }
  const kept = saved.occupations?.some((entry) => entry.socCode === socCode);
  return (
    <div>
      <Button
        type="button"
        variant="outline"
        disabled={saved.busy || saved.occupations === null}
        onClick={() =>
          void saved.change({ action: kept ? "remove" : "save", socCode })
        }
      >
        {kept ? "Kept in your occupations. Remove" : "Keep this occupation"}
      </Button>
      <p
        role="status"
        className="mt-2 text-[12px] leading-5 text-[var(--bp-text-muted)]"
      >
        {saved.error ?? ""}
      </p>
    </div>
  );
}

/** Keeps one occupation on the signed-in person's account. */
export function SaveOccupation({ socCode }: { socCode: string }) {
  return (
    <SaveOccupationContent socCode={socCode} saved={useSavedOccupations()} />
  );
}
