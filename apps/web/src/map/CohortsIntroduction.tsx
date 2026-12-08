"use client";

import { useEffect, useRef } from "react";

import styles from "./CohortsIntroduction.module.css";
import { Sketch } from "./OrganizationIllustration";

import { Link } from "@/components/common/Link";
import { NextNightDate } from "@/components/public/cohort/NextNightDate";
import { Button } from "@/components/ui/Button";
import { ArrowLeft, ArrowRight } from "@/icons";
import { OPEN_COHORT_INTEREST } from "@/incubator/openCohort";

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
    // Escape anywhere inside the view returns to the map; Back is the explicit control.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <section
      id="map-results"
      tabIndex={-1}
      className={styles["cohortsView"]}
      aria-label="Tuesday nights"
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
            Tuesday
            <br />
            nights.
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
        <h2 id="cohort-groups-heading">
          Two starting points. Groups form around the people.
        </h2>
        <p className={styles["muted"]}>
          In person at{" "}
          <a
            href={OPEN_COHORT_INTEREST.operatorSite}
            target="_blank"
            rel="noreferrer"
          >
            469 Franklin
          </a>
          , independently operated.
        </p>
        <ul className={styles["groupList"]}>
          {groups.map((group) => (
            <li key={group.id}>
              <Link
                className={styles["group"]}
                href={`/tuesdays?group=${group.id}#interest`}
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
          Every Tuesday, 6–9 pm, at 469 Franklin. Free; just come.
          <NextNightDate />
        </p>
        <p className={styles["planning"]}>{OPEN_COHORT_INTEREST.otherDays}</p>
      </section>
      <Link className={styles["about"]} href="/tuesdays">
        About Tuesday nights <ArrowRight aria-hidden />
      </Link>
    </section>
  );
}
