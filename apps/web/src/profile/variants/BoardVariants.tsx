"use client";

// HARNESS: three structures for the Projects board, behind ?__variant=.
// Only ProjectsScreen imports this. Deleted once one is chosen.

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, type ReactNode } from "react";

import { Bars } from "../Bars";
import { plural } from "../modelShared";
import { StageCell } from "../StageParts";
import type { ProjectRow } from "../tableModel";

import { fromRow, SAMPLE, type BoardProject } from "./boardSample";
import styles from "./BoardVariants.module.css";
import picker from "./Picker.module.css";

import { Face } from "@/components/ui/Face";
import { Icon } from "@/components/ui/Icon";
import { NativeSelect } from "@/components/ui/Select";
import { Thumb } from "@/components/ui/Thumb";
import { PRODUCT_STAGES } from "@/projectImport/productState";

const GROUPS = [
  {
    id: "density",
    heading: "Ledger density",
    variants: [
      { id: "tight", label: "Tight" },
      { id: "owed", label: "Owed" },
      { id: "full", label: "Full" },
    ],
  },
  {
    id: "structure",
    heading: "Round 1: structure",
    variants: [
      { id: "ledger", label: "Ledger" },
      { id: "path", label: "Path" },
      { id: "shelf", label: "Shelf" },
    ],
  },
] as const;

type VariantId = (typeof GROUPS)[number]["variants"][number]["id"];
const ORDER: readonly VariantId[] = GROUPS.flatMap((group) =>
  group.variants.map((variant) => variant.id),
);

function isVariant(value: string | null): value is VariantId {
  return ORDER.some((id) => id === value);
}

export function useBoardVariant(): VariantId | null {
  const value = useSearchParams().get("__variant");
  return isVariant(value) ? value : null;
}

