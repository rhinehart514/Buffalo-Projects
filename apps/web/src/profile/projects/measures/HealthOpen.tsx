"use client";

import styles from "./HealthOpen.module.css";

import { Button } from "@/components/ui/Button";
import { StatusWord, type TelemetryTone } from "@/components/ui/StatusWord";
import { kindMarks, markWords } from "@/profile/marks";
import type {
  HealthCheck,
  HealthFunding,
  HealthPart,
  ProjectHealth,
} from "@/projectRecord/health";

/*
 * A project's health opened up (docs/product.md, 12/14): the score, then each
 * part as lines of its checks, every check saying what its source showed.
 * Facts only: a check never says what to do, and one no source answers names
 * the sources that would.
 */

const STAGE_WORD = {
  idea: "Idea",
  building: "Building",
  live: "Live",
  used: "Used",
  paid: "Paid",
} as const;

const STATE: Readonly<
  Record<HealthCheck["state"], { tone: TelemetryTone; word: string }>
> = {
  met: { tone: "done", word: "Met" },
  partly: { tone: "building", word: "Partly" },
  "not-met": { tone: "failed", word: "Not yet" },
  "no-source": { tone: "idle", word: "No source" },
};

/** "GitHub", "Plausible or Stripe": the sources that would answer a check. */
function fillWords(...checks: readonly HealthCheck[]): string {
  return markWords(kindMarks(checks.flatMap((c) => c.fills))).replace(
    / and ([^,]+)$/u,
    " or $1",
  );
}

function CheckLine({
  check,
  onConnect,
}: {
  check: HealthCheck;
  onConnect: () => void;
}) {
  const state = STATE[check.state];
  return (
    <li className={styles["check"]} data-state={check.state}>
      <span className={styles["fact"]}>
        {check.fact ?? `Read from ${fillWords(check)}`}
      </span>
      <StatusWord status={state.tone} className={styles["state"]}>
        {state.word}
      </StatusWord>
      <span className={styles["bar"]}>
        Full marks: {check.label.charAt(0).toLowerCase()}
        {check.label.slice(1)}
        {check.state === "no-source" ? (
          <>
            {" · "}
            <Button variant="link" size="xs" onClick={onConnect}>
              Connect
            </Button>
          </>
        ) : null}
      </span>
    </li>
  );
}

function PartBlock({
  part,
  stage,
  onConnect,
}: {
  part: HealthPart;
  stage: ProjectHealth["stage"];
  onConnect: () => void;
}) {
  return (
    <section className={styles["part"]} aria-label={part.label}>
      <h3 className={styles["partHead"]}>
        <span>{part.label}</span>
        <span className={styles["partScore"]}>
          {part.score === null ? "–" : part.score}
        </span>
      </h3>
      {part.expected ? null : (
        <p className={styles["bar"]}>Not counted at {STAGE_WORD[stage]}.</p>
      )}
      {part.score === null ? (
        // No source answers any check: one line names what would.
        <p className={styles["fact"]}>
          Read from {fillWords(...part.checks)}
          {" · "}
          <Button variant="link" size="xs" onClick={onConnect}>
            Connect
          </Button>
        </p>
      ) : (
        <ul className={styles["checks"]}>
          {part.checks.map((check) => (
            <CheckLine key={check.id} check={check} onConnect={onConnect} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** The funding programs beside the score, never in it. */
function fundingLine(funding: HealthFunding): string | null {
  if (!funding.open) {
    return null;
  }
  const meets = `Its confirmed facts meet the stated rules of ${funding.meets} of ${funding.open} open funding programs`;
  return funding.unknown
    ? `${meets}; ${funding.unknown} more ask a fact it hasn’t confirmed.`
    : `${meets}.`;
}

export function HealthOpen({
  health,
  onConnect,
}: {
  health: ProjectHealth;
  /** Opens Sources on this page. */
  onConnect: () => void;
}) {
  const funding = health.funding ? fundingLine(health.funding) : null;
  const parts = [
    ...health.parts.filter((p) => p.expected),
    ...health.parts.filter((p) => !p.expected),
  ];
  return (
    <section className={styles["health"]} aria-label="Health">
      <div className={styles["head"]}>
        <h2 className={styles["name"]}>Health</h2>
        <p className={styles["score"]}>
          {health.score === null ? "–" : health.score}
          <span className={styles["of"]}>
            {health.score === null ? "" : " of 100"}
          </span>
        </p>
        <p className={styles["says"]}>
          {health.expected === 0
            ? "Scored from Building, once a source reads progress."
            : `${health.scored} of ${health.expected} ${health.expected === 1 ? "part" : "parts"} a ${STAGE_WORD[health.stage]} project is measured on ${health.scored === 1 ? "has" : "have"} a source.`}
        </p>
        {funding ? <p className={styles["says"]}>{funding}</p> : null}
      </div>
      <div className={styles["parts"]}>
        {parts.map((part) => (
          <PartBlock
            key={part.id}
            part={part}
            stage={health.stage}
            onConnect={onConnect}
          />
        ))}
      </div>
    </section>
  );
}
