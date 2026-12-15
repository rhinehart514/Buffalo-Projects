"use client";

import { useState } from "react";

import styles from "./HealthOpen.module.css";

import { Link } from "@/components/common/Link";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Collapsible } from "@/components/ui/Collapsible";
import { StatusWord, type TelemetryTone } from "@/components/ui/StatusWord";
import { kindMarks, markWords } from "@/profile/marks";
import { SourceAdder } from "@/profile/projects/panes";
import type {
  HealthCheck,
  HealthFunding,
  HealthGap,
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
  onConnect: (() => void) | null;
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
        {check.state === "no-source" && onConnect ? (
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
  onConnect: (() => void) | null;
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
          {onConnect ? (
            <>
              {" · "}
              <Button variant="link" size="xs" onClick={onConnect}>
                Connect
              </Button>
            </>
          ) : null}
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

/** Where sources that aren't a repo or a site are connected. */
const SOURCES_HREF = "/sources";

/** Shown before "N more": the list stays short. */
const SHOWN = 5;

/**
 * The one move that answers a gap, from the moves the app already has: a
 * repo or site is added right here; a visitor counter or payments connect
 * on Sources. Only a source that is missing has a move; work does not.
 */
type Fix =
  | { readonly kind: "add"; readonly word: string; readonly repos: boolean }
  | { readonly kind: "sources"; readonly word: string };

function fixOf(gap: HealthGap): Fix | null {
  if (gap.why !== "not-connected") {
    return null;
  }
  const fills = new Set<string>(gap.fills);
  if (fills.has("repo") || fills.has("deploy")) {
    return { kind: "add", word: "Add its repo", repos: true };
  }
  if (fills.has("site")) {
    return { kind: "add", word: "Add its site", repos: false };
  }
  if (fills.has("analytics")) {
    return { kind: "sources", word: "Connect a visitor counter" };
  }
  if (fills.has("payments")) {
    return { kind: "sources", word: "Connect payments" };
  }
  return { kind: "sources", word: "Connect a source" };
}

/** The owner's moves; absent, the list is facts only. */
export interface HealthFixes {
  readonly projectId: string;
  /** A source was added here: read the project again. */
  readonly onAdded: () => void;
  /** Opens Sources in its settings, for a check folded away. */
  readonly onConnect: () => void;
}

/** One thing holding the score back: the points, why, the fact, its fix. */
function GapLine({
  gap,
  fixes,
  open,
  onOpen,
}: {
  gap: HealthGap;
  fixes: HealthFixes | null;
  open: boolean;
  onOpen: (open: boolean) => void;
}) {
  const why = URGENT[gap.why];
  const fix = fixes ? fixOf(gap) : null;
  return (
    <li className={styles["gap"]}>
      <span
        className={styles["points"]}
        aria-label={`${gap.points} ${gap.points === 1 ? "point" : "points"}`}
      >
        +{gap.points}
      </span>
      <StatusWord status={why.tone} className={styles["why"]}>
        {why.word}
      </StatusWord>
      <span className={styles["fact"]}>{gap.fact}</span>
      <span className={styles["fix"]}>
        {fix?.kind === "add" ? (
          <Button
            variant={open ? "ghost" : "secondary"}
            size="xs"
            aria-expanded={open}
            onClick={() => onOpen(!open)}
          >
            {open ? "Cancel" : fix.word}
          </Button>
        ) : fix ? (
          <ButtonLink
            href={SOURCES_HREF}
            render={<Link href={SOURCES_HREF} />}
            variant="secondary"
            size="xs"
          >
            {fix.word}
          </ButtonLink>
        ) : null}
      </span>
      {open && fix?.kind === "add" && fixes ? (
        <div className={styles["adder"]}>
          <SourceAdder
            projectId={fixes.projectId}
            focus
            repos={fix.repos}
            onAdded={() => {
              onOpen(false);
              fixes.onAdded();
            }}
          />
        </div>
      ) : null}
    </li>
  );
}

const gapKey = (gap: HealthGap) => `${gap.part}:${gap.check ?? gap.why}`;

/**
 * A project's health on its own page: what holds the score back, the most
 * points first, each with the move that answers it where one exists; what
 * is already at its bar as one line; then every check folded away.
 * `fixes` is the owner's; without it nothing can be pressed.
 */
export function HealthOpen({
  health,
  fixes = null,
}: {
  health: ProjectHealth;
  fixes?: HealthFixes | null;
}) {
  const [opened, setOpened] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const funding = health.funding ? fundingLine(health.funding) : null;
  const parts = [
    ...health.parts.filter((p) => p.expected),
    ...health.parts.filter((p) => !p.expected),
  ];
  const checks = parts.reduce((n, p) => n + p.checks.length, 0);
  const met = parts
    .filter((p) => p.expected)
    .flatMap((p) => p.checks.filter((c) => c.state === "met"));
  const gaps = all ? health.gaps : health.gaps.slice(0, SHOWN);
  return (
    <section className={styles["health"]} aria-labelledby="health-head">
      <h2 id="health-head" className={styles["name"]}>
        {health.score === null
          ? "Health is scored from Building"
          : `What holds its health back, at ${STAGE_WORD[health.stage]}`}
      </h2>
      {health.score === null ? null : health.gaps.length ? (
        <ol className={styles["gaps"]} aria-label="What holds its health back">
          {gaps.map((gap) => (
            <GapLine
              key={gapKey(gap)}
              gap={gap}
              fixes={fixes}
              open={opened === gapKey(gap)}
              onOpen={(open) => setOpened(open ? gapKey(gap) : null)}
            />
          ))}
        </ol>
      ) : (
        <p className={styles["says"]}>
          Nothing holds it back: every check its Stage asks for is at its bar.
        </p>
      )}
      {health.score !== null && health.gaps.length > SHOWN ? (
        <Button
          variant="link"
          size="xs"
          className={styles["more"]}
          aria-expanded={all}
          onClick={() => setAll(!all)}
        >
          {all
            ? "Fewer"
            : `${health.gaps.length - SHOWN} more, each worth less`}
        </Button>
      ) : null}
      {health.score !== null && met.length ? (
        <Collapsible.Root>
          <Collapsible.Trigger
            render={<Button variant="link" size="xs" />}
            className={styles["more"]}
          >
            {met.length} done
          </Collapsible.Trigger>
          <Collapsible.Panel hiddenUntilFound>
            <ul className={styles["done"]}>
              {met.map((c) => (
                <li key={c.id}>{c.fact}</li>
              ))}
            </ul>
          </Collapsible.Panel>
        </Collapsible.Root>
      ) : null}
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
                  onConnect={fixes?.onConnect ?? null}
                />
              ))}
            </div>
          </Collapsible.Panel>
        </Collapsible.Root>
      ) : null}
    </section>
  );
}
