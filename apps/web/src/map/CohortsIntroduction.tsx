"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import styles from "./CohortsIntroduction.module.css";
import { Sketch } from "./OrganizationIllustration";

import { Button } from "@/components/ui/Button";
import { ArrowRight, MapPin, Plus, X } from "@/icons";

export function CohortsIntroduction({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [hosting, setHosting] = useState(false);
  const [about, setAbout] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (open) {
      headingRef.current?.focus({ preventScroll: true });
    }
  }, [about, hosting, open]);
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
        Back to map <X aria-hidden />
      </Button>
      {about ? (
        <div className={styles["copy"]}>
          <p className={styles["topline"]}>Beta</p>
          <h1 ref={headingRef} tabIndex={-1} className={styles["title"]}>
            Spaces
          </h1>
          <p className={styles["intro"]}>
            We’re building Spaces for free or low-cost cohorts and events, with
            one schedule shared on Buffalo Projects and your own website.
          </p>
          <div className={styles["hosting"]}>
            <Link href="/spaces/register">
              Register your space <ArrowRight aria-hidden />
            </Link>
            <Link href="/spaces/469-franklin">Explore 469 Franklin</Link>
            <Button
              variant="ghost"
              size="content"
              onClick={() => setAbout(false)}
            >
              Back to cohorts
            </Button>
          </div>
        </div>
      ) : hosting ? (
        <div className={styles["copy"]}>
          <p className={styles["topline"]}>Hosting with Spaces</p>
          <h1 ref={headingRef} tabIndex={-1} className={styles["title"]}>
            Run your own cohort
          </h1>
          <p className={styles["intro"]}>
            Create your cohort, invite participants, and manage your meetings.
          </p>
          <div className={styles["hosting"]}>
            <Link href="/manage/cohorts">
              Create or manage a cohort <ArrowRight aria-hidden />
            </Link>
            <Button
              variant="ghost"
              size="content"
              onClick={() => setHosting(false)}
            >
              Back to cohorts
            </Button>
          </div>
        </div>
      ) : (
        <div className={styles["copy"]}>
          <p className={styles["topline"]}>Buffalo Projects · Live</p>
          <h1 ref={headingRef} tabIndex={-1} className={styles["title"]}>
            Cohorts
          </h1>
          <p className={styles["intro"]}>
            Bring a bottleneck to work through with other people. In person. No
            selling.
          </p>
          <div className={styles["cohorts"]}>
            <div className={styles["cohort"]}>
              <div className={styles["people"]} data-scene="startup">
                <Sketch crop={[700, 670, 470, 530]} source="company-sketches" />
              </div>
              <div>
                <h3>Startup people</h3>
                <span>469 Franklin</span>
              </div>
            </div>
            <div className={styles["cohort"]}>
              <div className={styles["people"]} data-scene="business">
                <Sketch crop={[700, 670, 470, 375]} source="company-sketches" />
                <div className={styles["pennant"]}>
                  <Sketch
                    crop={[50, 470, 280, 330]}
                    source="buffalo-sketches"
                  />
                </div>
              </div>
              <div>
                <h3>Business leaders</h3>
                <span>469 Franklin</span>
              </div>
            </div>
          </div>
          <p className={styles["note"]}>
            <MapPin aria-hidden />
            <span>Two in-person cohorts run by Buffalo Projects.</span>
          </p>
          <Button
            variant="primary"
            size="content"
            className={styles["host"]}
            onClick={() => setHosting((current) => !current)}
          >
            <Plus aria-hidden /> Run your own cohort
          </Button>
          <Button
            variant="ghost"
            size="content"
            className={styles["about"]}
            onClick={() => setAbout(true)}
          >
            Spaces · Beta <ArrowRight aria-hidden />
          </Button>
        </div>
      )}
    </section>
  );
}
