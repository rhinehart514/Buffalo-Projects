/** The one thing to do first, why it's first, and what comes after it. */
import { AnimatePresence, m } from "motion/react";
import { useEffect, useState } from "react";
import { z } from "zod";

import { cx } from "../cx";
import { answersOf, planOf, productOf } from "../firstSale";
import type { Next, Out, State, Thing } from "../model/engine";
import { Tap } from "../Tap";

import { spring } from "./bits";
import { Glyph, say } from "./parts";

import {
  ArrowUpRight,
  CaretRight,
  Check,
  CurrencyDollar,
  HourglassMedium,
  Storefront,
} from "@/icons";
import type { Plan, PlanStep } from "@/plan/contracts";
import { firstSaleRequestSchema } from "@/plan/request";

const asksSchema = z.array(z.tuple([z.string(), firstSaleRequestSchema]));
interface HeldPlan {
  readonly product: string;
  readonly plan: Plan | null;
}
/**
 * The plan for each thing they sell, kept on screen while an answer changes it,
 * and dropped once the thing is no longer what the plan was for. Null when it
 * wouldn’t load.
 */
export function usePlans(s: State): Record<string, Plan | null> {
  const [held, setHeld] = useState<Record<string, HeldPlan>>({});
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
      const { product } = ask;
      planOf(ask).then(
        (plan) =>
          live && setHeld((was) => ({ ...was, [id]: { product, plan } })),
        () =>
          live &&
          setHeld((was) =>
            was[id]?.product === product
              ? was
              : { ...was, [id]: { product, plan: null } },
          ),
      );
    }
    return () => {
      live = false;
    };
  }, [asks]);
  return Object.fromEntries(
    s.things.flatMap((t) => {
      const mine = held[t.id];
      return mine && mine.product === productOf(t) ? [[t.id, mine.plan]] : [];
    }),
  );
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
  step.state === "refused"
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
  at,
  road = false,
  open,
  mark,
}: {
  plan: Plan;
  t: Thing;
  many: boolean;
  /** Another step to show, picked on the road. */
  at?: string | undefined;
  /** The road above already says what comes after. */
  road?: boolean;
  /** Opens a place on the plan. */
  open: (key: string) => void;
  mark: (key: string, o: Pick<Out, "st" | "title" | "org">) => void;
}) {
  const picked = plan.ways
      .find((each) => !each.barred)
      ?.steps.find(({ key }) => key === at),
    first = !picked || picked.key === plan.next?.key,
    next =
      first || !picked
        ? plan.next
        : { key: picked.key, title: picked.title, why: picked.what },
    [why, setWhy] = useState(false),
    selling = plan.places.filter(({ when }) => when === "now").length;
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
      exit={{ opacity: 0, x: -40, transition: { duration: 0.12 } }}
      transition={spring}
      aria-label={first ? `Do this first: ${next.title}` : next.title}
    >
      <div className={cx("yb")}>
        <header>
          <small className={cx("kick_")}>
            <Glyph t={t} s={15} />
            {!first
              ? step?.state === "done"
                ? "Done"
                : step?.ready
                  ? "You can start this now too"
                  : "Comes after what’s before it"
              : many
                ? `${t.name}, do this first`
                : "Do this first"}
          </small>
          <h2>{next.title}</h2>
        </header>
        {step && (
          <dl className={cx("facts_")}>
            <div>
              <dt>
                <Storefront size={17} weight="fill" />
                <span>Ask</span>
              </dt>
              <dd>{step.organization}</dd>
            </div>
            {step.cost && (
              <div>
                <dt>
                  <CurrencyDollar size={17} weight="bold" />
                  <span>Costs</span>
                </dt>
                <dd>{step.cost}</dd>
              </div>
            )}
            {step.allowUntil && step.state === "todo" && (
              <div>
                <dt>
                  <HourglassMedium size={17} weight="fill" />
                  <span>Time</span>
                </dt>
                <dd>Start today, allow until {say(step.allowUntil)}</dd>
              </div>
            )}
          </dl>
        )}
        <div className={cx("acts")}>
          {step?.state === "done" ? null : step?.state === "waiting" ? (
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
        <Tap look="lnk why_b" aria-expanded={why} onClick={() => setWhy(!why)}>
          {first ? "Why this first" : "What it is"}
          <CaretRight size={15} weight="bold" />
        </Tap>
        <AnimatePresence initial={false}>
          {why && (
            <m.div
              className={cx("whyin")}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={spring}
            >
              <p>{next.why}</p>
              {source && (
                <p className={cx("cite")}>
                  <q>{source.quote}</q>{" "}
                  <a href={source.url} target="_blank" rel="noreferrer">
                    Their page, read {say(source.checkedAt)}
                  </a>
                </p>
              )}
            </m.div>
          )}
        </AnimatePresence>
        {!road && !!rest.length && (
          <div className={cx("then_")}>
            <h3>Then</h3>
            <ol>
              {rest.map((each) => (
                <m.li
                  layout="position"
                  key={each.key}
                  data-state={each.state}
                  transition={spring}
                >
                  <i
                    role={each.state === "done" ? "img" : undefined}
                    aria-label={each.state === "done" ? "Done" : undefined}
                  >
                    {each.state === "done" && <Check size={13} weight="bold" />}
                  </i>
                  <span>
                    <b>{each.title}</b>
                    {word(each) && <small>{word(each)}</small>}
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
                </m.li>
              ))}
              <li>
                <i aria-hidden />
                <span>
                  <b>Sell it</b>
                  {!!selling && (
                    <small>
                      {selling} {selling === 1 ? "place is" : "places are"}{" "}
                      taking new makers now
                    </small>
                  )}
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
  /** Where what it opens is shown, when that isn't this page. */
  go?: () => void;
}) {
  return (
    <m.article
      layout="position"
      className={cx("offer first_")}
      initial={{ opacity: 0, y: 26 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -40, transition: { duration: 0.12 } }}
      transition={spring}
    >
      <div className={cx("yb")}>
        <header>
          <small className={cx("kick_")}>
            <Glyph t={t} s={15} />
            {many ? `${t.name}, do this next` : "Do this next"}
          </small>
          <h2>{n.name}</h2>
          {n.said && <p>{n.said}</p>}
          {!!n.gains.length && <p>Opens {n.gains.length} more</p>}
        </header>
        <div className={cx("acts")}>
          <Tap look="btn go_" onClick={done}>
            <Check size={19} weight="bold" />I have it
          </Tap>
          {go ? (
            <Tap look="btn quiet_" onClick={go}>
              See what it opens
            </Tap>
          ) : n.get ? (
            <a
              className={cx("btn quiet_")}
              href={n.get.url}
              target="_blank"
              rel="noreferrer"
            >
              How to get it
              <ArrowUpRight size={18} weight="bold" />
            </a>
          ) : null}
        </div>
      </div>
    </m.article>
  );
}
