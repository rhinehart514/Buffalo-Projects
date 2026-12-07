"use client";

import styles from "./CohortTicket.module.css";
import { SplitFlap } from "./SplitFlap";
import { useCohortMembership } from "./useCohortMembership";
import { useNextNight } from "./useNextNight";

import { Link } from "@/components/common/Link";
import { ButtonLink } from "@/components/ui/Button";
import { ArrowRight, CalendarPlus, MapPin } from "@/icons";
import {
  directionsUrl,
  doorsTime,
  longDate,
  ticketDate,
} from "@/incubator/night";
import { WEEKLY_COHORT_NIGHT } from "@/incubator/weeklyNight";

/**
 * Your Tuesday, inside the You menu. Before you join it is the public next
 * night with one Join button; after, it is your ticket — calendar and
 * directions — and on the night itself it leads with directions.
 */
export function CohortTicket({ onNavigate }: { onNavigate: () => void }) {
  const night = useNextNight();
  const joined = useCohortMembership();
  const date = night?.date ?? WEEKLY_COHORT_NIGHT.firstNight;
  const phase = night?.phase ?? "ahead";
  const tonight = phase !== "ahead";

  const eyebrow = tonight ? "Tonight" : joined ? "Your Tuesday" : "Next night";
  const status = joined
    ? phase === "open"
      ? "Doors open"
      : phase === "today"
        ? `Doors at ${doorsTime}`
        : "You’re on"
    : `${WEEKLY_COHORT_NIGHT.cost} · every week`;

  const calendar = (
    <ButtonLink
      size="sm"
      variant="outline"
      href={WEEKLY_COHORT_NIGHT.calendarPath}
      className={styles["action"]}
    >
      <CalendarPlus size={16} aria-hidden />
      Add to calendar
    </ButtonLink>
  );
  const directions = (
    <ButtonLink
      size="sm"
      variant={tonight ? "primary" : "outline"}
      href={directionsUrl}
      target="_blank"
      rel="noreferrer"
      className={styles["action"]}
    >
      <MapPin size={16} aria-hidden />
      Directions
    </ButtonLink>
  );

  return (
    <section
      className={styles["ticket"]}
      data-joined={joined ?? undefined}
      aria-busy={joined === null || undefined}
      aria-label={`${eyebrow}: ${longDate(date)}, ${WEEKLY_COHORT_NIGHT.hours} at ${WEEKLY_COHORT_NIGHT.place}`}
    >
      <div className={styles["head"]}>
        <p className={styles["eyebrow"]}>{eyebrow}</p>
        <p className={styles["status"]} key={status}>
          {joined ? <span className={styles["dot"]} /> : null}
          {status}
        </p>
      </div>
      <div className={styles["board"]}>
        <SplitFlap
          text={ticketDate(date)}
          blank={!night}
          accent={1}
          tone={joined ? "signal" : "ink"}
          delay={120}
        />
        <p className={styles["where"]}>
          <span>{WEEKLY_COHORT_NIGHT.hours}</span>
          {WEEKLY_COHORT_NIGHT.place} St
        </p>
      </div>
      <div className={styles["actions"]} key={String(joined)}>
        {joined ? (
          tonight ? (
            <>
              {directions}
              {calendar}
            </>
          ) : (
            <>
              {calendar}
              {directions}
            </>
          )
        ) : (
          <ButtonLink
            size="sm"
            className={styles["join"]}
            render={
              <Link href={WEEKLY_COHORT_NIGHT.joinPath} onClick={onNavigate} />
            }
          >
            Join Tuesday nights
            <ArrowRight size={16} aria-hidden />
          </ButtonLink>
        )}
      </div>
    </section>
  );
}
