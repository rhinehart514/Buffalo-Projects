"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import styles from "./CohortsIntroduction.module.css";
import { Sketch } from "./OrganizationIllustration";

import { Button } from "@/components/ui/Button";
import { ArrowLeft, ArrowRight } from "@/icons";

const groups = [
  {
    id: "startup",
    name: "Startup people",
    description: "Work through what’s next for your startup.",
  },
  {
    id: "business",
    name: "Business leaders",
    description: "Work through the challenges of running a business.",
  },
] as const;

export function CohortsIntroduction({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (open) {
      headingRef.current?.focus({ preventScroll: true });
    }
  }, [open]);
  if (!open) {
    return null;
  }

  return (
    <section
      id="map-results"
      tabIndex={-1}
      className={styles["cohortsView"]}
      aria-label="Cohorts"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          onOpenChange(false);
        }
      }}
    >
      <Button
        variant="ghost"
        size="content"
        className={styles["back"]}
        onClick={() => onOpenChange(false)}
      >
        <span>
          <ArrowLeft aria-hidden /> Back to map
        </span>
      </Button>
      <header className={styles["introduction"]}>
        <p className={styles["eyebrow"]}>New on Buffalo Projects</p>
        <div className={styles["hero"]}>
          <h1 ref={headingRef} tabIndex={-1}>
            Introducing
            <br />
            Cohorts.
          </h1>
          <div className={styles["rocket"]} aria-hidden="true">
            <Sketch crop={[700, 670, 470, 530]} source="company-sketches" />
          </div>
        </div>
        <p className={styles["lead"]}>Bring a challenge. Find your people.</p>
        <p className={styles["muted"]}>
          Small groups. Shared progress. No selling.
        </p>
      </header>
      <section
        className={styles["groups"]}
        aria-labelledby="cohort-groups-heading"
      >
        <p className={styles["eyebrow"]}>Interest open</p>
        <h2 id="cohort-groups-heading">Two groups. Starting here.</h2>
        <p className={styles["muted"]}>
          In person at <Link href="/spaces/469-franklin">469 Franklin</Link>.
        </p>
        <ul className={styles["groupList"]}>
          {groups.map((group) => (
            <li key={group.id}>
              <Link
                className={styles["group"]}
                href={`/cohorts/interest?group=${group.id}`}
                aria-label={`Register interest: ${group.name}`}
              >
                <div className={styles["groupSketch"]} aria-hidden="true">
                  <Sketch
                    crop={[700, 670, 470, 530]}
                    source="company-sketches"
                  />
                </div>
                <div className={styles["groupCopy"]}>
                  <h3>{group.name}</h3>
                  <p>{group.description}</p>
                </div>
                <span className={styles["interestAction"]}>
                  Register interest <ArrowRight aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <p className={styles["planning"]}>
          Cohorts start October 13, 2026. Open houses at 469 Franklin begin in
          late September; dates and times to be announced.
        </p>
      </section>
      <section
        className={styles["hostInvitation"]}
        aria-labelledby="host-cohort-heading"
      >
        <div className={styles["hostHeading"]}>
          <h2 id="host-cohort-heading">
            Your people.
            <br />
            Your cohort.
            <br />
            <span>Free.</span>
          </h2>
          <div className={styles["pennant"]} aria-hidden="true">
            <Sketch crop={[50, 470, 280, 330]} source="buffalo-sketches" />
          </div>
        </div>
        <p className={styles["hostLead"]}>
          Choose who it’s for and how you’ll meet.
        </p>
        <p className={styles["hostDetails"]}>
          Create a cohort, invite people, and manage meetings.
        </p>
        <Link className={styles["hostAction"]} href="/manage/cohorts?create=1">
          Create your cohort <ArrowRight aria-hidden />
        </Link>
      </section>
      <Link className={styles["about"]} href="/spaces">
        Explore Spaces · Beta <ArrowRight aria-hidden />
      </Link>
    </section>
  );
}
