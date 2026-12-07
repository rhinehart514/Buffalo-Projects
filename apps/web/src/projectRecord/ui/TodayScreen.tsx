"use client";

import { useState } from "react";

import type { Attention, PortfolioRowView, TodayView } from "../contracts";

import { Composer } from "./Composer";
import styles from "./Record.module.css";
import { RecordBar, SearchResults } from "./RecordBar";
import { recordClient, useRecordRead } from "./recordClient";
import {
  ago,
  detailBeyond,
  kindWord,
  markOf,
  plural,
  STAGE_WORD,
  whoDid,
} from "./words";

import { Link } from "@/components/common/Link";
import {
  DetailEvent,
  DetailFeed,
  DetailHead,
  DetailPage,
  DetailProperties,
  DetailProperty,
  DetailRow,
  DetailRows,
  DetailSection,
} from "@/components/patterns/Detail";
import { Empty } from "@/components/patterns/Empty";
import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusWord } from "@/components/ui/StatusWord";

interface Item {
  readonly key: string;
  readonly row: PortfolioRowView;
  readonly attention: Attention;
}

const ORDER: Readonly<Record<Attention["why"], number>> = {
  "needs-person": 0,
  failing: 1,
  unclaimed: 2,
  quiet: 3,
};

const WHY_WORD: Readonly<Record<Attention["why"], string>> = {
  "needs-person": "Needs a person",
  failing: "Failing",
  unclaimed: "Nobody has taken it",
  quiet: "Quiet",
};

/** Everything across the portfolio a person has to do, most urgent first. */
function itemsOf(view: TodayView): Item[] {
  return view.portfolio
    .filter((row) => row.project.status === "active")
    .flatMap((row) =>
      row.state.attention.map((attention, index) => ({
        key: `${row.project.id}:${attention.loopId ?? attention.why}:${index}`,
        row,
        attention,
      })),
    )
    .sort(
      (a, b) =>
        ORDER[a.attention.why] - ORDER[b.attention.why] ||
        a.attention.since.localeCompare(b.attention.since),
    );
}

interface LatelyGroup {
  readonly project: { readonly id: string; readonly name: string };
  readonly items: TodayView["lately"];
  readonly latest: string;
  readonly summary: string;
}

/**
 * Others' work since yesterday, one row per project: "swarm: 9 findings ·
 * Ben: 1 decision". Questions still waiting are left out; they are in Needs you.
 */
function groupLately(view: TodayView): LatelyGroup[] {
  const waiting = new Set(
    view.portfolio.flatMap((row) =>
      row.state.attention.flatMap((a) => (a.loopId ? [a.loopId] : [])),
    ),
  );
  const groups = new Map<
    string,
    { project: LatelyGroup["project"]; items: TodayView["lately"][number][] }
  >();
  for (const item of view.lately) {
    if (
      item.event.loopId &&
      waiting.has(item.event.loopId) &&
      item.event.kind === "question"
    ) {
      continue;
    }
    const group = groups.get(item.project.id) ?? {
      project: item.project,
      items: [],
    };
    group.items.push(item);
    groups.set(item.project.id, group);
  }
  return [...groups.values()]
    .map((group) => {
      const byWho = new Map<string, Map<string, number>>();
      for (const item of group.items) {
        const who = whoDid(item.event.actor, view.people).split(",")[0] ?? "";
        const kinds = byWho.get(who) ?? new Map<string, number>();
        const word = kindWord(item.event.kind).toLowerCase();
        kinds.set(word, (kinds.get(word) ?? 0) + 1);
        byWho.set(who, kinds);
      }
      const summary = [...byWho.entries()]
        .map(
          ([who, kinds]) =>
            `${who}: ${[...kinds.entries()].map(([word, n]) => plural(n, word)).join(", ")}`,
        )
        .join(" · ");
      const latest =
        group.items
          .map((item) => item.event.recordedAt)
          .sort()
          .at(-1) ?? "";
      return { project: group.project, items: group.items, latest, summary };
    })
    .sort((a, b) => b.latest.localeCompare(a.latest));
}

