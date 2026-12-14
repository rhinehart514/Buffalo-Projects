"use client";

import type { ReactNode } from "react";

import styles from "./Instrument.module.css";
import { PageCrumbs, type PageCrumb } from "./PageHead";

import { Button } from "@/components/ui/Button";
import { Freshness } from "@/components/ui/Freshness";
import { Tooltip } from "@/components/ui/Tooltip";
import {
  Bot,
  Broadcast,
  Coins,
  GitCommitHorizontal,
  Globe,
  Hammer,
  Lightbulb,
  Plugs,
  Rocket,
  Users,
} from "@/icons";
import { SourceMark, type SourceMarkName } from "@/icons/SourceMark";
import { cn } from "@/lib/utils";

/*
 * The Instrument frame (12/14), shared by every signed-in page so no page
 * drifts: the 48px page bar (title, a purpose of six words or fewer, one
 * blue button), one lead row (up to four figures each with a chart, or one
 * sentence from data and one chart), then a chart table where every column
 * is a chart. Real marks for real things (BrandMark), Stage as a glyph
 * (StageGlyph), and an EmptySlot that names the source that would fill it.
 * The charts are in Chart.tsx.
 */

/* ---------- the proof stamp ---------- */

/**
 * Interim copy of `SourceStamp` from branch t3/brand-sections-features
 * (components/patterns/PageHead), same props, signed-in use only (no
 * `ask`). Once that branch merges, replace this function and its
 * interface with `export { SourceStamp, type SourceStampProps } from
 * "./PageHead";` and every page keeps working.
 */
export interface SourceStampProps {
  /** Whose word it is, after "From": "GitHub". */
  readonly from: string;
  /** When we last read those sources: an instant, or a calendar day. */
  readonly checkedAt: string | null;
  /** Hours before the check counts as an earlier one. Default 48. */
  readonly staleAfterHours?: number;
  /** Fixed in tests and fixtures; the page's render time otherwise. */
  readonly now?: Date;
  /**
   * `row`: inside a row that already names the source (Sources), only the
   * time shows; the whole line stays its accessible name.
   */
  readonly size?: "line" | "row";
}

const STAMP_TIME = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export function SourceStamp({
  from,
  checkedAt,
  staleAfterHours = 48,
  now = new Date(),
  size = "line",
}: SourceStampProps) {
  const checked = checkedAt ? new Date(checkedAt) : null;
  const valid = checked && !Number.isNaN(checked.getTime()) ? checked : null;
  const stale =
    !valid || now.getTime() - valid.getTime() > staleAfterHours * 3_600_000;
  return (
    <p
      className={styles["stamp"]}
      data-slot="source-stamp"
      data-size={size}
      data-stale={stale ? "" : undefined}
    >
      <Freshness
        state={stale ? "stale" : "current"}
        size="sm"
        label={stale ? "Checked on an earlier day" : "Checked recently"}
      />
      {size === "row" ? (
        <span>
          <span className="sr-only">From {from} · checked </span>
          {valid && checkedAt ? (
            <time dateTime={checkedAt}>{STAMP_TIME.format(valid)}</time>
          ) : (
            "Not read yet"
          )}
        </span>
      ) : (
        <span>
          From {from}
          {valid && checkedAt ? (
            <>
              {" · checked "}
              <time dateTime={checkedAt}>{STAMP_TIME.format(valid)}</time>
            </>
          ) : null}
        </span>
      )}
    </p>
  );
}

/* ---------- the page bar ---------- */

/**
 * Every signed-in page opens with it: title, what the page is for in six
 * words or fewer, the stamp, then one blue button at the far end. `tools`
 * sits before the button (a range switch), never a second blue button.
 */
export function PageBar({
  crumbs = [],
  title,
  purpose,
  stamp = null,
  tools = null,
  action = null,
}: {
  /** Where a record sits, outermost first: Projects, before its name. */
  crumbs?: readonly PageCrumb[];
  title: string;
  purpose: string;
  stamp?: SourceStampProps | null;
  tools?: ReactNode;
  /** The one primary action: a `Button` or `ButtonLink` at its default. */
  action?: ReactNode;
}) {
  return (
    <PageCrumbs
      crumbs={crumbs}
      title={title}
      purpose={purpose}
      actions={
        stamp || tools || action ? (
          <div className={styles["barEnd"]}>
            {stamp ? (
              <span className={styles["barStamp"]}>
                <SourceStamp {...stamp} />
              </span>
            ) : null}
            {tools}
            {action}
          </div>
        ) : null
      }
    />
  );
}

/* ---------- the lead row ---------- */

