"use client";

import type { MouseEvent, ReactNode } from "react";

import styles from "./EventWeek.module.css";

import { Button } from "@/components/ui/Button";
import { CoverImage } from "@/components/ui/CoverImage";
import type { BuffaloClock } from "@/events/useBuffaloClock";
import type { WeekCard as Card, WeekItem, WeekStack } from "@/events/week";
import { cardIsPast } from "@/events/weekShown";
import { isFreeCard } from "@/events/weekView";
import { cardTime, stackTime } from "@/events/weekWords";

/** What the reader has picked and opened, and what the clock says of a card. */
export interface WeekBrowsing {
  readonly selected: string | null;
  readonly onSelect: (
    key: string,
  ) => (event: MouseEvent<HTMLAnchorElement>) => void;
  /** Keys of the piles standing open. */
  readonly open: ReadonlySet<string>;
  readonly onToggle: (key: string) => void;
  readonly now: BuffaloClock | null;
  readonly statusOf: (card: Card) => string | null;
}

export function WeekCard({
  card,
  selected = false,
  past = false,
  status = null,
  note = null,
  onSelect,
}: {
  card: Card;
  selected?: boolean;
  past?: boolean;
  /** "On now" or "Starts in 18 min", by the reader's clock. */
  status?: string | null;
  /** Which days a run is on: "Mon–Fri". */
  note?: string | null;
  onSelect?: (event: MouseEvent<HTMLAnchorElement>) => void;
}) {
  return (
    <a
      href={card.path}
      className={styles["card"]}
      data-week-card=""
      data-selected={selected ? "" : undefined}
      data-past={past ? "" : undefined}
      data-builders={card.forBuilders ? "" : undefined}
      data-live={status === "On now" ? "" : undefined}
      onClick={onSelect}
    >
      <span className={styles["time"]}>
        {card.start === null ? null : cardTime(card)}
        {status ? <i className={styles["status"]}>{status}</i> : null}
        {note ? <i className={styles["tag"]}>{note}</i> : null}
        {isFreeCard(card) ? <i className={styles["tag"]}>Free</i> : null}
      </span>
      <span className={styles["cardMain"]}>
        <b className={styles["cardName"]}>{card.name}</b>
        {card.imagePath ? (
          <span className={styles["thumb"]}>
            <CoverImage src={card.imagePath} host={card.host} sizes="36px" />
          </span>
        ) : null}
      </span>
      <span className={styles["host"]}>{card.host}</span>
    </a>
  );
}

export function WeekItems({
  items,
  browsing,
}: {
  items: readonly WeekItem[];
  browsing: WeekBrowsing;
}): ReactNode {
  return items.map((item) =>
    item.kind === "card" ? (
      <BrowsedCard key={item.card.key} card={item.card} browsing={browsing} />
    ) : (
      <Stack key={item.stack.key} stack={item.stack} browsing={browsing} />
    ),
  );
}

function BrowsedCard({
  card,
  browsing,
}: {
  card: Card;
  browsing: WeekBrowsing;
}) {
  return (
    <WeekCard
      card={card}
      selected={browsing.selected === card.key}
      past={cardIsPast(card, browsing.now)}
      status={browsing.statusOf(card)}
      onSelect={browsing.onSelect(card.key)}
    />
  );
}

function Stack({
  stack,
  browsing,
}: {
  stack: WeekStack;
  browsing: WeekBrowsing;
}) {
  const open = browsing.open.has(stack.key);
  return (
    <div className={styles["stack"]} data-open={open ? "" : undefined}>
      {/* A pile says what it holds: how many, from whom, and when. */}
      <Button
        variant="surface"
        className={styles["stackHead"]}
        aria-expanded={open}
        onClick={() => browsing.onToggle(stack.key)}
      >
        <span className={styles["time"]}>{stackTime(stack)}</span>
        <b className={styles["stackName"]}>
          {stack.cards.length} events from {stack.host}
        </b>
        <span className={styles["stackHint"]}>
          {open ? "Hide them" : `Show all ${stack.cards.length}`}
        </span>
      </Button>
      {open ? (
        <div className={styles["stackCards"]}>
          {stack.cards.map((card) => (
            <BrowsedCard key={card.key} card={card} browsing={browsing} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** A day's host piles as one line: how many more, and from whom on hover. */
export function DayPiles({
  date,
  piles,
  browsing,
}: {
  date: string;
  piles: readonly WeekStack[];
  browsing: WeekBrowsing;
}) {
  if (piles.length === 0) {
    return null;
  }
  const key = `piles:${date}`;
  const open = browsing.open.has(key);
  const total = piles.reduce((sum, pile) => sum + pile.cards.length, 0);
  const hosts = piles.map((pile) => pile.host).join(", ");
  return (
    <div className={styles["piles"]} data-open={open ? "" : undefined}>
      <Button
        variant="surface"
        className={styles["pilesHead"]}
        aria-expanded={open}
        title={`${total} more events from ${hosts}`}
        onClick={() => browsing.onToggle(key)}
      >
        {open ? `Hide ${total}` : `+${total} more`}
      </Button>
      {open
        ? piles.map((stack) => (
            <Stack key={stack.key} stack={stack} browsing={browsing} />
          ))
        : null}
    </div>
  );
}