export function BoardVariants({
  rows,
  active,
}: {
  rows: readonly ProjectRow[];
  active: VariantId;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const projects = useMemo(
    () => [...rows.filter((row) => row.projectId).map(fromRow), ...SAMPLE],
    [rows],
  );

  const go = useCallback(
    (id: VariantId) => {
      const next = new URLSearchParams(params.toString());
      next.set("__variant", id);
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    },
    [params, pathname, router],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      ) {
        return;
      }
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable || target.closest("input, textarea, select"))
      ) {
        return;
      }
      if (event.key === "h" || event.key === "H") {
        document.documentElement.toggleAttribute("data-variant-picker-hidden");
        return;
      }
      const step =
        event.key === "ArrowDown" || event.key === "ArrowRight"
          ? 1
          : event.key === "ArrowUp" || event.key === "ArrowLeft"
            ? -1
            : 0;
      if (step === 0) {
        return;
      }
      event.preventDefault();
      const at = ORDER.indexOf(active);
      const id = ORDER[(at + step + ORDER.length) % ORDER.length];
      if (id) {
        go(id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, go]);

  return (
    <div className={picker["page"]}>
      <div className={picker["layout"]}>
        <nav className={picker["list"]} aria-label="Variants">
          {GROUPS.map((group) => (
            <div
              key={group.id}
              className={picker["group"]}
              role="group"
              aria-labelledby={`variants-${group.id}`}
            >
              <span className={picker["heading"]} id={`variants-${group.id}`}>
                <Icon name="chevronRight" size={12} />
                {group.heading}
              </span>
              {group.variants.map((variant) => (
                <a
                  key={variant.id}
                  href={`?${new URLSearchParams({ ...Object.fromEntries(params), __variant: variant.id }).toString()}`}
                  aria-current={variant.id === active ? "true" : undefined}
                  onClick={(event) => {
                    event.preventDefault();
                    go(variant.id);
                  }}
                >
                  {variant.label}
                </a>
              ))}
            </div>
          ))}
          <span className={picker["note"]}>
            {SAMPLE.length} sample projects added · H hides
          </span>
        </nav>
        <div className={picker["select"]}>
          <NativeSelect
            aria-label="Variant"
            value={active}
            onChange={(event) => {
              const value = event.target.value;
              if (isVariant(value)) {
                go(value);
              }
            }}
          >
            {GROUPS.map((group) => (
              <optgroup key={group.id} label={group.heading}>
                {group.variants.map((variant) => (
                  <option key={variant.id} value={variant.id}>
                    {variant.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </NativeSelect>
        </div>
        <div className={picker["stage"]}>
          {active === "tight" ? <Tight projects={projects} /> : null}
          {active === "owed" ? <Owed projects={projects} /> : null}
          {active === "full" ? <Full projects={projects} /> : null}
          {active === "ledger" ? <Ledger projects={projects} /> : null}
          {active === "path" ? <Path projects={projects} /> : null}
          {active === "shelf" ? <Shelf projects={projects} /> : null}
        </div>
      </div>
    </div>
  );
}

/* ---------- shared bits ---------- */

function Name({
  project,
  className,
}: {
  project: BoardProject;
  className: string | undefined;
}) {
  return project.href ? (
    <Link href={project.href} className={className}>
      {project.name}
    </Link>
  ) : (
    <span className={className}>{project.name}</span>
  );
}

function Opens({ project }: { project: BoardProject }) {
  if (project.opens.filter((week) => week > 0).length >= 3) {
    return (
      <span className={styles["opens"]}>
        <Bars
          weeks={project.opens}
          label={`${plural(project.opensTotal, "open", "opens", true)} in twelve weeks`}
        />
        <span className={styles["num"]}>{project.opensTotal}</span>
      </span>
    );
  }
  return project.opensTotal > 0 ? (
    <span className={styles["num"]}>
      {plural(project.opensTotal, "open", "opens", true)}
    </span>
  ) : (
    <span className={styles["faint"]}>No opens yet</span>
  );
}

function Faces({
  people,
  max = 3,
}: {
  people: BoardProject["people"];
  max?: number;
}) {
  if (people.length === 0) {
    return null;
  }
  const more = people.length - max;
  return (
    <span
      className={styles["faces"]}
      aria-label={plural(people.length, "person", "people", true)}
    >
      {people.slice(0, max).map((one) => (
        <Face key={one.name} person={one} size={22} />
      ))}
      {more > 0 ? <span className={styles["faint"]}>+{more}</span> : null}
    </span>
  );
}

function Next({ project }: { project: BoardProject }) {
  return (
    <span
      className={styles["next"]}
      data-yours={project.next.yours ? "" : undefined}
    >
      <span className={styles["nextText"]}>{project.next.text}</span>
      {project.next.meta ? (
        <span className={styles["nextMeta"]}>{project.next.meta}</span>
      ) : null}
    </span>
  );
}

/* ---------- Ledger: one line each, grouped by who moves it next ---------- */

function Ledger({ projects }: { projects: readonly BoardProject[] }) {
  const yours = projects.filter((one) => one.next.yours);
  const moving = projects.filter(
    (one) => !one.next.yours && !one.product?.quiet,
  );
  const quiet = projects.filter((one) => !one.next.yours && one.product?.quiet);
  const groups: {
    title: string;
    note: string;
    rows: readonly BoardProject[];
  }[] = [
    {
      title: "Waiting on you",
      note: "Someone asked, or only you can take the step",
      rows: yours,
    },
    {
      title: "Moving",
      note: "Its next step is out in the world",
      rows: moving,
    },
    { title: "Quiet", note: "Nothing moved in 30 days", rows: quiet },
  ];
  return (
    <div className={styles["ledger"]}>
      {groups
        .filter((group) => group.rows.length > 0)
        .map((group) => (
          <section
            key={group.title}
            className={styles["ledgerGroup"]}
            aria-label={group.title}
          >
            <header className={styles["ledgerHead"]}>
              <h2 className={styles["ledgerTitle"]}>
                {group.title}
                <span className={styles["count"]}>{group.rows.length}</span>
              </h2>
              <span className={styles["faint"]}>{group.note}</span>
            </header>
            <ul className={styles["ledgerRows"]}>
              {group.rows.map((project) => (
                <li key={project.id} className={styles["ledgerRow"]}>
                  <Thumb
                    name={project.name}
                    picture={project.picture}
                    mark={project.icon}
                  />
                  <span className={styles["ledgerName"]}>
                    <Name project={project} className={styles["name"]} />
                    <span className={styles["line"]}>
                      {project.line ?? "No line yet"}
                    </span>
                  </span>
                  <span className={styles["ledgerNext"]}>
                    <Next project={project} />
                  </span>
                  <span className={styles["ledgerStage"]}>
                    {project.product ? (
                      <StageCell product={project.product} />
                    ) : null}
                  </span>
                  <span className={styles["ledgerOpens"]}>
                    <Opens project={project} />
                  </span>
                  <span className={styles["ledgerSeen"]}>
                    <span className={styles["faint"]}>{project.sharing}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
    </div>
  );
}

/* ---------- Path: five lanes, Idea to Paid, read left to right ---------- */

function Path({ projects }: { projects: readonly BoardProject[] }) {
  return (
    <div className={styles["path"]}>
      {PRODUCT_STAGES.map((step, index) => {
        const lane = projects.filter((one) => one.product?.stage === step);
        const word = step.charAt(0).toUpperCase() + step.slice(1);
        return (
          <section
            key={step}
            className={styles["lane"]}
            aria-label={`${word}, ${lane.length}`}
          >
            <header className={styles["laneHead"]}>
              <span className={styles["laneStep"]} aria-hidden>
                {index + 1}
              </span>
              <h2 className={styles["laneTitle"]}>{word}</h2>
              <span className={styles["count"]}>{lane.length}</span>
            </header>
            {lane.length === 0 ? (
              <p className={styles["laneEmpty"]}>Nothing here yet</p>
            ) : (
              <ul className={styles["laneCards"]}>
                {lane.map((project) => (
                  <li
                    key={project.id}
                    className={styles["card"]}
                    data-yours={project.next.yours ? "" : undefined}
                  >
                    <span className={styles["cardTop"]}>
                      <Thumb
                        name={project.name}
                        picture={project.picture}
                        mark={project.icon}
                      />
                      <Name project={project} className={styles["name"]} />
                    </span>
                    <span className={styles["proof"]}>
                      {project.product?.proof}
                      {project.product?.quiet ? " · quiet" : ""}
                    </span>
                    <Next project={project} />
                    <span className={styles["cardFoot"]}>
                      <Faces people={project.people} />
                      <span className={styles["faint"]}>{project.sharing}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

/* ---------- Shelf: each project as an object you made ---------- */

function Shelf({ projects }: { projects: readonly BoardProject[] }) {
  return (
    <ul className={styles["shelf"]}>
      {projects.map((project) => (
        <li key={project.id} className={styles["object"]}>
          <span className={styles["cover"]}>
            <Thumb
              name={project.name}
              picture={project.picture}
              mark={project.icon}
              size="tile"
            />
            <span className={styles["coverStage"]}>
              {project.product ? <Ticks project={project} /> : null}
            </span>
          </span>
          <span className={styles["objectBody"]}>
            <Name project={project} className={styles["objectName"]} />
            <span className={styles["line"]}>
              {project.line ?? "No line yet"}
            </span>
          </span>
          <span className={styles["objectFacts"]}>
            <Opens project={project} />
            <Faces people={project.people} />
          </span>
          <span
            className={styles["objectNext"]}
            data-yours={project.next.yours ? "" : undefined}
          >
            <Next project={project} />
          </span>
        </li>
      ))}
    </ul>
  );
}

function Ticks({ project }: { project: BoardProject }): ReactNode {
  const product = project.product;
  if (!product) {
    return null;
  }
  return (
    <span className={styles["ticksWord"]}>
      <span className={styles["ticks"]} aria-hidden>
        {product.path.map((step) => (
          <span
            key={step.stage}
            className={styles["tick"]}
            data-reached={step.reached ? "" : undefined}
          />
        ))}
      </span>
      {product.word}
      {product.quiet ? <span className={styles["faint"]}> · quiet</span> : null}
    </span>
  );
}

/* ---------- Ledger density round ---------- */

type Bucket = { title: string; note: string; rows: readonly BoardProject[] };

function buckets(projects: readonly BoardProject[]): Bucket[] {
  return [
    {
      title: "Waiting on you",
      note: "Someone asked, or only you can take the step",
      rows: projects.filter((one) => one.next.yours),
    },
    {
      title: "Moving",
      note: "Its next step is out in the world",
      rows: projects.filter((one) => !one.next.yours && !one.product?.quiet),
    },
    {
      title: "Quiet",
      note: "Nothing moved in 30 days",
      rows: projects.filter((one) => !one.next.yours && one.product?.quiet),
    },
  ].filter((bucket) => bucket.rows.length > 0);
}

function Days({ days, label }: { days: readonly number[]; label: string }) {
  return (
    <span className={styles["days"]} role="img" aria-label={label}>
      {days.map((count, index) => (
        <span
          key={index}
          data-on={count > 0 ? "" : undefined}
          data-many={count > 1 ? "" : undefined}
        />
      ))}
    </span>
  );
}

function daysLabel(project: BoardProject): string {
  const active = project.days.filter((count) => count > 0).length;
  return active === 0
    ? "No opens in two weeks"
    : `Opened on ${plural(active, "day", "days", true)} of the last fourteen`;
}

/** Tight: one line a project, every column a word. */
function Tight({ projects }: { projects: readonly BoardProject[] }) {
  return (
    <div className={styles["tight"]}>
      {buckets(projects).map((bucket) => (
        <section key={bucket.title} aria-label={bucket.title}>
          <h2 className={styles["tightHead"]}>
            {bucket.title}
            <span className={styles["count"]}>{bucket.rows.length}</span>
          </h2>
          <ul className={styles["ledgerRows"]}>
            {bucket.rows.map((project) => (
              <li key={project.id} className={styles["tightRow"]}>
                <span className={styles["tightName"]}>
                  <Name project={project} className={styles["name"]} />
                </span>
                <span
                  className={styles["tightNext"]}
                  data-yours={project.next.yours ? "" : undefined}
                >
                  {project.next.text}
                </span>
                <span className={styles["tightStage"]}>
                  {project.product ? <Ticks project={project} /> : null}
                </span>
                <span className={styles["tightOpens"]}>
                  {project.opensTotal > 0 ? project.opensTotal : "—"}
                  <span className={styles["srOnly"]}> opens</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Owed: the rows waiting on you open fully; everything else stays one line. */
function Owed({ projects }: { projects: readonly BoardProject[] }) {
  const owed = projects.filter((one) => one.next.yours);
  const rest = projects.filter((one) => !one.next.yours);
  return (
    <div className={styles["owed"]}>
      <section aria-label="Waiting on you">
        <h2 className={styles["ledgerTitle"]}>
          Waiting on you
          <span className={styles["count"]}>{owed.length}</span>
        </h2>
        <ul className={styles["owedCards"]}>
          {owed.map((project) => (
            <li key={project.id} className={styles["owedCard"]}>
              <span className={styles["owedTop"]}>
                <Thumb
                  name={project.name}
                  picture={project.picture}
                  mark={project.icon}
                />
                <span className={styles["ledgerName"]}>
                  <Name project={project} className={styles["name"]} />
                  <span className={styles["faint"]}>
                    {project.product?.word} · {project.product?.proof}
                  </span>
                </span>
              </span>
              {project.ask ? (
                <blockquote className={styles["said"]}>
                  <span className={styles["saidWho"]}>
                    <Face person={project.ask.who} size={22} />
                    {project.ask.who.name}
                    <span className={styles["faint"]}>{project.ask.when}</span>
                  </span>
                  <p>{project.ask.said}</p>
                </blockquote>
              ) : (
                <p className={styles["owedStep"]}>
                  <span className={styles["nextText"]}>
                    {project.next.text}
                  </span>
                  {project.next.meta ? (
                    <span className={styles["nextMeta"]}>
                      {" "}
                      · {project.next.meta}
                    </span>
                  ) : null}
                </p>
              )}
              <span className={styles["owedFoot"]}>
                {project.href ? (
                  <Link href={project.href} className={styles["owedGo"]}>
                    {project.ask ? "Answer" : "Do it"}
                  </Link>
                ) : (
                  <span className={styles["owedGo"]} aria-disabled="true">
                    {project.ask ? "Answer" : "Do it"}
                  </span>
                )}
                <Opens project={project} />
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section aria-label="Everything else">
        <h2 className={styles["tightHead"]}>
          Everything else
          <span className={styles["count"]}>{rest.length}</span>
        </h2>
        <ul className={styles["ledgerRows"]}>
          {rest.map((project) => (
            <li key={project.id} className={styles["tightRow"]}>
              <span className={styles["tightName"]}>
                <Name project={project} className={styles["name"]} />
              </span>
              <span className={styles["tightNext"]}>{project.next.text}</span>
              <span className={styles["tightStage"]}>
                {project.product ? <Ticks project={project} /> : null}
              </span>
              <span className={styles["tightOpens"]}>
                {project.opensTotal > 0 ? project.opensTotal : "—"}
                <span className={styles["srOnly"]}> opens</span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/** Full: every row carries its line, its proof, its fortnight, its people and its fit. */
function Full({ projects }: { projects: readonly BoardProject[] }) {
  return (
    <div className={styles["ledger"]}>
      {buckets(projects).map((bucket) => (
        <section key={bucket.title} aria-label={bucket.title}>
          <header className={styles["ledgerHead"]}>
            <h2 className={styles["ledgerTitle"]}>
              {bucket.title}
              <span className={styles["count"]}>{bucket.rows.length}</span>
            </h2>
            <span className={styles["faint"]}>{bucket.note}</span>
          </header>
          <ul className={styles["ledgerRows"]}>
            {bucket.rows.map((project) => (
              <li key={project.id} className={styles["fullRow"]}>
                <Thumb
                  name={project.name}
                  picture={project.picture}
                  mark={project.icon}
                />
                <span className={styles["fullMain"]}>
                  <span className={styles["fullTop"]}>
                    <Name project={project} className={styles["name"]} />
                    <span className={styles["faint"]}>{project.sharing}</span>
                  </span>
                  <span className={styles["line"]}>
                    {project.line ?? "No line yet"}
                  </span>
                  {project.ask ? (
                    <span className={styles["fullAsk"]}>
                      <Face person={project.ask.who} size={18} />
                      <span>
                        <strong>{project.ask.who.name}</strong>{" "}
                        {project.ask.said}
                      </span>
                    </span>
                  ) : (
                    <Next project={project} />
                  )}
                </span>
                <dl className={styles["facts"]}>
                  <div>
                    <dt>Stage</dt>
                    <dd>
                      {project.product ? (
                        <StageCell product={project.product} />
                      ) : (
                        "—"
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>Two weeks</dt>
                    <dd>
                      <Days days={project.days} label={daysLabel(project)} />
                      <span className={styles["num"]}>
                        {project.opensTotal > 0
                          ? `${project.opensTotal} in 12 wk`
                          : "No opens yet"}
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt>Reached</dt>
                    <dd>
                      {project.people.length > 0 ? (
                        <Faces people={project.people} max={4} />
                      ) : (
                        <span className={styles["faint"]}>Nobody yet</span>
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>Fits</dt>
                    <dd>
                      {project.fit ? (
                        <span className={styles["fit"]}>
                          {project.fit.name}
                          <span className={styles["faint"]}>
                            {project.fit.from}
                          </span>
                        </span>
                      ) : (
                        <span className={styles["faint"]}>Nothing open</span>
                      )}
                    </dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
