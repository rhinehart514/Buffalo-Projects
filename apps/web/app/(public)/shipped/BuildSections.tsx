import Link from "next/link";
import type { ReactNode } from "react";

import styles from "./BuildArea.module.css";
import presentation from "./Presentation.module.css";

import {
  BUILD_AREA_PARAMS,
  BUILD_AREA_PATH,
  BUILD_AREA_SECTIONS,
  buildAreaHref,
} from "@/components/public/buildArea";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { listPublicExhibits } from "@/exhibits/service";
import type { listPublicAsks } from "@/projectAsks/service";
import { logger } from "@/utils/logger";
import type { listPublicOutputs } from "@/weeklyProduction/service";

/** A section's read either worked or failed; a failure never hides the page. */
export type Loaded<T> = { ok: true; value: T } | { ok: false };

export async function loadSection<T>(
  label: string,
  read: () => Promise<T>,
): Promise<Loaded<T>> {
  try {
    return { ok: true, value: await read() };
  } catch (error) {
    logger.error(`Failed to read ${label} for the Build area`, error);
    return { ok: false };
  }
}

type AskPage = Awaited<ReturnType<typeof listPublicAsks>>;
type ExhibitPage = Awaited<ReturnType<typeof listPublicExhibits>>;
type OutputPage = Awaited<ReturnType<typeof listPublicOutputs>>;

export type BuildAreaData = {
  asks: Loaded<AskPage>;
  askQuery: string;
  exhibits: Loaded<ExhibitPage>;
  outputs: Loaded<OutputPage>;
};

const YOUR_BUILD = "/app/build";

function sectionCount(data: BuildAreaData, id: string): number | null {
  if (id === "asks") {
    return data.asks.ok ? data.asks.value.asks.length : null;
  }
  if (id === "exhibits") {
    return data.exhibits.ok ? data.exhibits.value.exhibits.length : null;
  }
  if (id === "science-fair") {
    return data.exhibits.ok
      ? data.exhibits.value.exhibits.filter(
          (exhibit) => exhibit.allowScienceFairDisplay,
        ).length
      : null;
  }
  if (id === "production") {
    return data.outputs.ok ? data.outputs.value.outputs.length : null;
  }
  return null;
}

/** Jump links under the hero, one per section, in page order. */
export function BuildAreaJump({ data }: { data: BuildAreaData }) {
  return (
    <nav aria-label="Build area" className={styles["jump"]}>
      <div className={`${presentation["frame"]} ${styles["jumpRow"]}`}>
        {BUILD_AREA_SECTIONS.map((section) => {
          const count = sectionCount(data, section.id);
          return (
            <a key={section.id} href={`#${section.id}`}>
              {section.label}
              {count === null ? null : (
                <span className={styles["count"]}>{count}</span>
              )}
            </a>
          );
        })}
      </div>
    </nav>
  );
}

function Section({
  id,
  label,
  title,
  intro,
  children,
}: {
  id: string;
  label: string;
  title: string;
  intro: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className={styles["section"]}
      aria-labelledby={`${id}-title`}
    >
      <div className={presentation["frame"]}>
        <header className={styles["head"]}>
          <p className={presentation["label"]}>{label}</p>
          <h2 id={`${id}-title`} className={styles["title"]}>
            {title}
          </h2>
          <p className={styles["intro"]}>{intro}</p>
        </header>
        {children}
      </div>
    </section>
  );
}

/** Empty or failed sections still say how to get on them. */
function Empty({
  children,
  action,
}: {
  children: ReactNode;
  action?: { href: string; label: string };
}) {
  return (
    <div className={styles["empty"]}>
      <p>{children}</p>
      {action ? (
        <Link className={styles["action"]} href={action.href}>
          {action.label} <span aria-hidden="true">→</span>
        </Link>
      ) : null}
    </div>
  );
}

function Unavailable({ what }: { what: string }) {
  return (
    <Empty>{what} didn’t load just now. Reload the page to try again.</Empty>
  );
}

