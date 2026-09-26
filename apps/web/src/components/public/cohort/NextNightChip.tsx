"use client";

import { usePathname } from "next/navigation";
import { Link } from "next-view-transitions";
import type { CSSProperties } from "react";

import styles from "./NextNightChip.module.css";
import { SplitFlap } from "./SplitFlap";
import { useCohortMembership } from "./useCohortMembership";
import { useNextNight } from "./useNextNight";

import { ButtonLink } from "@/components/ui/Button";
import { Popover } from "@/components/ui/Popover";
import { ArrowRight } from "@/icons";
import {
  flapDate,
  longDate,
  nightTime,
  ticketDate,
  type NightPhase,
} from "@/incubator/night";
import {
  WEEKLY_COHORT_NIGHT,
  upcomingCohortNights,
} from "@/incubator/weeklyNight";

const LABEL: Record<NightPhase, string> = {
  ahead: "Next night",
  today: "Tonight",
  open: "Open now",
};

// A plain upcoming date needs no words; the tiles are the label. Only the
// night itself earns one.
const SHOWN_LABEL: Record<NightPhase, string | null> = {
  ahead: null,
  today: "Tonight",
  open: "Open now",
};

const NEXT_STATUS: Record<NightPhase, string> = {
  ahead: "Up next",
  today: "Tonight",
  open: "Open now",
};

/**
 * The next cohort night as a small departures board in the nav. It follows
 * the visitor's clock (next night → tonight → open now → next Tuesday) and
 * unfolds into the next three nights. The cohort page is the board itself,
 * so the chip steps aside there.
 */
export function NextNightChip({
  open,
  onOpenChange,
  size = "bar",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** `bar` sits in the 56px site nav; `map` matches the 48px map triggers. */
  size?: "bar" | "map";
}) {
  const pathname = usePathname();
  const night = useNextNight();
  const joined = useCohortMembership();
  if (pathname?.startsWith(WEEKLY_COHORT_NIGHT.path)) {
    return null;
  }
  const date = night?.date ?? WEEKLY_COHORT_NIGHT.firstNight;
  const phase = night?.phase ?? "ahead";
  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger
        className={styles["chip"]}
        data-size={size}
        data-phase={phase}
        aria-label={
          night
            ? `${LABEL[phase]}: ${longDate(date)}, ${WEEKLY_COHORT_NIGHT.hours} at ${WEEKLY_COHORT_NIGHT.place}`
            : "Next cohort night"
        }
      >
        {phase === "open" ? <span className={styles["dot"]} /> : null}
        {SHOWN_LABEL[phase] ? (
          <span className={styles["label"]}>{SHOWN_LABEL[phase]}</span>
        ) : null}
        <SplitFlap
          text={ticketDate(date)}
          blank={!night}
          accent={1}
          className={styles["tiles"]}
        />
      </Popover.Trigger>
      <Popover.Content
        align="end"
        sideOffset={8}
        className={styles["panel"]}
        positionerClassName={styles["positioner"]}
      >
        <header className={styles["head"]}>
          <Popover.Title className={styles["eyebrow"]}>
            Departures ·{" "}
            <Link
              href={WEEKLY_COHORT_NIGHT.spacePath}
              className={styles["place"]}
              onClick={() => onOpenChange(false)}
            >
              {WEEKLY_COHORT_NIGHT.place}
            </Link>
          </Popover.Title>
          <p className={styles["title"]}>
            Every {WEEKLY_COHORT_NIGHT.day}, come build.
          </p>
          <Link
            href={WEEKLY_COHORT_NIGHT.path}
            className={styles["all"]}
            onClick={() => onOpenChange(false)}
          >
            All nights
          </Link>
        </header>
        <ol className={styles["departures"]}>
          {upcomingCohortNights(date, 3).map((day, index) => (
            <li
              key={day}
              data-next={index === 0 || undefined}
              style={{ "--row": index } as CSSProperties}
            >
              <time dateTime={nightTime(day)}>
                <span className="sr-only">{longDate(day)}</span>
                <SplitFlap
                  text={flapDate(day)}
                  tone={index === 0 ? "signal" : "ink"}
                  delay={140 + index * 70}
                />
              </time>
              <span className={styles["hours"]}>
                {WEEKLY_COHORT_NIGHT.hours}
              </span>
              <span className={styles["status"]}>
                {index === 0 ? NEXT_STATUS[phase] : "Open"}
              </span>
            </li>
          ))}
        </ol>
        <footer className={styles["actions"]}>
          <p>
            {WEEKLY_COHORT_NIGHT.cost}. Three hours with startup people and
            business leaders. Come any week.
          </p>
          <div className={styles["buttons"]}>
            {joined ? (
              <p className={styles["joined"]}>
                <span className={styles["dot"]} />
                You’re on the list
              </p>
            ) : (
              <ButtonLink
                size="sm"
                render={
                  <Link
                    href={WEEKLY_COHORT_NIGHT.joinPath}
                    onClick={() => onOpenChange(false)}
                  />
                }
              >
                Join the cohort
                <ArrowRight size={14} aria-hidden />
              </ButtonLink>
            )}
            <ButtonLink
              size="sm"
              variant="outline"
              href={WEEKLY_COHORT_NIGHT.calendarPath}
            >
              Add to calendar
            </ButtonLink>
          </div>
        </footer>
      </Popover.Content>
    </Popover.Root>
  );
}
