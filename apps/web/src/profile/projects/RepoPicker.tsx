"use client";

import { useState } from "react";

import { shortAgo } from "./frame";
import styles from "./RepoPicker.module.css";

import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import type { RepoCandidate } from "@/projectRecord/store";

/** How many repositories show before "Show all". */
export const SHOWN = 20;

/** "Add 7 projects", "Add 1 project", "Add projects" with none ticked. */
export function addLabel(count: number): string {
  return count === 0
    ? "Add projects"
    : `Add ${count} ${count === 1 ? "project" : "projects"}`;
}

/** What a repository showed lately, in a line. */
function activity(repo: RepoCandidate): string {
  const commits = repo.commits30d
    ? `${repo.commits30d} ${repo.commits30d === 1 ? "commit" : "commits"} this month`
    : repo.commits30d === 0
      ? "Quiet this month"
      : null;
  const when = repo.pushedAt ? shortAgo(repo.pushedAt) : null;
  const pushed = when
    ? /\d[mhd]$/u.test(when)
      ? `pushed ${when} ago`
      : `pushed ${when}`
    : null;
  return [commits, pushed].filter(Boolean).join(" · ");
}

export interface Adding {
  readonly done: number;
  readonly of: number;
}

/**
 * Your GitHub repositories as one list to tick, busiest first, and one
 * button that makes a private project of each ticked one. On a first
 * sitting every repository shown starts ticked: you untick what isn't
 * yours, the reverse of importing one at a time. Only what is shown is
 * ever ticked by default, so nothing you didn't see is added.
 */
export function RepoPicker({
  candidates,
  startTicked,
  adding,
  onAdd,
}: {
  candidates: readonly RepoCandidate[];
  /** A first sitting: every shown repository starts ticked. */
  startTicked: boolean;
  /** How far the add has got, while it runs. */
  adding: Adding | null;
  onAdd: (fullNames: readonly string[]) => void;
}) {
  const [all, setAll] = useState(candidates.length <= SHOWN);
  const shown = all ? candidates : candidates.slice(0, SHOWN);
  const [ticked, setTicked] = useState<ReadonlySet<string>>(
    () => new Set(startTicked ? shown.map((repo) => repo.fullName) : []),
  );
  const busy = adding !== null;
  // A repository already added leaves the list; it is never counted.
  const chosen = shown
    .map((repo) => repo.fullName)
    .filter((name) => ticked.has(name));

  const tick = (fullName: string, on: boolean) =>
    setTicked((now) => {
      const next = new Set(now);
      if (on) {
        next.add(fullName);
      } else {
        next.delete(fullName);
      }
      return next;
    });

  const everyShown = chosen.length === shown.length;
  return (
    <div className={styles["picker"]}>
      <div className={styles["all"]}>
        <Checkbox
          label={
            everyShown
              ? `All ${shown.length} ticked`
              : `${chosen.length} of ${shown.length} ticked`
          }
          checked={everyShown && shown.length > 0}
          indeterminate={!everyShown && chosen.length > 0}
          disabled={busy}
          onCheckedChange={(on) =>
            setTicked(new Set(on ? shown.map((repo) => repo.fullName) : []))
          }
        />
      </div>
      <ul className={styles["repos"]} aria-label="Your repositories">
        {shown.map((repo) => (
          <li key={repo.fullName}>
            <Checkbox
              label={repo.name}
              description={activity(repo) || repo.fullName}
              checked={ticked.has(repo.fullName)}
              disabled={busy}
              onCheckedChange={(on) => tick(repo.fullName, on)}
            />
          </li>
        ))}
      </ul>
      {all ? null : (
        <Button
          variant="link"
          size="xs"
          className={styles["more"]}
          disabled={busy}
          onClick={() => {
            setAll(true);
            if (startTicked) {
              // What just came into view starts the way the rest did.
              setTicked(
                (now) =>
                  new Set([
                    ...now,
                    ...candidates.slice(SHOWN).map((repo) => repo.fullName),
                  ]),
              );
            }
          }}
        >
          Show all {candidates.length}
        </Button>
      )}
      <div className={styles["act"]}>
        <Button
          disabled={chosen.length === 0 || busy}
          status={busy ? "pending" : "idle"}
          onClick={() => onAdd(chosen)}
        >
          {adding
            ? `Reading ${Math.min(adding.done + 1, adding.of)} of ${adding.of}`
            : addLabel(chosen.length)}
        </Button>
        <p className={styles["quiet"]}>
          Each one private to you until you share it.
        </p>
      </div>
    </div>
  );
}