/** Up to four Figures, or one LeadSentence: the same slot and height. */
export function LeadRow({
  label,
  busy = false,
  children,
}: {
  /** What the row sums up, for assistive tech: "Across your projects". */
  label: string;
  busy?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      className={styles["lead"]}
      aria-label={label}
      aria-busy={busy || undefined}
    >
      {children}
    </section>
  );
}

/**
 * One figure: a label of three words or fewer, the number at 30 with a
 * short unit, and its chart under it. `empty` replaces number and chart
 * with the slot that names the source that would fill it.
 */
export function Figure({
  label,
  value,
  unit,
  tone,
  chart,
  empty,
  note,
}: {
  label: string;
  value?: string;
  /** A short unit, or the marks it is read from (agents' logos). */
  unit?: ReactNode;
  tone?: "warn" | undefined;
  chart?: ReactNode;
  empty?: ReactNode;
  /** How it is worked out, one mono line under the chart (a record page). */
  note?: string | undefined;
}) {
  return (
    <div className={styles["figure"]} data-tone={tone}>
      <h2 className={styles["figureLabel"]}>{label}</h2>
      {empty ?? (
        <>
          <p className={styles["figureLine"]}>
            <span className={styles["figureValue"]}>{value}</span>
            {unit ? <span className={styles["figureUnit"]}>{unit}</span> : null}
          </p>
          <div className={styles["figureChart"]}>{chart}</div>
        </>
      )}
      {note ? <p className={styles["figureNote"]}>{note}</p> : null}
    </div>
  );
}

/** The lead row as one sentence built from data, and one hero chart. */
export function LeadSentence({
  children,
  chart,
}: {
  children: ReactNode;
  chart: ReactNode;
}) {
  return (
    <div className={styles["sentence"]}>
      <p className={styles["sentenceText"]}>{children}</p>
      <div className={styles["figureChart"]}>{chart}</div>
    </div>
  );
}

/**
 * Figures on the same hairlines as the lead row, further down a page or in
 * Peek: the same Figure at a smaller chart, two or four to a row.
 */
export function FigureGrid({
  label,
  columns = 4,
  children,
}: {
  label: string;
  columns?: 2 | 4;
  children: ReactNode;
}) {
  return (
    <section
      className={styles["figures"]}
      data-columns={columns}
      aria-label={label}
    >
      {children}
    </section>
  );
}

/* ---------- the chart table ---------- */

export interface ChartColumn {
  readonly key: string;
  /** Three words or fewer. */
  readonly label: string;
}

/**
 * Records in rows, every column a chart. Wide, it scrolls sideways with the
 * row heads held at the left edge. Rows are ChartRow; a cell is ChartCell.
 */
