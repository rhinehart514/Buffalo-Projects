"use client";

import Link from "next/link";
import { useState } from "react";

import styles from "./CityField.module.css";

import { BuffaloProjectsMark } from "@/components/public/BuffaloProjectsMark";
import { Button } from "@/components/ui/Button";

const STUDY_MODES = [
  {
    id: "explore",
    shortLabel: "Field",
    index: "00",
    title: "Buffalo",
    detail: "42.8864 N / 78.8784 W",
  },
  {
    id: "job",
    shortLabel: "Job",
    index: "J—014",
    title: "Design systems technologist",
    detail: "ARCA / source-owned opening",
  },
  {
    id: "event",
    shortLabel: "Event",
    index: "E—008",
    title: "Buffalo Open Coffee Club",
    detail: "Sep 08 / 07:30",
  },
  {
    id: "project",
    shortLabel: "Project",
    index: "P—003",
    title: "Public fabrication night",
    detail: "Owner-controlled / private",
  },
] as const;

export type StudyMode = (typeof STUDY_MODES)[number]["id"];

const FIELD_LABELS = [
  {
    mode: "job" as const,
    index: "J—014",
    title: "Design systems technologist",
    detail: "ARCA · 10 current openings",
    position: "job",
  },
  {
    mode: "event" as const,
    index: "E—008",
    title: "Open Coffee Club",
    detail: "Tue · 07:30 · Seneca One",
    position: "event",
  },
  {
    mode: "project" as const,
    index: "P—003",
    title: "Public fabrication night",
    detail: "One unresolved owner decision",
    position: "project",
  },
] as const;

const PROJECT_STEPS = [
  {
    index: "01",
    label: "Purpose named",
    detail: "A useful, public first build—not a membership event.",
    state: "complete",
  },
  {
    index: "02",
    label: "People found",
    detail: "Three makers can bring real work and make the format testable.",
    state: "complete",
  },
  {
    index: "03",
    label: "Host + date",
    detail: "The owner still needs to confirm authority, access, and time.",
    state: "active",
  },
  {
    index: "04",
    label: "Room prepared",
    detail: "Equipment, safety, cancellation, and follow-through remain gated.",
    state: "blocked",
  },
  {
    index: "05",
    label: "First useful result",
    detail: "No outcome is claimed before the work happens.",
    state: "future",
  },
] as const;

function ExploreField({
  selectMode,
}: {
  selectMode: (mode: StudyMode) => void;
}) {
  return (
    <section
      className={`${styles["modeStage"]} ${styles["exploreField"]}`}
      role="tabpanel"
      id="city-field-panel-explore"
      aria-labelledby="city-field-tab-explore"
    >
      <svg
        className={styles["streetPlot"]}
        viewBox="0 0 1440 820"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M-40 630 C180 540 330 505 510 390 S820 155 1080 90 S1370 55 1490 10" />
        <path d="M60 90 C270 200 390 280 510 390 S690 610 790 880" />
        <path d="M250 -40 C310 150 385 275 510 390 S830 510 1120 530 S1370 615 1490 720" />
        <path d="M-60 350 C170 345 335 370 510 390 S840 385 1040 315 S1310 210 1500 250" />
        <path d="M900 -60 C850 140 785 275 710 420 S610 690 560 870" />
        <path d="M1120 -20 C1080 180 1090 370 1120 530 S1190 740 1240 860" />
        <circle cx="510" cy="390" r="6" />
        <circle cx="840" cy="385" r="6" />
        <circle cx="1120" cy="530" r="6" />
      </svg>

      <div className={styles["fieldTitle"]}>
        <p>BUFFALO / COORDINATE INSTRUMENT</p>
        <h1 aria-label="City Field">
          CITY
          <br />
          FIELD
        </h1>
        <span>
          Move through what is current, attributable, and possible here.
        </span>
      </div>

      <span className={`${styles["mapWord"]} ${styles["lakeWord"]}`}>ERIE</span>
      <span className={`${styles["mapWord"]} ${styles["riverWord"]}`}>
        NIAGARA RIVER
      </span>
      <span className={`${styles["mapWord"]} ${styles["northWord"]}`}>
        NORTH BUFFALO
      </span>
      <span className={`${styles["mapWord"]} ${styles["eastWord"]}`}>
        EAST SIDE
      </span>
      <span className={`${styles["mapWord"]} ${styles["downtownWord"]}`}>
        DOWNTOWN
      </span>

      <div
        className={styles["spatialLabels"]}
        aria-label="Objects in this field"
      >
        {FIELD_LABELS.map((label) => (
          <Button
            key={label.mode}
            variant="ghost"
            size="content"
            className={`${styles["spatialLabel"]} ${styles[`spatial-${label.position}`]}`}
            onClick={() => selectMode(label.mode)}
            aria-label={`Inspect ${label.title}`}
          >
            <i aria-hidden="true" />
            <span>{label.index}</span>
            <strong>{label.title}</strong>
            <small>{label.detail}</small>
          </Button>
        ))}
      </div>

      <div className={styles["coordinateEdge"]} aria-hidden="true">
        <span>42.8864° N</span>
        <span>78.8784° W</span>
        <span>AS OF / SEP 04 / 2026</span>
      </div>

      <div className={styles["fieldRuler"]} aria-label="Time and sector ruler">
        <div className={styles["timeScale"]}>
          <span>06:00</span>
          <span>09:00</span>
          <span>12:00</span>
          <span>15:00</span>
          <span>18:00</span>
          <span>21:00</span>
        </div>
        <div className={styles["sectorScale"]}>
          <span>MAKE / 03</span>
          <span>WORK / 14</span>
          <span>GATHER / 08</span>
          <span>LEARN / 05</span>
        </div>
      </div>
    </section>
  );
}

