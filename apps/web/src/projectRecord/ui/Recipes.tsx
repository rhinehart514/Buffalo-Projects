"use client";

// Work done once that keeps paying: fixes that worked on another project,
// offered where the same problem is open, and checks the record reruns every
// night so a fixed thing stays fixed.

import {
  recipeOffersResponseSchema,
  watchesResponseSchema,
  type RecipeOffer,
  type WatchView,
} from "@buffalo/schema";
import { useState } from "react";

import { checkName, type People } from "../contracts";

import styles from "./Recipes.module.css";
import { useRecordRead } from "./recordClient";
import { ago, whoDid } from "./words";

import { DetailSection } from "@/components/patterns/Detail";
import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { authorizedRequest } from "@/lib/http/clientRequest";

async function offersFor(projectId: string | null) {
  const path = projectId
    ? `/api/projects/recipes?projectId=${encodeURIComponent(projectId)}`
    : "/api/projects/recipes";
  const response = await authorizedRequest(path, { cache: "no-store" });
  return recipeOffersResponseSchema.parse(await response.json()).offers;
}

async function apply(offer: RecipeOffer) {
  await authorizedRequest("/api/projects/recipes", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      recipeId: offer.recipe.id,
      projectId: offer.target.projectId,
      loopId: offer.target.loopId,
    }),
  });
}

function failed(error: Error) {
  say({
    text: error.message || "That didn’t go through.",
    look: "toast",
    tone: "failed",
    irreversible: true,
  });
}

function OfferRow({
  offer,
  people,
  showProject,
  onApplied,
}: {
  offer: RecipeOffer;
  people: People;
  showProject: boolean;
  onApplied: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const who = whoDid(offer.recipe.closedBy, people).split(",")[0];
  return (
    <li className={styles["offer"]}>
      <span className={styles["title"]}>
        {showProject ? `${offer.target.projectName}: ` : ""}
        {offer.target.title}
      </span>
      <span className={styles["meta"]}>
        {who} fixed this on {offer.recipe.projectName}
        {` · ${ago(offer.recipe.closedAt)}`}
      </span>
      <span className={styles["fix"]}>{offer.recipe.fix}</span>
      <Button
        size="sm"
        variant="secondary"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          void apply(offer)
            .then(async () => {
              say({ text: `Handed to ${who}`, irreversible: true });
              await onApplied();
            })
            .catch((error: Error) => failed(error))
            .finally(() => setBusy(false));
        }}
      >
        Apply here
      </Button>
    </li>
  );
}

/** On a project: fixes from other projects that fit its open work. */
export function FixedElsewhere({
  projectId,
  people,
  reload,
}: {
  projectId: string;
  people: People;
  reload: () => Promise<void>;
}) {
  const offers = useRecordRead(
    () => offersFor(projectId),
    `recipes:${projectId}`,
    60_000,
  );
  if (offers.state.kind !== "ready" || offers.state.data.length === 0) {
    return null;
  }
  return (
    <DetailSection
      id="fixed-elsewhere"
      title="Fixed elsewhere"
      count={offers.state.data.length}
    >
      <ul className={styles["offers"]}>
        {offers.state.data.map((offer) => (
          <OfferRow
            key={`${offer.recipe.id}:${offer.target.loopId}`}
            offer={offer}
            people={people}
            showProject={false}
            onApplied={async () => {
              await Promise.all([offers.reload(), reload()]);
            }}
          />
        ))}
      </ul>
    </DetailSection>
  );
}

/** On the board: the fixes that fit open work across every project, most serious first. */
export function BoardFixes({
  people,
  reload,
}: {
  people: People;
  reload: () => Promise<void>;
}) {
  const offers = useRecordRead(() => offersFor(null), "recipes:all", 60_000);
  const [all, setAll] = useState(false);
  if (offers.state.kind !== "ready" || offers.state.data.length === 0) {
    return null;
  }
  const shown = all ? offers.state.data : offers.state.data.slice(0, 3);
  return (
    <DetailSection
      id="board-fixes"
      title="Fixed elsewhere"
      count={offers.state.data.length}
    >
      <ul className={styles["offers"]}>
        {shown.map((offer) => (
          <OfferRow
            key={`${offer.recipe.id}:${offer.target.loopId}`}
            offer={offer}
            people={people}
            showProject
            onApplied={async () => {
              await Promise.all([offers.reload(), reload()]);
            }}
          />
        ))}
      </ul>
      {offers.state.data.length > shown.length ? (
        <Button size="sm" variant="ghost" onClick={() => setAll(true)}>
          {offers.state.data.length - shown.length} more
        </Button>
      ) : null}
    </DetailSection>
  );
}

