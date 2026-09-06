"use client";

import Link from "next/link";
import { useRef, useState, type RefObject } from "react";

import styles from "./LivingScore.module.css";

import { BuffaloProjectsMark } from "@/components/public/BuffaloProjectsMark";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export type Movement = "intent" | "paths" | "opportunity" | "return";
type ProgressStatus = "working" | "stuck" | "moved";

interface MovementProps {
  headingRef: RefObject<HTMLHeadingElement | null>;
  transitionTo: (movement: Movement) => void;
}

const MOVEMENTS = [
  { id: "intent", number: "01", label: "Intent" },
  { id: "paths", number: "02", label: "Local paths" },
  { id: "opportunity", number: "03", label: "Selected path" },
  { id: "return", number: "04", label: "Project return" },
] as const satisfies readonly {
  id: Movement;
  number: string;
  label: string;
}[];

const STATUS_MESSAGES: Record<ProgressStatus, string> = {
  working:
    "Working records the current state. Nothing is published or sent to the source owner.",
  stuck:
    "Stuck would ask what is blocking the work before proposing a different next move.",
  moved:
    "Moved forward records a reported change. It does not claim an independently observed Result.",
};

function IntentMovement({ headingRef, transitionTo }: MovementProps) {
  return (
    <article className={styles["intentMovement"]}>
      <p className={styles["movementIndex"]}>
        First movement · working context
      </p>
      <div className={styles["intentPrompt"]}>
        <h1 id="movement-heading" ref={headingRef} tabIndex={-1}>
          What are you trying to move?
        </h1>
        <blockquote>
          Turn a low-cost classroom air sensor into a field-tested pilot before
          winter.
        </blockquote>
        <p className={styles["supportingCopy"]}>
          Describe the change, attach what already exists, or bring a portable
          Brief. Buffalo Projects can look for the local paths that matter.
        </p>
        <div className={styles["actionLine"]}>
          <Button
            variant="ghost"
            size="content"
            type="button"
            onClick={() => transitionTo("paths")}
          >
            Compile local paths
            <span aria-hidden="true">→</span>
          </Button>
        </div>
      </div>
      <aside className={styles["marginNote"]} aria-label="Retention boundary">
        <strong>Not retained</strong>
        <span>
          This is an ephemeral working context. The synthetic study input is
          fixed so the four compositions remain comparable.
        </span>
      </aside>
    </article>
  );
}

function PathsMovement({ headingRef, transitionTo }: MovementProps) {
  return (
    <article className={styles["pathsMovement"]}>
      <header className={styles["movementIntro"]}>
        <p className={styles["movementIndex"]}>
          Compiled local paths · study records
        </p>
        <h1 id="movement-heading" ref={headingRef} tabIndex={-1}>
          Three paths could move this work.
        </h1>
        <p>
          The strongest path comes first. Each line keeps its source, observed
          time, and uncertainty attached.
        </p>
      </header>

      <ol className={styles["pathScore"]}>
        <li className={styles["pathOne"]}>
          <div className={styles["pathCopy"]}>
            <span>Strongest next move</span>
            <Button
              variant="ghost"
              size="content"
              type="button"
              onClick={() => transitionTo("opportunity")}
            >
              Northline Hardware Voucher
            </Button>
            <p>
              Prototype materials plus a validation review could remove the
              immediate testing constraint.
            </p>
          </div>
          <p className={styles["sourceNote"]}>
            Northline Manufacturing Fund · observed Sep 4 · synthetic source
          </p>
        </li>
        <li className={styles["pathTwo"]}>
          <div className={styles["pathCopy"]}>
            <span>Supporting path</span>
            <strong>Lakeworks environmental test bench</strong>
            <p>
              A controlled chamber can test enclosure and sensor drift before a
              school pilot.
            </p>
          </div>
          <p className={styles["sourceNote"]}>
            Lakeworks Lab · observed Sep 3 · access schedule unconfirmed
          </p>
        </li>
        <li className={styles["pathThree"]}>
          <div className={styles["pathCopy"]}>
            <span>Conditional path</span>
            <strong>West Side pilot office hours</strong>
            <p>
              A source-owner review could clarify procurement and classroom
              safety requirements.
            </p>
          </div>
          <p className={styles["sourceNote"]}>
            Pilot Office · observed Sep 2 · next session not verified
          </p>
        </li>
      </ol>

      <p className={styles["studyBoundary"]}>
        These are fixed synthetic records for interface evaluation, not live
        Buffalo opportunities.
      </p>
    </article>
  );
}

function OpportunityMovement({ headingRef, transitionTo }: MovementProps) {
  return (
    <article className={styles["opportunityMovement"]}>
      <header className={styles["selectedPrelude"]}>
        <p className={styles["movementIndex"]}>
          Selected source-owned opportunity
        </p>
        <p>
          The selected path expands in place. The rest of the score recedes
          without moving evidence or authority out of context.
        </p>
      </header>

      <section className={styles["decisionPassage"]}>
        <p className={styles["passageSource"]}>
          Northline Manufacturing Fund · synthetic study source
        </p>
        <h1 id="movement-heading" ref={headingRef} tabIndex={-1}>
          Northline Hardware Voucher
        </h1>
        <p className={styles["decisionStatement"]}>
          Confirm whether controlled lab testing counts as field validation
          before spending time on the application.
        </p>

        <dl className={styles["opportunityFacts"]}>
          <div>
            <dt>Window</dt>
            <dd>Closes Sep 18</dd>
          </div>
          <div>
            <dt>Possible support</dt>
            <dd>Up to $5,000</dd>
          </div>
          <div>
            <dt>Observed</dt>
            <dd>Sep 4, 2026</dd>
          </div>
        </dl>

        <div className={styles["passageActions"]}>
          <Button
            variant="ghost"
            size="content"
            type="button"
            onClick={() => transitionTo("return")}
          >
            Keep this path with the Project
          </Button>
          <Button
            variant="ghost"
            size="content"
            type="button"
            onClick={() => transitionTo("paths")}
          >
            Return to local paths
          </Button>
        </div>
      </section>

      <aside
        className={styles["authorityNote"]}
        aria-label="Authority boundary"
      >
        <strong>Decision owner</strong>
        <span>
          Northline controls eligibility, terms, and funding decisions. Buffalo
          Projects has not applied or claimed a Result.
        </span>
      </aside>
    </article>
  );
}