function JobDossier() {
  return (
    <section
      className={`${styles["modeStage"]} ${styles["jobDossier"]}`}
      role="tabpanel"
      id="city-field-panel-job"
      aria-labelledby="city-field-tab-job"
    >
      <div className={styles["jobIndex"]} aria-hidden="true">
        J—014
      </div>
      <header className={styles["jobHeading"]}>
        <p>CURRENT OPENING / SOURCE CHECKED AUG 26</p>
        <h1>Design systems technologist</h1>
        <div>
          <strong>ARCA</strong>
          <span>Buffalo, New York</span>
          <span>Full time</span>
        </div>
      </header>

      <dl className={styles["jobFacts"]}>
        <div>
          <dt>Source</dt>
          <dd>Organization-owned listing</dd>
        </div>
        <div>
          <dt>Geography</dt>
          <dd>Verified Buffalo office</dd>
        </div>
        <div>
          <dt>Compensation</dt>
          <dd>Not published</dd>
        </div>
        <div>
          <dt>Freshness</dt>
          <dd>9 days since source check</dd>
        </div>
      </dl>

      <div className={styles["jobBody"]}>
        <section aria-labelledby="job-study-brief">
          <p>01 / THE WORK</p>
          <h2 id="job-study-brief">
            Build the visual systems behind physical, technical work.
          </h2>
          <p>
            The role connects interface standards, prototypes, and production
            details. The employer controls requirements, application review, and
            the hiring decision.
          </p>
        </section>
        <section aria-labelledby="job-study-evidence">
          <p>02 / EVIDENCE TO CHECK</p>
          <h2 id="job-study-evidence">Three facts change the decision.</h2>
          <ol>
            <li>
              <span>01</span>What proportion of the work reaches production?
            </li>
            <li>
              <span>02</span>Which systems does this person own directly?
            </li>
            <li>
              <span>03</span>What compensation range has the source omitted?
            </li>
          </ol>
        </section>
      </div>

      <footer className={styles["sourceBand"]}>
        <p>
          <span>SOURCE AUTHORITY</span>
          ARCA owns the opening and every consequential decision.
        </p>
        <Link href="/jobs">
          Open live Jobs <span aria-hidden="true">↗</span>
        </Link>
      </footer>
    </section>
  );
}

