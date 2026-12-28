"use client";

import {
  type CSSProperties,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import styles from "./EventWeek.module.css";
import { type InspectorPlacement, placeInspector } from "./placeInspector";

import { Link } from "@/components/common/Link";
import { Button, ButtonLink } from "@/components/ui/Button";
import { CoverImage } from "@/components/ui/CoverImage";
import { shortDate } from "@/events/pageText";
import type { EventWeek, WeekCard } from "@/events/week";
import type { ShownWeek } from "@/events/weekShown";
import { isFreeCard } from "@/events/weekView";
import { cardTime } from "@/events/weekWords";

/** From this width the inspector can float on the left (EventWeek.module.css). */
const FLIPS = "(min-width: 1024px)";

/** Measured again when another card is picked or the days shown change. */
function usePlacement(
  ref: RefObject<HTMLElement | null>,
  selected: string,
  shown: ShownWeek,
): InspectorPlacement {
  const [placement, setPlacement] = useState<InspectorPlacement>({
    side: "right",
    below: 0,
  });
  useLayoutEffect(() => {
    const aside = ref.current;
    if (!aside) {
      return;
    }
    const card = [
      ...document.querySelectorAll<HTMLElement>("[data-selected]"),
    ].find((element) => element.getBoundingClientRect().width > 0);
    const bar = document.querySelector("[data-page-cover]");
    const firstDay = document.querySelector("[data-day-head]");
    const board = firstDay?.closest("[role=region]")?.parentElement;
    setPlacement(
      placeInspector({
        card: card?.getBoundingClientRect() ?? null,
        width: aside.getBoundingClientRect().width,
        leftEdge: firstDay?.getBoundingClientRect().left ?? 0,
        rightEdge: Math.min(
          board?.getBoundingClientRect().right ?? window.innerWidth,
          window.innerWidth,
        ),
        barBottom: bar?.getBoundingClientRect().bottom ?? 0,
        canFlip: window.matchMedia(FLIPS).matches,
      }),
    );
  }, [ref, selected, shown]);
  return placement;
}

/**
 * The picked event, floating under the page bar on the side away from its
 * card, so it covers neither. Escape lets go of the pick.
 */
export function WeekInspector({
  card,
  week,
  shown,
  onClose,
}: {
  card: WeekCard;
  week: EventWeek;
  shown: ShownWeek;
  onClose: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  const placement = usePlacement(ref, card.key, shown);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const day = week.days.find((each) => each.date === card.date);
  const running = week.running.some((each) => each.key === card.key);
  return (
    <aside
      ref={ref}
      className={styles["inspector"]}
      data-side={placement.side === "left" ? "left" : undefined}
      style={{ "--layout-nav-offset": `${placement.below}px` } as CSSProperties}
      aria-label="Selected event"
    >
      <div className={styles["inspect"]}>
        <div className={styles["inspectHead"]}>
          <span className={styles["label"]}>
            {running ? "All week" : `${day?.weekday ?? ""} ${day?.day ?? ""}`}
            {!running && card.start !== null ? ` · ${cardTime(card)}` : ""}
          </span>
          <Button
            variant="surface"
            className={styles["close"]}
            onClick={onClose}
            aria-label="Close"
          >
            Esc
          </Button>
        </div>
        {card.imagePath ? (
          <div className={styles["poster"]}>
            <CoverImage src={card.imagePath} host={card.host} sizes="288px" />
          </div>
        ) : null}
        <h2 className={styles["inspectName"]}>
          <Link href={card.path}>{card.name}</Link>
        </h2>
        <dl className={styles["facts"]}>
          <dt>When</dt>
          <dd>
            {running
              ? card.schedule
              : `${day?.label ?? ""}${card.timeLabel ? `, ${card.timeLabel}` : ""}`}
          </dd>
          {card.venue ? (
            <>
              <dt>Where</dt>
              <dd>{card.venue}</dd>
            </>
          ) : null}
          <dt>Host</dt>
          <dd>
            {card.hostPath ? (
              <Link href={card.hostPath}>{card.host}</Link>
            ) : (
              card.host
            )}
          </dd>
          {isFreeCard(card) || card.admission === "paid" ? (
            <>
              <dt>Cost</dt>
              <dd>{isFreeCard(card) ? "Free" : "Ticketed"}</dd>
            </>
          ) : null}
          {card.source ? (
            <>
              <dt>Source</dt>
              <dd>
                {card.source}, checked {shortDate(card.checkedAt)}
              </dd>
            </>
          ) : null}
        </dl>
        {card.topics.length > 0 ? (
          <ul className={styles["topics"]}>
            {card.topics.flatMap((slug) => {
              const topic = week.topics[slug];
              return topic ? (
                <li key={slug}>
                  <Link href={topic.path}>{topic.label}</Link>
                </li>
              ) : (
                []
              );
            })}
          </ul>
        ) : null}
        <div className={styles["actions"]}>
          {card.organizerUrl ? (
            <ButtonLink
              size="sm"
              href={card.organizerUrl}
              target="_blank"
              rel="noopener"
            >
              Register with the host ↗
            </ButtonLink>
          ) : null}
          <ButtonLink
            size="sm"
            variant="secondary"
            render={<Link href={card.path} />}
          >
            Open the event page
          </ButtonLink>
        </div>
      </div>
    </aside>
  );
}