function AsksSection({
  asks,
  query,
}: {
  asks: Loaded<AskPage>;
  query: string;
}) {
  return (
    <Section
      id="asks"
      label="Asks and offers"
      title="Help someone, or ask for help."
      intro="Requests and offers from people working on Projects. A response goes privately to the owner. No account is needed to look."
    >
      <form
        className={styles["search"]}
        action={`${BUILD_AREA_PATH}#asks`}
        role="search"
      >
        <label htmlFor="ask-query" className={presentation["label"]}>
          Search asks and offers
        </label>
        <div className={styles["searchRow"]}>
          <Input
            id="ask-query"
            name={BUILD_AREA_PARAMS.askQuery}
            defaultValue={query}
            maxLength={120}
            placeholder="design feedback, a tester, a ride to the space…"
          />
          <Button type="submit" variant="outline">
            Search
          </Button>
        </div>
      </form>
      {!asks.ok ? (
        <Unavailable what="Asks" />
      ) : asks.value.asks.length === 0 ? (
        query ? (
          <Empty
            action={{ href: buildAreaHref("asks"), label: "Show all asks" }}
          >
            Nothing open matches “{query}”.
          </Empty>
        ) : (
          <Empty action={{ href: YOUR_BUILD, label: "Publish an ask" }}>
            No open asks right now. Stuck on something, or have time to give?
            Publish an ask from your Project and it shows up here.
          </Empty>
        )
      ) : (
        <ol className={styles["items"]}>
          {asks.value.asks.map((ask) => (
            <li key={ask.id} className={styles["item"]}>
              <p className={styles["meta"]}>
                {ask.kind === "need" ? "Needs help" : "Offering help"} · open
                until {ask.expiresOn}
              </p>
              <h3 className={styles["itemTitle"]}>
                <Link href={`/asks/${ask.id}`}>{ask.title}</Link>
              </h3>
              <p className={styles["text"]}>{ask.text}</p>
              <Link
                className={styles["action"]}
                href={`/asks/${ask.id}#respond`}
              >
                Respond privately <span aria-hidden="true">→</span>
              </Link>
            </li>
          ))}
        </ol>
      )}
      <p className={styles["more"]}>
        {asks.ok && asks.value.nextCursor ? (
          <Link
            href={buildAreaHref("asks", {
              askQuery: query,
              askCursor: asks.value.nextCursor,
            })}
          >
            More asks
          </Link>
        ) : null}
        {asks.ok && asks.value.asks.length > 0 ? (
          <Link href={YOUR_BUILD}>Publish an ask from your Project</Link>
        ) : null}
        <a href="/feeds/asks.json">JSON feed for partners</a>
      </p>
    </Section>
  );
}

function ExhibitsSection({ exhibits }: { exhibits: Loaded<ExhibitPage> }) {
  return (
    <Section
      id="exhibits"
      label="Exhibits"
      title="Work you can inspect."
      intro="Short write-ups of real work: the question, what it does now, and what it needs next. Each one is published by the person who owns it."
    >
      {!exhibits.ok ? (
        <Unavailable what="Exhibits" />
      ) : exhibits.value.exhibits.length === 0 ? (
        <Empty action={{ href: YOUR_BUILD, label: "Write an exhibit" }}>
          No exhibits yet. An exhibit says what you tried, what changed and what
          you need next. Unfinished work counts.
        </Empty>
      ) : (
        <ol className={styles["items"]}>
          {exhibits.value.exhibits.map((exhibit) => (
            <li key={exhibit.id} className={styles["item"]}>
              <p className={styles["meta"]}>
                {exhibit.format}
                {exhibit.allowScienceFairDisplay ? " · Science fair" : ""}
              </p>
              <h3 className={styles["itemTitle"]}>
                <Link href={`/exhibits/${exhibit.id}`}>{exhibit.title}</Link>
              </h3>
              <p className={styles["text"]}>{exhibit.question}</p>
              <p className={styles["text"]}>{exhibit.now}</p>
            </li>
          ))}
        </ol>
      )}
      {exhibits.ok && exhibits.value.nextCursor ? (
        <p className={styles["more"]}>
          <Link
            href={buildAreaHref("exhibits", {
              exhibitCursor: exhibits.value.nextCursor,
            })}
          >
            More exhibits
          </Link>
        </p>
      ) : null}
    </Section>
  );
}