function EventPoster() {
  return (
    <section
      className={`${styles["modeStage"]} ${styles["eventPoster"]}`}
      role="tabpanel"
      id="city-field-panel-event"
      aria-labelledby="city-field-tab-event"
    >
      <div className={styles["eventDate"]}>
        <span>SEP</span>
        <strong>08</strong>
        <small>TUESDAY / 2026</small>
      </div>

      <header className={styles["eventHeading"]}>
        <p>E—008 / INDEPENDENTLY HOSTED</p>
        <h1>BUFFALO OPEN COFFEE CLUB</h1>
        <span>People building companies meet before the workday starts.</span>
      </header>

      <div className={styles["eventClock"]} aria-label="Event time">
        <span>DOORS</span>
        <strong>07:30</strong>
        <small>AM / EASTERN</small>
      </div>

      <div className={styles["eventPlace"]}>
        <p>PLACE / EXACT</p>
        <strong>SENECA ONE</strong>
        <span>1 Seneca Street · Buffalo</span>
      </div>

      <div className={styles["eventRhythm"]} aria-hidden="true">
        <span>ARRIVE</span>
        <i />
        <span>MEET</span>
        <i />
        <span>LEAVE WITH A NEXT MOVE</span>
      </div>

      <footer className={styles["eventSource"]}>
        <p>
          <span>HOST</span>
          Buffalo Open Coffee Club and BootSector control the event, schedule,
          and attendance decisions.
        </p>
        <Link href="/events">
          Open live Events <span aria-hidden="true">↗</span>
        </Link>
      </footer>
    </section>
  );
}

function ProjectTrajectory() {
  return (
    <section
      className={`${styles["modeStage"]} ${styles["projectTrajectory"]}`}
      role="tabpanel"
      id="city-field-panel-project"
      aria-labelledby="city-field-tab-project"
    >
      <header className={styles["projectHeading"]}>
        <p>P—003 / ACTIVE PROJECT / PRIVATE STUDY DATA</p>
        <h1>Make a public fabrication night possible.</h1>
        <span>Owned by you · one current move · no outcome claimed</span>
      </header>

      <div className={styles["projectMove"]}>
        <span>NEXT MOVE / 03</span>
        <strong>Confirm the Host, date, and operating authority.</strong>
        <p>Everything after this point depends on a real owner saying yes.</p>
      </div>

      <ol className={styles["trajectory"]}>
        {PROJECT_STEPS.map((step) => (
          <li key={step.index} data-state={step.state}>
            <span>{step.index}</span>
            <i aria-hidden="true" />
            <div>
              <strong>{step.label}</strong>
              <small>{step.detail}</small>
            </div>
          </li>
        ))}
      </ol>

      <div className={styles["projectReadout"]}>
        <span>2 / 5 RESOLVED</span>
        <span>1 OWNER DECISION OPEN</span>
        <span>0 RESULTS CLAIMED</span>
      </div>
    </section>
  );
}

export function CityField({
  initialMode = "explore",
}: {
  initialMode?: StudyMode;
}) {
  const [mode, setMode] = useState<StudyMode>(initialMode);
  const activeMode =
    STUDY_MODES.find((item) => item.id === mode) ?? STUDY_MODES[0];

  return (
    <main
      className={`bp-system ${styles["page"]}`}
      data-city-field
      data-mode={mode}
      data-material={mode === "project" ? "workspace" : undefined}
    >
      <header className={styles["identityRibbon"]}>
        <Link
          href="/"
          className={styles["brand"]}
          aria-label="Buffalo Projects home"
        >
          <BuffaloProjectsMark className={styles["brandMark"]} />
          <span>
            <strong>BP / CITY FIELD</strong>
            <small>INTERNAL STUDY</small>
          </span>
        </Link>

        <div
          className={styles["modeControls"]}
          role="tablist"
          aria-label="City Field study states"
        >
          {STUDY_MODES.map((item) => (
            <Button
              key={item.id}
              variant="ghost"
              size="content"
              role="tab"
              aria-label={`${item.index} ${item.shortLabel}`}
              id={`city-field-tab-${item.id}`}
              aria-selected={item.id === mode}
              aria-controls={`city-field-panel-${item.id}`}
              onClick={() => setMode(item.id)}
            >
              <span>{item.index}</span>
              <strong>{item.shortLabel}</strong>
            </Button>
          ))}
        </div>

        <p className={styles["activeIdentity"]} aria-live="polite">
          <span>{activeMode.index}</span>
          <strong>{activeMode.title}</strong>
          <small>{activeMode.detail}</small>
        </p>
      </header>

      {mode === "explore" ? <ExploreField selectMode={setMode} /> : null}
      {mode === "job" ? <JobDossier /> : null}
      {mode === "event" ? <EventPoster /> : null}
      {mode === "project" ? <ProjectTrajectory /> : null}
    </main>
  );
}