async function watchesFor(projectId: string) {
  const response = await authorizedRequest(
    `/api/projects/${encodeURIComponent(projectId)}/watches`,
    { cache: "no-store" },
  );
  return watchesResponseSchema.parse(await response.json());
}

async function changeWatch(
  projectId: string,
  method: "POST" | "DELETE",
  what: { site: true } | { check: string } | { name: string },
) {
  const base = `/api/projects/${encodeURIComponent(projectId)}/watches`;
  await authorizedRequest(
    "name" in what ? `${base}?name=${encodeURIComponent(what.name)}` : base,
    "name" in what
      ? { method }
      : {
          method,
          headers: { "content-type": "application/json" },
          body: JSON.stringify(what),
        },
  );
}

const RESULT_WORD: Readonly<Record<"pass" | "warn" | "fail", string>> = {
  pass: "Passing",
  warn: "Watch",
  fail: "Failing",
};

function resultOf(watch: WatchView) {
  return watch.lastResult ? RESULT_WORD[watch.lastResult] : "First run tonight";
}

/** On a project: what the record reruns every night, and what it could. */
export function Nightly({
  projectId,
  reload,
}: {
  projectId: string;
  reload: () => Promise<void>;
}) {
  const watches = useRecordRead(
    () => watchesFor(projectId),
    `watches:${projectId}`,
    60_000,
  );
  const [busy, setBusy] = useState<string | null>(null);
  if (watches.state.kind !== "ready") {
    return null;
  }
  const { watches: watched, watchable, site } = watches.state.data;
  const siteWatched = watched.some((watch) => watch.kind === "probe");
  if (watched.length === 0 && watchable.length === 0 && !site) {
    return null;
  }
  const act = (
    key: string,
    method: "POST" | "DELETE",
    what: { site: true } | { check: string } | { name: string },
    done: string,
  ) => {
    setBusy(key);
    void changeWatch(projectId, method, what)
      .then(async () => {
        say({ text: done, irreversible: true });
        await Promise.all([watches.reload(), reload()]);
      })
      .catch((error: Error) => failed(error))
      .finally(() => setBusy(null));
  };
  return (
    <DetailSection id="nightly" title="Checked nightly" count={watched.length}>
      {watched.length ? (
        <ul className={styles["watches"]}>
          {watched.map((watch) => (
            <li key={watch.id} className={styles["watch"]}>
              <span className={styles["title"]}>{checkName(watch.name)}</span>
              <span
                className={styles["result"]}
                data-result={watch.lastResult ?? "none"}
              >
                {resultOf(watch)}
              </span>
              <span className={styles["meta"]}>
                {watch.kind === "probe"
                  ? "The record reads the site"
                  : `${watch.runner?.label ?? "An agent"} reruns it`}
                {watch.lastRunAt ? ` · checked ${ago(watch.lastRunAt)}` : ""}
                {watch.regressionLoopId ? " · came back, handed on" : ""}
              </span>
              <Button
                size="sm"
                variant="ghost"
                disabled={busy === watch.id}
                aria-label={`Stop watching ${checkName(watch.name)}`}
                onClick={() =>
                  act(watch.id, "DELETE", { name: watch.name }, "Not watched")
                }
              >
                Stop
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles["hint"]}>
          Nothing yet. A watched check reruns every night, and if it fails after
          passing, the work reopens for whoever fixed it.
        </p>
      )}
      {(site && !siteWatched) || watchable.length ? (
        <div className={styles["add"]}>
          {site && !siteWatched ? (
            <Button
              size="sm"
              variant="secondary"
              disabled={busy === "site"}
              onClick={() =>
                act(
                  "site",
                  "POST",
                  { site: true },
                  "The site is watched nightly",
                )
              }
            >
              Watch the site nightly
            </Button>
          ) : null}
          {watchable.map((check) => (
            <Button
              key={check.name}
              size="sm"
              variant="secondary"
              disabled={busy === check.name}
              onClick={() =>
                act(
                  check.name,
                  "POST",
                  { check: check.name },
                  `${checkName(check.name)} is watched nightly`,
                )
              }
            >
              Watch {checkName(check.name)} nightly
            </Button>
          ))}
        </div>
      ) : null}
    </DetailSection>
  );
}
