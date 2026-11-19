"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { waitlistClient } from "../client";
import type {
  AdminWaitlistResponse,
  AdminWaitlistRow,
  PriorSeedPreview,
  PriorSeedResult,
  WaitlistSource,
} from "../contracts";

import styles from "./AdminWaitlist.module.css";

import { Sheet, sheet } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { FilterToggleGroup } from "@/components/ui/Filter";
import { Input } from "@/components/ui/Input";
import { Toggle } from "@/components/ui/toggle";
import { cn } from "@/lib/utils";
import instrument from "@/profile/Instrument.module.css";

/** What the view calls. `waitlistClient.admin` in the app; a stand-in in tests. */
export interface AdminWaitlistClient {
  list: () => Promise<AdminWaitlistResponse>;
  act: (
    action: "admit" | "undo",
    ids: readonly string[],
  ) => Promise<{ changed: string[]; skipped: string[] }>;
  previewPrior: () => Promise<PriorSeedPreview>;
  seedPrior: () => Promise<PriorSeedResult>;
}

type Filter = "everyone" | "project" | "fresh" | "organization";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "everyone", label: "Everyone" },
  { key: "project", label: "Has a project" },
  { key: "fresh", label: "Nothing yet" },
  { key: "organization", label: "With an organization" },
];

const SOURCE_WORDS: Record<WaitlistSource, string> = {
  film: "Came from the film",
  "shared-link": "Came from a shared link",
  direct: "Came to the site",
  "early-access": "Asked for early access",
  "existing-account": "Had an account",
};

