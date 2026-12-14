"use client";

import styles from "./HealthOpen.module.css";

import { Button } from "@/components/ui/Button";
import { Collapsible } from "@/components/ui/Collapsible";
import { StatusWord, type TelemetryTone } from "@/components/ui/StatusWord";
import { kindMarks, markWords } from "@/profile/marks";
import type {
  HealthCheck,
  HealthFunding,
  HealthPart,
  HealthUrgent,
  ProjectHealth,
} from "@/projectRecord/health";

/*
 * A project's health opened up (docs/product.md, 12/14): the few things
 * costing it most, then each part as lines of its checks, every check saying
 * what its source showed.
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
  counted,
  onConnect,
}: {
  check: HealthCheck;
  /** False under a part its Stage doesn't count yet: a fact, never a loss. */
  counted: boolean;
  onConnect: () => void;
}) {
  const state = STATE[check.state];
  const tone = counted ? state.tone : "idle";
  return (
    <li className={styles["check"]} data-state={check.state}>
      <span className={styles["fact"]}>
        {check.fact ?? `Read from ${fillWords(check)}`}
      </span>
      <StatusWord status={tone} className={styles["state"]}>
        {check.state === "partly"
          ? `${Math.round(check.earned * 100)}%`
          : state.word}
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
          {/* Not counted yet: no number, so nothing reads as a loss. */}
          {part.score === null || !part.expected ? "–" : part.score}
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
            <CheckLine
              key={check.id}
              check={check}
              counted={part.expected}
              onConnect={onConnect}
            />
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

const URGENT: Readonly<
  Record<HealthUrgent["why"], { tone: TelemetryTone; word: string }>
> = {
  quiet: { tone: "building", word: "Quiet" },
  broken: { tone: "failed", word: "Broken" },
  "not-connected": { tone: "idle", word: "Not connected" },
  slowing: { tone: "building", word: "Slowing" },
  "below-the-bar": { tone: "queued", word: "Below the bar" },
};

/** One urgent thing: why, the fact, and the points it costs. */
function UrgentLine({
  urgent,
  onConnect,
}: {
  urgent: HealthUrgent;
  onConnect: () => void;
}) {
  const why = URGENT[urgent.why];
  return (
    <li className={styles["urgent"]}>
      <StatusWord status={why.tone} className={styles["why"]}>
        {why.word}
      </StatusWord>
      <span className={styles["fact"]}>
        {urgent.fact}
        {urgent.why === "not-connected" ? (
          <>
            {" · "}
            <Button variant="link" size="xs" onClick={onConnect}>
              Connect
            </Button>
          </>
        ) : null}
      </span>
      <span className={styles["cost"]}>
        −{urgent.points} {urgent.points === 1 ? "point" : "points"}
      </span>
    </li>
  );
}

/**
 * A project's health on its own page: only what is urgent (at most three
 * things, each with what it costs), then every check folded away.
 */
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
  const checks = parts.reduce((n, p) => n + p.checks.length, 0);
  return (
    <section className={styles["health"]} aria-labelledby="health-head">
      <h2 id="health-head" className={styles["name"]}>
        {health.score === null
          ? "Health is scored from Building"
          : `What costs its health most, at ${STAGE_WORD[health.stage]}`}
      </h2>
      {health.score === null ? null : health.urgent.length ? (
        <ul className={styles["urgents"]}>
          {health.urgent.map((urgent) => (
            <UrgentLine
              key={urgent.why + urgent.fact}
              urgent={urgent}
              onConnect={onConnect}
            />
          ))}
        </ul>
      ) : (
        <p className={styles["says"]}>
          Nothing urgent: every check its Stage asks for is at least halfway to
          its bar.
        </p>
      )}
      {funding ? <p className={styles["says"]}>{funding}</p> : null}
      {checks ? (
        <Collapsible.Root>
          <Collapsible.Trigger
            render={<Button variant="link" size="xs" />}
            className={styles["more"]}
          >
            Every check ({checks}) and how it is worked out
          </Collapsible.Trigger>
          <Collapsible.Panel hiddenUntilFound className={styles["panel"]}>
            <p className={styles["bar"]}>
              Each check earns up to full marks on a sliding scale; full marks
              are set where few projects reach them. A part its Stage expects
              with no source scores 0. Formula {health.formula}.
            </p>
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
          </Collapsible.Panel>
        </Collapsible.Root>
      ) : null}
    </section>
  );
}
