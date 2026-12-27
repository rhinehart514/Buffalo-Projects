/** The one thing to do first, why it's first, and what comes after it. */
import { m } from "motion/react";
import { useEffect, useState } from "react";
import { z } from "zod";

import { cx } from "../cx";
import { answersOf, planOf, productOf } from "../firstSale";
import type { Next, Out, State, Thing } from "../model/engine";
import { Tap } from "../Tap";

import { spring } from "./bits";
import { Glyph, say } from "./parts";

import { ArrowUpRight, Check } from "@/icons";
import type { Plan, PlanStep } from "@/plan/contracts";
import { firstSaleRequestSchema } from "@/plan/request";

const asksSchema = z.array(z.tuple([z.string(), firstSaleRequestSchema]));
/** The plan for each thing they sell, kept on screen while an answer changes it. Null when it wouldn’t load. */
export function usePlans(s: State): Record<string, Plan | null> {
  const [plans, setPlans] = useState<Record<string, Plan | null>>({});
  const asks = JSON.stringify(
    s.things.flatMap((t) => {
      const product = productOf(t);
      return product ? [[t.id, { product, answers: answersOf(s, t) }]] : [];
    }),
  );
  useEffect(() => {
    let live = true;
    const wanted = asksSchema.parse(JSON.parse(asks));
    for (const [id, ask] of wanted) {
      planOf(ask).then(
        (plan) => live && setPlans((held) => ({ ...held, [id]: plan })),
        () => live && setPlans((held) => ({ ...held, [id]: held[id] ?? null })),
      );
    }
    return () => {
      live = false;
    };
  }, [asks]);
  return plans;
}

/** Holds the card's place while the plan is on its way. */
export function FirstSoon({ t }: { t: Thing }) {
  return (
    <article className={cx("offer first_ soon_")} aria-busy>
      <div className={cx("yb")}>
        <small className={cx("kick_")}>
          <Glyph t={t} s={15} />
          {t.name}
        </small>
        <h2>Finding what comes first</h2>
      </div>
    </article>
  );
}
const word = (step: PlanStep) =>
  step.state === "done"
    ? "Done"
    : step.state === "refused"
      ? "They said no"
      : step.state === "waiting"
        ? `Sent ${step.askedOn ? say(step.askedOn) : ""}`
        : step.maybe
          ? "Maybe yours"
          : "";