function ReturnMovement({ headingRef }: Pick<MovementProps, "headingRef">) {
  const [status, setStatus] = useState<ProgressStatus | null>(null);

  return (
    <article className={styles["returnMovement"]}>
      <header className={styles["projectPrelude"]}>
        <p className={styles["movementIndex"]}>
          Block Air · private Project · on this device
        </p>
        <h1 id="movement-heading" ref={headingRef} tabIndex={-1}>
          A deadline moved. Your next move changed.
        </h1>
      </header>

      <section
        className={styles["insertedDelta"]}
        aria-labelledby="delta-title"
      >
        <p>Inserted Sep 4 · observed source change</p>
        <h2 id="delta-title">Eight more days are available.</h2>
        <div className={styles["changedValue"]}>
          <del>Application closes Sep 18.</del>
          <ins>Application now closes Sep 26.</ins>
        </div>
        <p>
          The added time makes a Lakeworks bench test possible before the
          application is due.
        </p>
      </section>

      <section className={styles["currentMove"]} aria-labelledby="move-title">
        <p>Strongest current move</p>
        <h2 id="move-title">
          Reserve one test-bench session before asking Northline to review the
          validation plan.
        </h2>
        <p>Recommendation only. No reservation or application has been made.</p>
      </section>

      <fieldset className={styles["progressCheck"]}>
        <legend>How is this going?</legend>
        <div className={styles["statusChoices"]}>
          <label>
            <Input
              type="radio"
              name="project-progress"
              value="working"
              checked={status === "working"}
              onChange={() => setStatus("working")}
            />
            <span>Working</span>
          </label>
          <label>
            <Input
              type="radio"
              name="project-progress"
              value="stuck"
              checked={status === "stuck"}
              onChange={() => setStatus("stuck")}
            />
            <span>Stuck</span>
          </label>
          <label>
            <Input
              type="radio"
              name="project-progress"
              value="moved"
              checked={status === "moved"}
              onChange={() => setStatus("moved")}
            />
            <span>Moved forward</span>
          </label>
        </div>
        <p
          className={styles["statusResponse"]}
          role="status"
          aria-live="polite"
        >
          {status
            ? STATUS_MESSAGES[status]
            : "One small response can change the next Brief. It is not an engagement score."}
        </p>
      </fieldset>

      <p className={styles["returnBoundary"]}>
        Nothing here is public. A progress response would require a separate
        choice before it refreshes the next Brief.
      </p>
    </article>
  );
}

export function LivingScore({
  initialMovement = "intent",
}: {
  initialMovement?: Movement;
}) {
  const [movement, setMovement] = useState<Movement>(initialMovement);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const transitionTo = (nextMovement: Movement) => {
    setMovement(nextMovement);
    window.requestAnimationFrame(() => headingRef.current?.focus());
  };

  return (
    <main
      className={`bp-system ${styles["page"]}`}
      data-movement={movement}
      data-living-score
    >
      <header className={styles["studyHeader"]}>
        <Link href="/" aria-label="Buffalo Projects home">
          <BuffaloProjectsMark className={styles["mark"]} />
        </Link>
        <div>
          <strong>Living Score</strong>
          <span>Interface study · fixed synthetic content</span>
        </div>
      </header>

      <nav
        className={styles["movementControls"]}
        aria-label="Living Score states"
      >
        <ol>
          {MOVEMENTS.map((candidate) => (
            <li key={candidate.id}>
              <Button
                variant="ghost"
                size="content"
                type="button"
                aria-label={`${candidate.number}: ${candidate.label}`}
                aria-pressed={movement === candidate.id}
                onClick={() => transitionTo(candidate.id)}
              >
                <span>{candidate.number}</span>
                {candidate.label}
              </Button>
            </li>
          ))}
        </ol>
      </nav>

      <p className={styles["stateAnnouncement"]} aria-live="polite">
        Showing{" "}
        {MOVEMENTS.find((candidate) => candidate.id === movement)?.label}
      </p>

      <section className={styles["score"]} aria-labelledby="movement-heading">
        <span className={styles["verticalMeasure"]} aria-hidden="true" />
        <div key={movement} className={styles["movement"]}>
          {movement === "intent" ? (
            <IntentMovement
              headingRef={headingRef}
              transitionTo={transitionTo}
            />
          ) : null}
          {movement === "paths" ? (
            <PathsMovement
              headingRef={headingRef}
              transitionTo={transitionTo}
            />
          ) : null}
          {movement === "opportunity" ? (
            <OpportunityMovement
              headingRef={headingRef}
              transitionTo={transitionTo}
            />
          ) : null}
          {movement === "return" ? (
            <ReturnMovement headingRef={headingRef} />
          ) : null}
        </div>
      </section>
    </main>
  );
}