export function ChartTable({
  caption,
  head,
  columns,
  children,
}: {
  /** Read by assistive tech: what the rows are and over what time. */
  caption: string;
  /** The first column's label: "Project", "Source", "Agent". */
  head: string;
  columns: readonly ChartColumn[];
  children: ReactNode;
}) {
  return (
    <div className={styles["scroller"]}>
      <table className={styles["table"]}>
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">{head}</th>
            {columns.map((column) => (
              <th scope="col" key={column.key}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

/**
 * One record: its head (RowHead) and its cells. A click anywhere but a link
 * or button inside opens it (Peek); `quiet` greys a record that needs a look.
 */
export function ChartRow({
  head,
  selected = false,
  quiet = false,
  onOpen,
  children,
}: {
  head: ReactNode;
  selected?: boolean;
  quiet?: boolean;
  onOpen?: (() => void) | undefined;
  children: ReactNode;
}) {
  return (
    <tr
      className={cn(styles["row"], onOpen && styles["opens"])}
      data-quiet={quiet ? "" : undefined}
      data-selected={selected ? "" : undefined}
      onClick={(event) => {
        if (onOpen && !(event.target as HTMLElement).closest("a, button")) {
          onOpen();
        }
      }}
    >
      <th scope="row" className={styles["rowHead"]}>
        {head}
      </th>
      {children}
    </tr>
  );
}

/**
 * A row's head: the record's glyph (StageGlyph), its name (a link the page
 * gives), and the marks of what feeds it, never a line of words.
 */
export function RowHead({
  glyph,
  name,
  marks,
}: {
  glyph?: ReactNode;
  name: ReactNode;
  marks?: ReactNode;
}) {
  return (
    <span className={styles["head"]}>
      {glyph ? <span className={styles["headGlyph"]}>{glyph}</span> : null}
      <span className={styles["headName"]}>{name}</span>
      {marks ? <span className={styles["headMarks"]}>{marks}</span> : null}
    </span>
  );
}

/**
 * A cell: its exact value in mono over its chart. `warn` turns it amber.
 * Without a value (a row of glyphs that says it all), the line stays so the
 * charts beside it still line up.
 */
export function ChartCell({
  value,
  tone,
  children,
}: {
  value?: string | undefined;
  tone?: "warn" | undefined;
  /** The chart, one of the six in Chart.tsx. */
  children: ReactNode;
}) {
  return (
    <td className={styles["cellBox"]}>
      <div className={styles["cell"]} data-tone={tone}>
        <span
          className={styles["cellValue"]}
          aria-hidden={value ? undefined : true}
        >
          {value ?? "\u00a0"}
        </span>
        {children}
      </div>
    </td>
  );
}

/** A cell with nothing to chart: a flat line, said in its name. */
export function ChartCellNone({ label }: { label: string }) {
  return (
    <td className={styles["cellBox"]}>
      <div className={styles["cell"]}>
        <span className={styles["cellValue"]} aria-hidden="true">
          –
        </span>
        <span className={styles["none"]} role="img" aria-label={label} />
      </div>
    </td>
  );
}

/** Cells that span the rest of the row, for an EmptySlot. */
export function ChartRowSpan({
  span,
  children,
}: {
  span: number;
  children: ReactNode;
}) {
  return (
    <td colSpan={span} className={styles["span"]}>
      {children}
    </td>
  );
}

/* ---------- marks ---------- */

/** A mark that is a service's own logo, or one of the product's glyphs. */
export type BrandMarkName = SourceMarkName | "site" | "agent" | "source";

/**
 * A real mark for a real thing: a source's or an agent's own logo (Simple
 * Icons, monochrome), else the product glyph for a kind with no logo: a site
 * (globe), an agent (robot), any source (plugs). `label` is its name.
 */
export function BrandMark({
  name,
  label,
  size = 16,
  className,
}: {
  name: BrandMarkName;
  label: string;
  size?: 12 | 16 | 20;
  className?: string;
}) {
  const glyph =
    name === "site" ? (
      <Globe size={size} aria-hidden="true" />
    ) : name === "agent" ? (
      <Bot size={size} aria-hidden="true" />
    ) : name === "source" ? (
      <Plugs size={size} aria-hidden="true" />
    ) : (
      <SourceMark source={name} width={size} height={size} />
    );
  return (
    <Tooltip label={label}>
      <span
        className={cn(styles["mark"], className)}
        role="img"
        aria-label={label}
      >
        {glyph}
      </span>
    </Tooltip>
  );
}

/* ---------- Stage ---------- */

export type StageName = "idea" | "building" | "live" | "used" | "paid";

const STAGE: Readonly<
  Record<StageName, { readonly word: string; readonly glyph: typeof Lightbulb }>
> = {
  idea: { word: "Idea", glyph: Lightbulb },
  building: { word: "Building", glyph: Hammer },
  live: { word: "Live", glyph: Broadcast },
  used: { word: "Used", glyph: Users },
  paid: { word: "Paid", glyph: Coins },
};

/**
 * A project's Stage as a glyph: a bulb for an idea, a hammer while building,
 * a signal once live, people once used, coins once paid. The word is its
 * name and its tooltip; `word` prints it beside the glyph (Peek, a record).
 */
export function StageGlyph({
  stage,
  word = false,
}: {
  stage: StageName;
  word?: boolean;
}) {
  const { word: name, glyph: Glyph } = STAGE[stage];
  const mark = (
    <span
      className={styles["stage"]}
      data-stage={stage}
      role="img"
      aria-label={`Stage: ${name}`}
    >
      <Glyph size={16} aria-hidden="true" />
    </span>
  );
  if (!word) {
    return <Tooltip label={name}>{mark}</Tooltip>;
  }
  return (
    <span className={styles["stageWord"]}>
      {mark}
      <span aria-hidden="true">{name}</span>
    </span>
  );
}

/* ---------- the empty slot ---------- */

/**
 * Where a measure has no source yet: the marks of the sources that would
 * fill it, "From GitHub or a site", and the way to connect one. Never a
 * sketch number in its place.
 */
export function EmptySlot({
  sources,
  action = null,
  compact = false,
}: {
  sources: readonly { readonly name: BrandMarkName; readonly label: string }[];
  /** "Connect a source": a secondary ButtonLink. */
  action?: ReactNode;
  /**
   * Inside one table cell: the marks and the action only, on a dashed
   * baseline; "From Stripe" stays the slot's accessible words.
   */
  compact?: boolean;
}) {
  const names = sources.map((source) => source.label);
  const from =
    names.length > 1
      ? `${names.slice(0, -1).join(", ")} or ${names.at(-1)}`
      : (names[0] ?? "a source");
  return (
    <div className={styles["empty"]} data-compact={compact ? "" : undefined}>
      <span className={styles["emptyMarks"]}>
        {sources.map((source) => (
          <BrandMark
            key={source.name}
            name={source.name}
            label={source.label}
          />
        ))}
      </span>
      <span className={compact ? "sr-only" : styles["emptyWords"]}>
        From {from}
      </span>
      {action}
    </div>
  );
}

/** The bar's one blue button that opens something on the page. */
export function BarButton({
  label,
  pressed,
  onClick,
}: {
  label: string;
  pressed?: boolean;
  onClick: () => void;
}) {
  return (
    <Button size="sm" aria-expanded={pressed} onClick={onClick}>
      {label}
    </Button>
  );
}

/* ---------- Stage ladder ---------- */

const STAGES: readonly StageName[] = [
  "idea",
  "building",
  "live",
  "used",
  "paid",
];

export interface Marked {
  readonly name: BrandMarkName;
  readonly label: string;
}

/**
 * Where a record stands on the five Stage rungs: done in ink, the current
 * rung in blue, each rung not reached yet a dashed slot with the marks of
 * the sources that would fill it. `reached` dates a rung from the evidence
 * that filled it. `compact` (Peek) keeps the marks and drops the words.
 */
export function StageLadder({
  stage,
  reached = {},
  fills = {},
  compact = false,
}: {
  stage: StageName;
  reached?: Partial<
    Record<StageName, { readonly at: string; readonly mark: Marked }>
  >;
  fills?: Partial<Record<StageName, readonly Marked[]>>;
  compact?: boolean;
}) {
  const at = STAGES.indexOf(stage);
  return (
    <ol
      className={styles["ladder"]}
      data-compact={compact ? "" : undefined}
      aria-label={`Stage: ${STAGE[stage].word}`}
    >
      {STAGES.map((rung, index) => {
        const { word, glyph: Glyph } = STAGE[rung];
        const state = index < at ? "done" : index === at ? "current" : "ahead";
        const evidence = reached[rung];
        const from = fills[rung] ?? [];
        return (
          <li
            key={rung}
            className={styles["rung"]}
            data-state={state}
            aria-current={state === "current" ? "step" : undefined}
          >
            <span className={styles["rungBar"]} aria-hidden="true" />
            <span className={styles["rungName"]}>
              <Glyph size={16} aria-hidden="true" />
              {word}
            </span>
            {state !== "ahead" && evidence ? (
              <span className={styles["rungFact"]}>
                <BrandMark
                  name={evidence.mark.name}
                  label={`From ${evidence.mark.label}`}
                  size={12}
                />
                {compact ? null : (
                  <time dateTime={evidence.at}>{dayOf(evidence.at)}</time>
                )}
              </span>
            ) : state === "ahead" && from.length ? (
              <span className={styles["rungSlot"]}>
                {from.map((mark) => (
                  <BrandMark
                    key={mark.name}
                    name={mark.name}
                    label={mark.label}
                    size={12}
                  />
                ))}
                {compact ? null : (
                  <span>
                    From {from.map((mark) => mark.label).join(" or ")}
                  </span>
                )}
              </span>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

const DAY = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  month: "short",
  day: "numeric",
});

function dayOf(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : DAY.format(date);
}

/* ---------- record rows ---------- */

export interface RecordRowItem {
  readonly id: string;
  /** When it happened: an instant. */
  readonly at: string;
  readonly title: string;
  readonly href?: string | null;
  /** Going live draws the rocket in blue; anything else is progress. */
  readonly live: boolean;
  /** The source that wrote it. */
  readonly mark: Marked;
}

/**
 * A few dated facts from the record, each with the mark of the source that
 * wrote it: the date, a rocket when it went live (a commit glyph
 * otherwise), the title, the source. Never a running log.
 */
export function RecordRows({
  label,
  rows,
}: {
  label: string;
  rows: readonly RecordRowItem[];
}) {
  return (
    <ol className={styles["records"]} aria-label={label}>
      {rows.map((row) => (
        <li
          key={row.id}
          className={styles["record"]}
          data-live={row.live ? "" : undefined}
        >
          <time className={styles["recordDate"]} dateTime={row.at}>
            {dayOf(row.at)}
          </time>
          <span
            className={styles["recordKind"]}
            role="img"
            aria-label={row.live ? "Went live" : "Progress"}
          >
            {row.live ? (
              <Rocket size={16} aria-hidden="true" />
            ) : (
              <GitCommitHorizontal size={16} aria-hidden="true" />
            )}
          </span>
          <span className={styles["recordTitle"]}>
            {row.href ? (
              <a
                href={row.href}
                rel="nofollow noopener noreferrer"
                target="_blank"
              >
                {row.title}
              </a>
            ) : (
              row.title
            )}
          </span>
          <BrandMark
            name={row.mark.name}
            label={`From ${row.mark.label}`}
            size={12}
          />
        </li>
      ))}
    </ol>
  );
}
