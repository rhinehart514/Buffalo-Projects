"use client";

import { useState } from "react";

import { takeOver } from "./keepPlan";
import styles from "./ProjectScout.module.css";
import { useScout } from "./scoutClient";
import { AskedSheet, LookSheet } from "./ScoutSheets";

import { CopyButton } from "@/components/common/CopyButton";
import { SectionHead } from "@/components/patterns/PageHead";
import { Button } from "@/components/ui/Button";
import { Collapsible } from "@/components/ui/Collapsible";
import { StatusWord } from "@/components/ui/StatusWord";
import { counted } from "@/lib/counted";
import { cn } from "@/lib/utils";
import {
  OPENING_KIND_LABELS,
  type Opening as FoundOpening,
  type OpeningKind,
} from "@/openings/contracts";
import { PlanView } from "@/plan/PlanView";
import { chatgptSteps } from "@/profile/public/record/agentClients";
import { AGENT_MCP_URL } from "@/projectRecord/connect";
import {
  daysToAnswer,
  type ScoutAnswer,
  type ScoutOthers,
  type ScoutView,
} from "@/scout/contracts";
import { formatBuffaloDate, todayIso } from "@/time/buffaloDate";

/*
 * What fits a project in Buffalo today, from what its people said to look
 * for, and who they asked. Each row says only what its source says. Who said
 * yes is what a person typed, so it stays out of Facts and Stage.
 */

/** What the day on one is, where it isn't when it closes. */
const WHEN: Partial<Record<OpeningKind, string>> = {
  event: "",
  class: "Next ",
};

/** Openings of one kind shown at first. */
const SHOWN = 4;

/** What an answer is about: one that fits now, or one that has since gone. */
type Asked = Pick<FoundOpening, "key" | "title" | "organization">;

const shortDay = (day: string) =>
  formatBuffaloDate(day, { month: "short", year: undefined });