export function First({
  plan,
  t,
  many,
  open,
  mark,
}: {
  plan: Plan;
  t: Thing;
  many: boolean;
  /** Opens a place on the plan. */
  open: (key: string) => void;
  mark: (key: string, o: Pick<Out, "st" | "title" | "org">) => void;
}) {
  const { next } = plan;
  if (!next) {
    return null;
  }
  const way =
    plan.ways.find(
      (each) => !each.barred && each.steps.some(({ key }) => key === next.key),
    ) ?? plan.ways.find((each) => !each.barred);
  const step = way?.steps.find(({ key }) => key === next.key);
  const place = plan.places.find(({ opening }) => opening.key === next.key);
  const source = step?.sources[0];
  const about = {
    title: step?.title ?? place?.opening.title ?? next.title,
    org: step?.organization ?? place?.opening.organization ?? "",
  };
  const rest = [
    ...(way?.steps.filter(({ key }) => key !== next.key) ?? []),
  ].sort((a, b) => Number(b.state === "done") - Number(a.state === "done"));
  return (
    <m.article
      layout="position"
      className={cx("offer first_")}
      initial={{ opacity: 0, y: 26 }}
      animate={{ opacity: 1, y: 0 }}
      transition={spring}
      aria-label={`Do this first: ${next.title}`}
    >
      <div className={cx("yb")}>
        <header>
          <small className={cx("kick_")}>
            <Glyph t={t} s={15} />
            {many ? `${t.name}, do this first` : "Do this first"}
          </small>
          <h2>{next.title}</h2>
          <p>{next.why}</p>
        </header>
        {step && (
          <dl className={cx("facts_")}>
            <div>
              <dt>Ask</dt>
              <dd>{step.organization}</dd>
            </div>
            {step.cost && (
              <div>
                <dt>Costs</dt>
                <dd>{step.cost}</dd>
              </div>
            )}
            {step.allowUntil && step.state === "todo" && (
              <div>
                <dt>Start today, allow until</dt>
                <dd>{say(step.allowUntil)}</dd>
              </div>
            )}
          </dl>
        )}
        {source && (
          <p className={cx("cite")}>
            <q>{source.quote}</q>{" "}
            <a href={source.url} target="_blank" rel="noreferrer">
              Their page, read {say(source.checkedAt)}
            </a>
          </p>
        )}
        <div className={cx("acts")}>
          {step?.state === "waiting" ? (
            <>
              <Tap
                look="btn go_"
                onClick={() => mark(next.key, { st: "yes", ...about })}
              >
                <Check size={19} weight="bold" />
                It came through
              </Tap>
              <Tap
                look="btn quiet_"
                onClick={() => mark(next.key, { st: "no", ...about })}
              >
                They said no
              </Tap>
            </>
          ) : place ? (
            <Tap look="btn go_" onClick={() => open(next.key)}>
              See what they ask
            </Tap>
          ) : (
            <>
              {step?.applyUrl && (
                <a
                  className={cx("btn go_")}
                  href={step.applyUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Start it
                  <ArrowUpRight size={18} weight="bold" />
                </a>
              )}
              <Tap
                look="btn quiet_"
                onClick={() => mark(next.key, { st: "sent", ...about })}
              >
                {step?.wait ? "I’ve sent it" : "I’ve started it"}
              </Tap>
              <Tap
                look="btn quiet_"
                onClick={() => mark(next.key, { st: "yes", ...about })}
              >
                I have it
              </Tap>
            </>
          )}
        </div>
        {!!rest.length && (
          <div className={cx("then_")}>
            <h3>The rest of the way</h3>
            <ol>
              {rest.map((each) => (
                <li key={each.key} data-state={each.state}>
                  <i aria-hidden>
                    {each.state === "done" && <Check size={13} weight="bold" />}
                  </i>
                  <span>
                    <b>{each.title}</b>
                    <small>
                      {[word(each), each.state !== "done" && each.wait]
                        .filter(Boolean)
                        .join(". ") || each.organization}
                    </small>
                  </span>
                  {each.state === "waiting" && (
                    <Tap
                      look="yn"
                      onClick={() =>
                        mark(each.key, {
                          st: "yes",
                          title: each.title,
                          org: each.organization,
                        })
                      }
                    >
                      It came through
                    </Tap>
                  )}
                </li>
              ))}
              <li>
                <i aria-hidden />
                <span>
                  <b>Sell it</b>
                  <small>
                    {(() => {
                      const n = plan.places.filter(
                        ({ when }) => when === "now",
                      ).length;
                      return n
                        ? `${n} ${n === 1 ? "place is" : "places are"} taking new makers now`
                        : "We’ll say when a market opens to new makers";
                    })()}
                  </small>
                </span>
              </li>
            </ol>
          </div>
        )}
      </div>
    </m.article>
  );
}

/** For what no rule is about: the part that opens the most, and what it opens. */
export function FirstPart({
  t,
  n,
  many,
  done,
  go,
}: {
  t: Thing;
  n: Next;
  many: boolean;
  done: () => void;
  go: () => void;
}) {
  return (
    <m.article
      layout="position"
      className={cx("offer first_")}
      initial={{ opacity: 0, y: 26 }}
      animate={{ opacity: 1, y: 0 }}
      transition={spring}
    >
      <div className={cx("yb")}>
        <header>
          <small className={cx("kick_")}>
            <Glyph t={t} s={15} />
            {many ? `${t.name}, do this next` : "Do this next"}
          </small>
          <h2>{n.name}</h2>
          <p>
            {n.said}
            {n.gains.length
              ? `. It opens ${n.gains.length} more: ${n.gains
                  .slice(0, 2)
                  .map((f) => f.title)
                  .join(", ")}`
              : ""}
          </p>
        </header>
        <div className={cx("acts")}>
          <Tap look="btn go_" onClick={done}>
            <Check size={19} weight="bold" />I have it
          </Tap>
          <Tap look="btn quiet_" onClick={go}>
            See what it opens
          </Tap>
        </div>
      </div>
    </m.article>
  );
}