function day(iso: string | null): string {
  if (!iso) {
    return "";
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString(
    "en-US",
    sameYear
      ? { month: "short", day: "numeric" }
      : { month: "short", day: "numeric", year: "numeric" },
  );
}

function people(count: number): string {
  return count === 1 ? "1 person" : `${count} people`;
}

/** "a@x.com", "a@x.com and b@y.com", "a@x.com, b@y.com and 3 more". */
function names(emails: readonly string[]): string {
  if (emails.length <= 2) {
    return emails.join(" and ");
  }
  if (emails.length === 3) {
    return `${emails[0]}, ${emails[1]} and ${emails[2]}`;
  }
  return `${emails[0]}, ${emails[1]} and ${emails.length - 2} more`;
}

function linkText(link: string): string {
  return link.replace(/^https?:\/\//u, "").replace(/\/$/u, "");
}

function matches(row: AdminWaitlistRow, filter: Filter, query: string) {
  if (query && !row.email.includes(query)) {
    return false;
  }
  switch (filter) {
    case "project":
      return row.hasProject;
    case "fresh":
      return row.startingFresh;
    case "organization":
      return row.organization !== null;
    default:
      return true;
  }
}

interface Batch {
  readonly ids: readonly string[];
  readonly emails: readonly string[];
}

/**
 * The owner's view of the line: who is waiting, in order, with what they said
 * they are making and whether they have put a project up, and the people let
 * in from it. The owner lets people in by hand, one or several at a time, and
 * can take any admission back. Nothing here ranks or scores anyone beyond the
 * line's own order, and nothing here emails anyone.
 */
export function AdminWaitlist({
  client = waitlistClient.admin,
}: {
  client?: AdminWaitlistClient;
}) {
  const [data, setData] = useState<AdminWaitlistResponse | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("everyone");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const [lastBatch, setLastBatch] = useState<Batch | null>(null);
  const [prior, setPrior] = useState<PriorSeedPreview | null>(null);
  const [priorBusy, setPriorBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const next = await client.list();
      setData(next);
      setFailed(null);
      const waiting = new Set(next.line.map((row) => row.id));
      setSelected((current) => {
        const kept = [...current].filter((id) => waiting.has(id));
        return kept.length === current.size ? current : new Set(kept);
      });
    } catch (problem) {
      setFailed(
        (problem instanceof Error && problem.message) ||
          "The line could not be read.",
      );
    }
  }, [client]);

  useEffect(() => {
    void load();
  }, [load]);

  const needle = query.trim().toLowerCase();
  const shown = useMemo(
    () => (data?.line ?? []).filter((row) => matches(row, filter, needle)),
    [data, filter, needle],
  );
  const chosen = useMemo(
    () => (data?.line ?? []).filter((row) => selected.has(row.id)),
    [data, selected],
  );
  const shownChosen = shown.filter((row) => selected.has(row.id)).length;

  function toggle(id: string, on: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      if (on) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  }

  function toggleShown(on: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      for (const row of shown) {
        if (on) {
          next.add(row.id);
        } else {
          next.delete(row.id);
        }
      }
      return next;
    });
  }

  async function admit() {
    const batch = chosen;
    setBusy(true);
    try {
      const result = await client.act(
        "admit",
        batch.map((row) => row.id),
      );
      const changed = new Set(result.changed);
      const emails = batch
        .filter((row) => changed.has(row.id))
        .map((row) => row.email);
      setLastBatch(emails.length > 0 ? { ids: result.changed, emails } : null);
      setSaid(
        [
          emails.length > 0 ? `Let in ${names(emails)}.` : null,
          result.skipped.length > 0
            ? `${people(result.skipped.length)} had already been let in or had left the line, so nothing changed for them.`
            : null,
        ]
          .filter(Boolean)
          .join(" "),
      );
      setSelected(new Set());
      setConfirming(false);
      await load();
    } catch (problem) {
      setLastBatch(null);
      setSaid(
        (problem instanceof Error && problem.message) ||
          "Nobody was let in. Try again.",
      );
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  }

  async function takeBack(ids: readonly string[], emails: readonly string[]) {
    setBusy(true);
    try {
      const result = await client.act("undo", ids);
      const changed = new Set(result.changed);
      const back = emails.filter((_, index) => changed.has(ids[index] ?? ""));
      setSaid(
        back.length > 0
          ? `Took back ${names(back)}. They are back in their place in the line.`
          : "Nothing changed. They were no longer let in.",
      );
      setLastBatch((current) =>
        current && current.ids.some((id) => changed.has(id)) ? null : current,
      );
      await load();
    } catch (problem) {
      setSaid(
        (problem instanceof Error && problem.message) ||
          "Nothing was taken back. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function checkPrior() {
    setPriorBusy(true);
    try {
      setPrior(await client.previewPrior());
    } catch (problem) {
      setLastBatch(null);
      setSaid(
        (problem instanceof Error && problem.message) ||
          "The people who were here before could not be read.",
      );
    } finally {
      setPriorBusy(false);
    }
  }

  async function seedPrior() {
    setPriorBusy(true);
    try {
      const result = await client.seedPrior();
      setSaid(
        `Added ${people(result.written)} to the front of the line.` +
          (result.kept > 0
            ? ` ${people(result.kept)} were already on it and stayed where they were.`
            : ""),
      );
      setLastBatch(null);
      setPrior(null);
      await load();
    } catch (problem) {
      setLastBatch(null);
      setSaid(
        (problem instanceof Error && problem.message) ||
          "Nobody was added. Try again.",
      );
      setPrior(null);
    } finally {
      setPriorBusy(false);
    }
  }

  const root = cn(instrument["screen"], styles["root"]);

  if (data === null) {
    return (
      <div data-instrument="" className={root}>
        {failed ? (
          <div role="alert" className={styles["standby"]}>
            <p>{failed}</p>
            <Button variant="move-quiet" size="sm" onClick={() => void load()}>
              Try again
            </Button>
          </div>
        ) : (
          <p role="status" aria-busy="true" className={styles["standby"]}>
            Reading the line…
          </p>
        )}
      </div>
    );
  }

  const addable = prior ? prior.accounts + prior.earlyAccess : 0;
  const allShown = shown.length > 0 && shownChosen === shown.length;

  return (
    <div data-instrument="" className={root}>
      <dl className={styles["counts"]} aria-label="Counts">
        <div>
          <dt>Waiting</dt>
          <dd>{data.counts.waiting}</dd>
        </div>
        <div>
          <dt>Let in</dt>
          <dd>{data.counts.admitted}</dd>
        </div>
        <div>
          <dt>Left</dt>
          <dd>{data.counts.removed}</dd>
        </div>
      </dl>

      <div className={styles["prior"]}>
        <p>
          People who had an account or asked for early access before the
          waitlist opened go to the front of the line. Adding them sends nothing
          to anyone.
        </p>
        <Button
          variant="move-quiet"
          size="sm"
          working={priorBusy && !prior ? "Counting" : undefined}
          onClick={() => void checkPrior()}
        >
          Bring in people who were here before
        </Button>
      </div>

      <p className={styles["said"]} role="status" aria-live="polite">
        {said}
        {said && lastBatch ? (
          <>
            {" "}
            <Button
              variant="move-quiet"
              size="sm"
              disabled={busy}
              onClick={() => void takeBack(lastBatch.ids, lastBatch.emails)}
            >
              Undo
            </Button>
          </>
        ) : null}
      </p>

      <section aria-labelledby="waitlist-line" className={styles["section"]}>
        <div className={styles["head"]}>
          <h2 id="waitlist-line" className={styles["title"]}>
            The line
          </h2>
          <Button
            variant="move"
            disabled={chosen.length === 0 || busy}
            onClick={() => setConfirming(true)}
          >
            {chosen.length === 0
              ? "Let people in"
              : `Let ${people(chosen.length)} in`}
          </Button>
        </div>

        <div className={styles["tools"]}>
          <FilterToggleGroup
            value={filter}
            onValueChange={setFilter}
            aria-label="Show"
          >
            {FILTERS.map((item) => (
              <Toggle
                variant="filter"
                size="sm"
                key={item.key}
                value={item.key}
                type="button"
              >
                {item.label}
              </Toggle>
            ))}
          </FilterToggleGroup>
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter by email"
            aria-label="Filter by email"
            className={styles["search"]}
          />
        </div>

        {data.line.length === 0 ? (
          <p className={styles["empty"]}>Nobody is waiting.</p>
        ) : shown.length === 0 ? (
          <p className={styles["empty"]}>Nobody in the line matches.</p>
        ) : (
          <>
            <div className={styles["selectAll"]}>
              <Checkbox
                checked={allShown}
                indeterminate={shownChosen > 0 && !allShown}
                onCheckedChange={(on) => toggleShown(on)}
                label={
                  shownChosen > 0
                    ? `${shownChosen} of ${shown.length} chosen`
                    : `Choose all ${shown.length} shown`
                }
              />
            </div>
            <ol className={styles["rows"]} aria-label="Waiting, in order">
              {shown.map((row) => (
                <LineRow
                  key={row.id}
                  row={row}
                  chosen={selected.has(row.id)}
                  onChoose={(on) => toggle(row.id, on)}
                />
              ))}
            </ol>
          </>
        )}
      </section>

      <section aria-labelledby="waitlist-in" className={styles["section"]}>
        <div className={styles["head"]}>
          <h2 id="waitlist-in" className={styles["title"]}>
            Let in
          </h2>
        </div>
        {data.admitted.length === 0 ? (
          <p className={styles["empty"]}>Nobody has been let in yet.</p>
        ) : (
          <ul className={styles["rows"]} aria-label="Let in, newest first">
            {data.admitted.map((row) => (
              <li key={row.id} className={cn(styles["row"], styles["inRow"])}>
                <div className={styles["who"]}>
                  <span className={styles["email"]}>{row.email}</span>
                  <span className={styles["meta"]}>
                    {[
                      `Let in ${day(row.admittedAt)}`,
                      row.admittedBy ? `by ${row.admittedBy}` : null,
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  </span>
                </div>
                <ConfirmButton
                  label="Take back"
                  confirm={`Take back ${row.email}`}
                  busy={busy}
                  onConfirm={() => void takeBack([row.id], [row.email])}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      {confirming ? (
        <Sheet
          title={`Let ${people(chosen.length)} in?`}
          onClose={() => setConfirming(false)}
          locked={busy}
        >
          <div className={sheet["composer"]}>
            <div className={sheet["body"]}>
              <p className={styles["sheetWords"]}>
                They can publish their profile and use the rest of the app. You
                can take this back.
              </p>
              <ul className={styles["sheetList"]} aria-label="Letting in">
                {chosen.map((row) => (
                  <li key={row.id}>
                    <span className={styles["place"]}>{row.place}</span>
                    {row.email}
                  </li>
                ))}
              </ul>
            </div>
            <div className={sheet["foot"]}>
              <p className={sheet["promise"]}>Nobody else changes place.</p>
              <Button variant="move-quiet" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
              <Button
                variant="move"
                working={busy ? "Letting in" : undefined}
                onClick={() => void admit()}
              >
                {`Let ${people(chosen.length)} in`}
              </Button>
            </div>
          </div>
        </Sheet>
      ) : null}

      {prior ? (
        <Sheet
          title="Bring in people who were here before?"
          onClose={() => setPrior(null)}
          locked={priorBusy}
        >
          <div className={sheet["composer"]}>
            <div className={sheet["body"]}>
              <ul className={styles["sheetList"]} aria-label="What it would do">
                <li>
                  <span className={styles["figure"]}>{prior.accounts}</span>
                  with an account made before the waitlist opened
                </li>
                <li>
                  <span className={styles["figure"]}>{prior.earlyAccess}</span>
                  who asked for early access and have no account
                </li>
                <li>
                  <span className={styles["figure"]}>
                    {prior.alreadyInLine}
                  </span>
                  already on the line, who stay where they are
                </li>
                <li>
                  <span className={styles["figure"]}>{prior.listed}</span>
                  already let in by the env list, who are left out
                </li>
              </ul>
              <p className={styles["sheetWords"]}>
                They go to the front of the line in the order they first
                arrived. Nobody is let in, and nothing is sent to anyone.
              </p>
            </div>
            <div className={sheet["foot"]}>
              <p className={sheet["promise"]}>
                Running it again adds only people who are still missing.
              </p>
              <Button variant="move-quiet" onClick={() => setPrior(null)}>
                Cancel
              </Button>
              <Button
                variant="move"
                disabled={addable === 0}
                working={priorBusy ? "Adding" : undefined}
                onClick={() => void seedPrior()}
              >
                {addable === 0
                  ? "Nobody to add"
                  : `Add ${people(addable)} to the line`}
              </Button>
            </div>
          </div>
        </Sheet>
      ) : null}
    </div>
  );
}

function LineRow({
  row,
  chosen,
  onChoose,
}: {
  row: AdminWaitlistRow;
  chosen: boolean;
  onChoose: (on: boolean) => void;
}) {
  const making = row.startingFresh ? (
    <span className={styles["fresh"]}>Nothing yet</span>
  ) : row.makingLink || row.makingSentence ? (
    <>
      {row.makingLink ? (
        <a
          href={row.makingLink}
          target="_blank"
          rel="noopener noreferrer"
          className={styles["link"]}
        >
          {linkText(row.makingLink)}
        </a>
      ) : null}
      {row.makingSentence ? (
        <span className={styles["sentence"]}>{row.makingSentence}</span>
      ) : null}
    </>
  ) : (
    <span className={styles["unsaid"]}>Didn’t say what they’re making</span>
  );

  return (
    <li className={styles["row"]} data-chosen={chosen ? "" : undefined}>
      <Checkbox
        checked={chosen}
        onCheckedChange={(on) => onChoose(on)}
        aria-label={`Choose ${row.email}`}
      />
      <span className={styles["place"]} aria-label={`Place ${row.place}`}>
        {row.place}
      </span>
      <div className={styles["who"]}>
        <span className={styles["line1"]}>
          <span className={styles["email"]}>{row.email}</span>
          {row.prior ? (
            <span className={styles["mark"]}>
              {row.prior.kind === "account"
                ? `Here before, account since ${day(row.prior.since)}`
                : `Here before, asked ${day(row.prior.since)}`}
            </span>
          ) : null}
          {row.listed ? (
            <span className={styles["note"]}>
              Already let in by the env list
            </span>
          ) : null}
        </span>
        <span className={styles["making"]}>{making}</span>
        <span className={styles["meta"]}>
          {[
            `Joined ${day(row.joinedAt)}`,
            SOURCE_WORDS[row.source],
            row.organization ? `With ${row.organization}` : null,
          ]
            .filter(Boolean)
            .join(" · ")}
          {row.hasProject ? (
            <span className={styles["project"]}>
              {" · "}Put a project up {day(row.projectAt)}
            </span>
          ) : null}
        </span>
      </div>
    </li>
  );
}