function ScienceFairSection({ exhibits }: { exhibits: Loaded<ExhibitPage> }) {
  const shown = exhibits.ok
    ? exhibits.value.exhibits.filter(
        (exhibit) => exhibit.allowScienceFairDisplay,
      )
    : [];
  return (
    <Section
      id="science-fair"
      label="Science fair"
      title="Show what changed."
      intro="Exhibits whose owners opted into the science fair. Try the work, talk with the person who made it, and help with what comes next. This is not an attendance list; dates and the venue are announced separately."
    >
      {!exhibits.ok ? (
        <Unavailable what="The science fair" />
      ) : shown.length === 0 ? (
        <Empty action={{ href: YOUR_BUILD, label: "Prepare your exhibit" }}>
          Nobody is in the science fair yet. Publish an exhibit and allow it to
          appear in the science-fair gallery to be listed here.
        </Empty>
      ) : (
        <ol className={styles["items"]}>
          {shown.map((exhibit) => (
            <li key={exhibit.id} className={styles["item"]}>
              <p className={styles["meta"]}>{exhibit.format}</p>
              <h3 className={styles["itemTitle"]}>
                <Link href={`/exhibits/${exhibit.id}`}>{exhibit.title}</Link>
              </h3>
              {exhibit.nextNeed ? (
                <p className={styles["text"]}>
                  <strong>Could use help with:</strong> {exhibit.nextNeed}
                </p>
              ) : null}
              {exhibit.askUrl ? (
                <a className={styles["action"]} href={exhibit.askUrl}>
                  Offer help <span aria-hidden="true">→</span>
                </a>
              ) : null}
            </li>
          ))}
        </ol>
      )}
      {exhibits.ok && exhibits.value.nextCursor ? (
        <p className={styles["more"]}>
          <Link
            href={buildAreaHref("science-fair", {
              exhibitCursor: exhibits.value.nextCursor,
            })}
          >
            More exhibits
          </Link>
        </p>
      ) : null}
    </Section>
  );
}

function ProductionSection({ outputs }: { outputs: Loaded<OutputPage> }) {
  return (
    <Section
      id="production"
      label="Production record"
      title="Shipped or opened, week by week."
      intro="Outputs that reached the people they were for, or were opened for others to use and build on. Drafts don’t count, and nothing is inferred from commits."
    >
      {!outputs.ok ? (
        <Unavailable what="The production record" />
      ) : outputs.value.outputs.length === 0 ? (
        <Empty action={{ href: YOUR_BUILD, label: "Record a weekly output" }}>
          No outputs recorded yet. When something from your Project ships or is
          opened up, record it under Weekly output on your build page.
        </Empty>
      ) : (
        <table className={styles["ledger"]}>
          <thead>
            <tr>
              <th scope="col">Week</th>
              <th scope="col">Output</th>
              <th scope="col">Evidence</th>
            </tr>
          </thead>
          <tbody>
            {[...outputs.value.outputs]
              .sort((left, right) => right.week.localeCompare(left.week))
              .map((output) => (
                <tr key={output.id}>
                  <td>{output.week}</td>
                  <td>
                    <Link href={`/production/${output.id}`}>
                      {output.title}
                    </Link>
                    <p>{output.result}</p>
                  </td>
                  <td>
                    {[
                      output.shipped ? "Shipped" : null,
                      output.opened ? "Opened" : null,
                    ]
                      .filter(Boolean)
                      .join(" + ")}
                    <p>
                      <a href={output.artifactUrl}>Inspect result</a>
                    </p>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      )}
      {outputs.ok && outputs.value.nextCursor ? (
        <p className={styles["more"]}>
          <Link
            href={buildAreaHref("production", {
              outputCursor: outputs.value.nextCursor,
            })}
          >
            More output records
          </Link>
        </p>
      ) : null}
      <p className={styles["note"]}>
        Weeks are operating weeks in Buffalo time. Approval and recording dates
        stay on each output. An empty week is not a finished week.
      </p>
    </Section>
  );
}

/** Asks, exhibits, the science fair and production, below the ship log. */
export function BuildSections({ data }: { data: BuildAreaData }) {
  return (
    <>
      <AsksSection asks={data.asks} query={data.askQuery} />
      <ExhibitsSection exhibits={data.exhibits} />
      <ScienceFairSection exhibits={data.exhibits} />
      <ProductionSection outputs={data.outputs} />
    </>
  );
}
