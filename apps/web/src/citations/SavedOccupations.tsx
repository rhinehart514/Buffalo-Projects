"use client";

import { CITATION_KIT_PATH } from "./kit";
import {
  useSavedOccupations,
  type SavedOccupationsState,
} from "./useSavedOccupations";

import { CopyButton } from "@/components/common/CopyButton";
import { Link } from "@/components/common/Link";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import { formatBuffaloDate } from "@/time/buffaloDate";

const muted = "text-control leading-body text-ink-2";

export function SavedOccupationsContent({
  saved,
}: {
  saved: SavedOccupationsState;
}) {
  if (saved.viewer === "checking") {
    return null;
  }
  if (saved.viewer === "signed-out") {
    return (
      <p className={muted}>
        <Link
          className="underline underline-offset-4"
          href={`/signin?redirect=${encodeURIComponent(CITATION_KIT_PATH)}`}
        >
          Sign in
        </Link>{" "}
        to keep the occupations you write about. Each one comes back with
        today’s figures.
      </p>
    );
  }
  if (saved.error && saved.occupations === null) {
    return (
      <p role="alert" className={muted}>
        {saved.error}
      </p>
    );
  }
  if (saved.occupations === null) {
    return <p className={muted}>Loading your occupations.</p>;
  }
  if (saved.occupations.length === 0) {
    return (
      <p className={muted}>
        Nothing kept yet. Open an occupation below and keep it to see it here
        with current figures every time you come back.
      </p>
    );
  }
  return (
    <>
      <ul className="space-y-8">
        {saved.occupations.map((occupation) => (
          <li key={occupation.socCode}>
            <h3 className="text-body font-medium text-ink">
              <Link
                className="underline-offset-4 hover:underline"
                href={occupation.path}
              >
                {occupation.title}
              </Link>{" "}
              <span className="font-normal text-ink-2">
                · as of {formatBuffaloDate(occupation.asOf)}
              </span>
            </h3>
            <p className="mt-2 text-body leading-body text-ink">
              {occupation.paragraph}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <CopyButton
                text={occupation.text}
                label="Copy paragraph and sources"
                variant="outline"
                size="sm"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={saved.busy}
                onClick={() =>
                  void saved.change({
                    action: "remove",
                    socCode: occupation.socCode,
                  })
                }
              >
                Remove
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <p role="status" className={cn("mt-3", muted)}>
        {saved.error ?? ""}
      </p>
    </>
  );
}

/** The signed-in person's kept occupations, each with today's paragraph. */
export function SavedOccupations() {
  return <SavedOccupationsContent saved={useSavedOccupations()} />;
}