export function TodayScreen() {
  const { state, reload } = useRecordRead(recordClient.today, "today");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  if (state.kind === "closed") {
    return (
      <Empty
        variant="gated"
        title="The new project record isn’t on for this account yet"
        description="Your projects are where they always were."
        action={{ label: "Open Projects", href: "/app" }}
      />
    );
  }
  if (state.kind === "failed") {
    return (
      <Empty
        variant="error"
        title="Today didn’t load"
        description={state.message}
        action={
          <Button size="sm" onClick={() => void reload()}>
            Try again
          </Button>
        }
      />
    );
  }

  const view = state.kind === "ready" ? state.data : null;
  const items = view ? itemsOf(view) : [];
  const urgent = items.filter((item) => item.attention.why !== "quiet");
  const quiet = items.filter((item) => item.attention.why === "quiet");
  const active =
    view?.portfolio.filter((row) => row.project.status === "active") ?? [];
  const agents = new Set(
    view?.portfolio.flatMap((row) =>
      row.state.activeAgents.map((a) => `${a.holderId}:${a.label}`),
    ) ?? [],
  );
  const lately = view ? groupLately(view) : [];
  const firstName = view
    ? (view.people[view.you]?.name.split(" ")[0] ?? "")
    : "";

  async function drop(item: Item) {
    if (!item.attention.loopId) {
      return;
    }
    try {
      await recordClient.loop(item.row.project.id, item.attention.loopId, {
        action: "close",
        outcome: "dropped",
        evidence: [],
      });
      say({
        text: `Dropped from ${item.row.project.name}`,
        irreversible: true,
      });
      await reload();
    } catch (error) {
      say({
        text: error instanceof Error ? error.message : "Couldn’t drop it.",
        look: "toast",
        tone: "failed",
        irreversible: true,
      });
    }
  }

  return (
    <>
      <RecordBar current="today" query={query} onQuery={setQuery} />
      <DetailPage
        trail={[{ label: "Today" }]}
        side={
          view ? (
            <>
              <DetailProperties title="Portfolio">
                <DetailProperty label="Active">
                  {plural(active.length, "project")}
                </DetailProperty>
                <DetailProperty label="Need a person">
                  {
                    urgent.filter((i) => i.attention.why === "needs-person")
                      .length
                  }
                </DetailProperty>
                <DetailProperty label="Failing checks">
                  {active.reduce(
                    (n, row) => n + row.state.failingChecks.length,
                    0,
                  )}
                </DetailProperty>
                <DetailProperty label="Agents today">
                  {agents.size}
                </DetailProperty>
                <DetailProperty label="Paused">
                  {
                    view.portfolio.filter(
                      (row) => row.project.status === "paused",
                    ).length
                  }
                </DetailProperty>
              </DetailProperties>
              {quiet.length ? (
                <DetailProperties title="Quiet two weeks">
                  {quiet.map((item) => (
                    <DetailProperty
                      key={item.key}
                      label={STAGE_WORD[item.row.state.stage]}
                    >
                      <Link href={`/app/p/${item.row.project.id}`}>
                        {item.row.project.name}
                      </Link>
                    </DetailProperty>
                  ))}
                </DetailProperties>
              ) : null}
            </>
          ) : null
        }
      >
        <DetailHead
          title={firstName ? `Today, ${firstName}` : "Today"}
          lede={
            view
              ? urgent.length
                ? `${plural(urgent.length, "thing")} across ${plural(new Set(urgent.map((i) => i.row.project.id)).size, "project")}. Everything else is moving on its own.`
                : `Nothing needs you across ${plural(active.length, "active project")}.`
              : "Reading every project"
          }
        />
        {state.kind === "ready" && state.stale ? (
          <p className={styles["stale"]} role="status">
            {state.stale} Showing what was last read.
          </p>
        ) : null}
        {query.trim().length >= 2 ? (
          <SearchResults query={query} />
        ) : !view ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          <>
            <DetailSection id="needs" title="Needs you" count={urgent.length}>
              {urgent.length === 0 ? (
                <Empty
                  title="Clear"
                  description="No questions, failures or stuck work. Agents are handling the rest."
                  size="sm"
                />
              ) : (
                <DetailRows>
                  {urgent.map((item) => {
                    const isOpen = open === item.key;
                    const answerable =
                      item.attention.why === "needs-person" &&
                      item.attention.loopId;
                    return (
                      <DetailRow
                        key={item.key}
                        state={
                          item.attention.why === "failing" ? "open" : "plain"
                        }
                        title={item.attention.title}
                        onToggle={() => setOpen(isOpen ? null : item.key)}
                        open={isOpen}
                        controls={`${item.key}-body`}
                        meta={
                          <span className={styles["metaLine"]}>
                            <span className={styles["where"]}>
                              {item.row.project.name}
                            </span>
                            {item.attention.why === "failing" ? (
                              <StatusWord status="failed">Failing</StatusWord>
                            ) : item.attention.why === "needs-person" ? null : (
                              <span>{WHY_WORD[item.attention.why]}</span>
                            )}
                            <span>{ago(item.attention.since)}</span>
                          </span>
                        }
                      >
                        {isOpen ? (
                          <>
                            {answerable && item.attention.loopId ? (
                              <Composer
                                projectId={item.row.project.id}
                                resolves={{
                                  id: item.attention.loopId,
                                  title: item.attention.title,
                                }}
                                autoFocus
                                onDone={() => {
                                  setOpen(null);
                                  void reload();
                                }}
                              />
                            ) : null}
                            <div className={styles["actions"]}>
                              <Link href={`/app/p/${item.row.project.id}`}>
                                Open {item.row.project.name}
                              </Link>
                              {item.attention.loopId ? (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => void drop(item)}
                                >
                                  Drop it
                                </Button>
                              ) : null}
                            </div>
                          </>
                        ) : null}
                      </DetailRow>
                    );
                  })}
                </DetailRows>
              )}
            </DetailSection>

            <DetailSection
              id="lately"
              title="Since yesterday"
              count={lately.length}
            >
              {lately.length === 0 ? (
                <Empty
                  title="Nobody else has recorded anything since yesterday"
                  size="sm"
                />
              ) : (
                <DetailRows>
                  {lately.map((group) => {
                    const key = `lately:${group.project.id}`;
                    const isOpen = open === key;
                    return (
                      <DetailRow
                        key={key}
                        title={group.project.name}
                        onToggle={() => setOpen(isOpen ? null : key)}
                        open={isOpen}
                        controls={`${key}-body`}
                        meta={
                          <span className={styles["metaLine"]}>
                            <span className={styles["wrap"]}>
                              {group.summary}
                            </span>
                            <span>{ago(group.latest)}</span>
                          </span>
                        }
                      >
                        {isOpen ? (
                          <>
                            <DetailFeed>
                              {group.items.slice(0, 12).map((item) => (
                                <DetailEvent
                                  key={item.event.id}
                                  mark={markOf(item.event.actor, view.people)}
                                  line={`${kindWord(item.event.kind)}: ${item.event.title}`}
                                  when={ago(item.event.recordedAt)}
                                  note={whoDid(item.event.actor, view.people)}
                                />
                              ))}
                            </DetailFeed>
                            <div className={styles["actions"]}>
                              <Link href={`/app/p/${group.project.id}`}>
                                {group.items.length > 12
                                  ? `All ${group.items.length} in ${group.project.name}`
                                  : `Open ${group.project.name}`}
                              </Link>
                            </div>
                          </>
                        ) : null}
                      </DetailRow>
                    );
                  })}
                </DetailRows>
              )}
            </DetailSection>

            <DetailSection
              id="decided"
              title="Decided"
              count={view.decisions.length}
            >
              {view.decisions.length === 0 ? (
                <Empty
                  title="No decisions recorded yet"
                  description="A decision written on any project shows here, so the reason outlives the conversation."
                  size="sm"
                />
              ) : (
                <DetailFeed>
                  {view.decisions.map((item) => (
                    <DetailEvent
                      key={item.event.id}
                      mark={markOf(item.event.actor, view.people)}
                      line={
                        <>
                          <Link href={`/app/p/${item.project.id}`}>
                            {item.project.name}
                          </Link>
                          {" · "}
                          {item.event.title}
                        </>
                      }
                      when={ago(item.event.at)}
                      note={whoDid(item.event.actor, view.people)}
                      quote={detailBeyond(item.event.title, item.event.body)}
                    />
                  ))}
                </DetailFeed>
              )}
            </DetailSection>
          </>
        )}
      </DetailPage>
    </>
  );
}