export function ProjectScout({
  projectId,
  name,
  className,
}: {
  projectId: string;
  /** The project's name, for what to tell ChatGPT. */
  name: string;
  /** Where it sits; nothing is drawn, so no gap is left, while it is off. */
  className?: string | undefined;
}) {
  const scout = useScout(projectId);
  const { view, failed, again } = scout;
  const [looking, setLooking] = useState(false);
  const [asked, setAsked] = useState<Asked | null>(null);

  if (!failed && (!view || (!view.look && !view.canChange))) {
    return null;
  }
  const mine = (key: string) =>
    view?.answers.find((answer) => answer.key === key && answer.mine);
  const plan = view?.plan ?? null;
  // The plan carries its own steps and places; the rest is listed under it.
  const planned = new Set(
    plan
      ? [
          ...plan.ways.flatMap(({ steps }) => steps.map(({ key }) => key)),
          ...plan.places.map(({ opening }) => opening.key),
        ]
      : [],
  );
  const besides = view?.openings.filter(({ key }) => !planned.has(key)) ?? [];
  const listed = new Set([...besides.map(({ key }) => key), ...planned]);
  const past = view?.answers.filter(({ key }) => !listed.has(key)) ?? [];

  return (
    <section
      className={cn(styles["part"], className)}
      aria-labelledby="scout-head"
    >
      <SectionHead
        id="scout-head"
        title={plan ? "Your first sale" : "What fits"}
        count={
          view?.look && !plan ? view.openings.length + view.more : undefined
        }
        aside={
          view?.canChange ? (
            <Button
              variant="secondary"
              size="xs"
              onClick={() => setLooking(true)}
            >
              {view.look ? "Change" : "Say what you make"}
            </Button>
          ) : null
        }
      />
      {view ? (
        <>
          <p className={styles["quiet"]}>
            {view.look
              ? plan
                ? view.look.making
                : `Looking for: ${view.look.making}`
              : "Say what you make and see the way to a first sale: what to do first, how long it takes and where to sell. Grants, classes and events that fit show up here too."}
          </p>
          {plan ? (
            <PlanView
              plan={plan}
              today={todayIso()}
              said={mine}
              onAnswer={view.canChange ? setAsked : null}
            />
          ) : null}
          {plan && besides.length ? (
            <SectionHead
              id="scout-besides"
              title="What else fits"
              count={besides.length}
            />
          ) : null}
          {view.look && !plan && !view.openings.length ? (
            <p className={styles["quiet"]}>
              Nothing fits today. It’s checked again as the lists change.
            </p>
          ) : null}
          {view.look?.kinds.map((kind) => (
            <Kind
              key={kind}
              // The plan holds every place but the kitchens to make it in.
              label={
                plan && kind === "place"
                  ? "Shared kitchens"
                  : OPENING_KIND_LABELS[kind]
              }
              openings={besides.filter((opening) => opening.kind === kind)}
              others={view.others}
              mine={mine}
              onAsk={view.canChange ? setAsked : null}
            />
          ))}
          {view.more ? (
            <p className={styles["quiet"]}>
              {`${view.more} more fit than this page lists. Change what to look for to narrow it.`}
            </p>
          ) : null}
          {past.length ? (
            <div className={styles["kind"]}>
              <h3 className={styles["label"]}>Asked before</h3>
              <ul className={styles["rows"]}>
                {past.map((answer) => (
                  <li
                    key={`${answer.key}:${String(answer.mine)}:${answer.askedOn}`}
                    className={styles["row"]}
                  >
                    <Named title={answer.title} from={answer.organization} />
                    <Said
                      answer={answer}
                      onAsk={
                        answer.mine && view.canChange
                          ? () => setAsked(answer)
                          : null
                      }
                    />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {view.look ? (
            <Wake
              listening={view.listening}
              projectId={projectId}
              name={name}
            />
          ) : null}
        </>
      ) : (
        <p className={styles["quiet"]} role="status">
          What fits didn’t load.{" "}
          <Button variant="link" size="xs" onClick={() => void again()}>
            Try again
          </Button>
        </p>
      )}
      {view && (looking || asked) ? (
        // A sheet mounts inside the screen's instrument frame.
        <div data-instrument="">
          {asked ? (
            <AskedSheet
              about={asked}
              held={mine(asked.key)}
              onSave={scout.move}
              onClose={() => setAsked(null)}
            />
          ) : (
            <LookSheet
              look={view.look}
              onSave={async (look) => {
                // Only a project with no plan yet: one that has its own keeps it.
                const first = !view.look?.product;
                await scout.look(look);
                if (first) {
                  await takeOver(look.product ?? null, scout.move);
                }
              }}
              onStop={scout.stop}
              onClose={() => setLooking(false)}
            />
          )}
        </div>
      ) : null}
    </section>
  );
}

function Kind({
  label,
  openings,
  others,
  mine,
  onAsk,
}: {
  label: string;
  openings: readonly FoundOpening[];
  others: ScoutView["others"];
  mine: (key: string) => ScoutAnswer | undefined;
  onAsk: ((about: Asked) => void) | null;
}) {
  const [all, setAll] = useState(false);
  if (!openings.length) {
    return null;
  }
  const more = openings.length - SHOWN;
  return (
    <div className={styles["kind"]}>
      <h3 className={styles["label"]}>{label}</h3>
      <ul className={styles["rows"]}>
        {(all ? openings : openings.slice(0, SHOWN)).map((opening) => (
          <li key={opening.key} className={styles["row"]}>
            <Opening opening={opening} others={others[opening.key]} />
            <Said
              answer={mine(opening.key)}
              onAsk={onAsk && (() => onAsk(opening))}
            />
          </li>
        ))}
      </ul>
      {more > 0 && !all ? (
        <Button
          className={styles["more"]}
          variant="link"
          size="xs"
          onClick={() => setAll(true)}
        >
          {more} more
        </Button>
      ) : null}
    </div>
  );
}

function Named({
  title,
  from,
  href,
}: {
  title: string;
  from: string;
  href?: string | null;
}) {
  return (
    <div className={styles["what"]}>
      {href ? (
        <a className={styles["name"]} href={href}>
          {title}
        </a>
      ) : (
        <span className={styles["name"]}>{title}</span>
      )}
      {from === title ? null : <span className={styles["from"]}>{from}</span>}
    </div>
  );
}

function Opening({
  opening,
  others,
}: {
  opening: FoundOpening;
  others: ScoutOthers | undefined;
}) {
  const { kind, title, organization, url, sourceUrl, facts, closesOn } =
    opening;
  return (
    <div className={styles["what"]}>
      <Named title={title} from={organization} href={url ?? sourceUrl} />
      <span className={styles["facts"]}>{facts.join(" · ")}</span>
      <span className={styles["meta"]}>
        {closesOn ? `${WHEN[kind] ?? "Closes "}${shortDay(closesOn)} · ` : null}
        {sourceUrl ? <a href={sourceUrl}>Source</a> : "Source not linked"}
        {opening.checkedAt ? `, checked ${shortDay(opening.checkedAt)}` : null}
      </span>
      {others ? (
        <span className={styles["meta"]}>
          {`${others.people} people here asked too. ${others.yes} got a yes, and half heard back within ${counted(others.middleDays, "day")}.`}
        </span>
      ) : null}
    </div>
  );
}

/** Where asking them stands, and the way to say so. */
function Said({
  answer,
  onAsk,
}: {
  answer: ScoutAnswer | undefined;
  onAsk: (() => void) | null;
}) {
  if (!answer) {
    return onAsk ? (
      <Button variant="secondary" size="xs" onClick={onAsk}>
        I asked them
      </Button>
    ) : null;
  }
  const days = daysToAnswer(answer);
  return (
    <div className={styles["said"]}>
      <StatusWord
        status={
          answer.said === "yes" ? "done" : answer.said ? "idle" : "queued"
        }
      >
        {answer.said && days !== null
          ? `${answer.said === "yes" ? "Yes" : "No"}, in ${counted(days, "day")}`
          : `Waiting since ${shortDay(answer.askedOn)}`}
      </StatusWord>
      {onAsk ? (
        <Button variant="link" size="xs" onClick={onAsk}>
          Change
        </Button>
      ) : null}
    </div>
  );
}

/** How their own ChatGPT hears about the next one, without them looking. */
function Wake({
  listening,
  projectId,
  name,
}: {
  listening: number;
  projectId: string;
  name: string;
}) {
  if (listening) {
    return (
      <p className={styles["quiet"]}>
        {listening === 1
          ? "One of your agents is told when something new fits."
          : `${listening} of your agents are told when something new fits.`}
      </p>
    );
  }
  const ask = `Watch the buffalo.scout event for my project ${name} (project: ${projectId}). When something new fits, tell me what it is, why it fits, when it closes, and link its source. Don’t apply or write to anyone for me.`;
  return (
    <Collapsible.Root>
      <Collapsible.Trigger render={<Button variant="secondary" size="xs" />}>
        Have ChatGPT tell you
      </Collapsible.Trigger>
      <Collapsible.Panel>
        <ol className={styles["steps"]}>
          {chatgptSteps().map((step) => (
            <li key={step}>{step}</li>
          ))}
          <li>Paste what to watch for.</li>
        </ol>
        <div className={styles["copies"]}>
          <CopyButton
            text={AGENT_MCP_URL}
            label="Copy the address"
            size="sm"
            variant="secondary"
          />
          <CopyButton
            text={ask}
            label="Copy what to watch for"
            size="sm"
            variant="secondary"
          />
        </div>
      </Collapsible.Panel>
    </Collapsible.Root>
  );
}
