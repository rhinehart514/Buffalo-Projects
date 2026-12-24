"use client";

import type { CSSProperties, ReactNode } from "react";

import styles from "./Instrument.module.css";
import { PageCrumbs, type PageCrumb } from "./PageHead";

import { Link } from "@/components/common/Link";
import { Button } from "@/components/ui/Button";
import { Freshness } from "@/components/ui/Freshness";
import { Popover } from "@/components/ui/Popover";
import { RollingNumber } from "@/components/ui/RollingNumber";
import { Tooltip } from "@/components/ui/Tooltip";
import {
  Bot,
  Broadcast,
  CaretRight,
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
import { BUFFALO_TIME_ZONE } from "@/time/buffaloDate";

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
  timeZone: BUFFALO_TIME_ZONE,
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
  beside = null,
  filters = null,
  stamp = null,
  tools = null,
  action = null,
}: {
  /** Where a record sits, outermost first: Projects, before its name. */
  crumbs?: readonly PageCrumb[];
  title: string;
  purpose: string;
  /** One small control by the title: a project's sharing chip. */
  beside?: ReactNode;
  /** A list's chips after the purpose: `IndexFilters look="bar"`. */
  filters?: ReactNode;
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
      beside={beside}
      filters={filters}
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
  announce,
  children,
}: {
  /** What the row sums up, for assistive tech: "Across your projects". */
  label: string;
  busy?: boolean;
  /** Said politely when the clock moves: "Week of Nov 17". */
  announce?: string | null | undefined;
  children: ReactNode;
}) {
  return (
    <section
      className={styles["lead"]}
      aria-label={label}
      aria-busy={busy || undefined}
    >
      {children}
      <span className="sr-only" aria-live="polite">
        {announce ?? ""}
      </span>
    </section>
  );
}

/**
 * One figure (the canvas's Figure, 12/17): a label of three words or fewer,
 * the number at 24 with a short unit and its small chart beside it, and one
 * plain line under it saying what it counts. `empty` replaces number and
 * chart with the slot that names the source that would fill it.
 */
export function Figure({
  label,
  value,
  unit,
  tone,
  chart,
  empty,
  delta,
  when,
  evidence,
  note,
}: {
  label: string;
  value?: string;
  /** A short unit, or the marks it is read from (agents' logos). */
  unit?: ReactNode;
  tone?: "warn" | undefined;
  chart?: ReactNode;
  empty?: ReactNode;
  /**
   * The change against the week before, signed ("+2", "−5 pts"), and how a
   * screen reader says it. Omitted when there is no week before.
   */
  delta?: FigureDelta | null | undefined;
  /** The week the clock is on ("Week of Nov 17"); unset at now. */
  when?: string | null | undefined;
  /** What the number is made of: an EvidenceTip's name and body. */
  evidence?: { readonly label: string; readonly body: ReactNode } | undefined;
  /** What the number counts, one quiet line under it: "from 180 employers". */
  note?: string | undefined;
}) {
  return (
    <div
      className={styles["figure"]}
      data-tone={tone}
      data-when={when ? "" : undefined}
    >
      <h2 className={styles["figureLabel"]}>
        {label}
        {when ? <span className={styles["figureWhen"]}>{when}</span> : null}
      </h2>
      {empty ?? (
        <>
          <div className={styles["figureLine"]}>
            <span className={styles["figureValue"]}>
              {evidence ? (
                <EvidenceTip
                  label={evidence.label}
                  value={
                    value === undefined ? undefined : (
                      <RollingNumber text={value} of={when ?? null} />
                    )
                  }
                  variant="figure"
                >
                  {evidence.body}
                </EvidenceTip>
              ) : value === undefined ? null : (
                <RollingNumber text={value} of={when ?? null} />
              )}
            </span>
            {unit ? <span className={styles["figureUnit"]}>{unit}</span> : null}
            {delta ? (
              <span className={styles["figureDelta"]}>
                {/* No change draws nothing: a bare "0" reads as a count. */}
                {delta.same ? null : (
                  <span aria-hidden="true">{delta.text}</span>
                )}
                <span className="sr-only">{delta.label}</span>
              </span>
            ) : null}
            {chart ? (
              <div className={styles["figureChart"]}>{chart}</div>
            ) : null}
          </div>
        </>
      )}
      {note ? <p className={styles["figureNote"]}>{note}</p> : null}
    </div>
  );
}

export interface FigureDelta {
  /** Signed and short: "+2", "−1", "+5 pts", "0". */
  readonly text: string;
  /** Said in full: "2 more than the week before". */
  readonly label: string;
  /** No change: said to a screen reader, never drawn. */
  readonly same?: boolean;
}

/**
 * A figure's change against the week before, from its weekly values: "+2",
 * "−1", "0". `unit` follows the number ("pts" for a share). Null without a
 * week before.
 */
export function deltaOf(
  now: number | null | undefined,
  before: number | null | undefined,
  unit = "",
): FigureDelta | null {
  if (
    now === null ||
    now === undefined ||
    before === null ||
    before === undefined
  ) {
    return null;
  }
  const change = Math.round(now - before);
  const sign = change > 0 ? "+" : change < 0 ? "−" : "";
  const size = Math.abs(change);
  return {
    same: change === 0,
    text: `${sign}${size}${unit ? ` ${unit}` : ""}`,
    label:
      change === 0
        ? "Same as the week before"
        : `${size}${unit ? ` ${unit}` : ""} ${change > 0 ? "more" : "fewer"} than the week before`,
  };
}

/**
 * The lead sentence: one Cal Sans sentence built from data that answers the
 * visitor's question, with a hero chart beside it (signed in), or a plain
 * line and a `legend` of what the list holds under it (public pages).
 */
export function LeadSentence({
  children,
  chart = null,
  detail = null,
  legend = null,
}: {
  children: ReactNode;
  chart?: ReactNode;
  /** One plain line under the sentence: what to check before you go. */
  detail?: ReactNode;
  /** A `LeadLegend` of what the list holds, under the sentence. */
  legend?: ReactNode;
}) {
  return (
    <div className={styles["sentence"]} data-chart={chart ? "" : undefined}>
      <div className={styles["sentenceCopy"]}>
        <p className={styles["sentenceText"]}>{children}</p>
        {detail ? <p className={styles["sentenceDetail"]}>{detail}</p> : null}
        {legend}
      </div>
      {chart ? <div className={styles["sentenceChart"]}>{chart}</div> : null}
    </div>
  );
}

export interface LeadLegendItem {
  readonly label: string;
  readonly count?: number | undefined;
  /** The one the sentence is about, or the filter that is on: a blue dot. */
  readonly on?: boolean | undefined;
  /** A link to the list narrowed to it. */
  readonly href?: string | undefined;
}

/**
 * What a list holds, as dots and words under the lead sentence:
 * "● Healthcare 1,247 ● Retail & food 935". One blue dot at most.
 */
export function LeadLegend({
  label,
  items,
}: {
  /** What the items are, for assistive tech: "Jobs by field". */
  label: string;
  items: readonly LeadLegendItem[];
}) {
  return (
    <ul className={styles["legend"]} aria-label={label}>
      {items.map((item) => {
        const words = (
          <>
            {item.label}
            {item.count === undefined
              ? null
              : ` ${item.count.toLocaleString("en-US")}`}
          </>
        );
        return (
          <li key={item.label} data-on={item.on ? "" : undefined}>
            {item.href ? (
              <Link
                href={item.href}
                aria-current={item.on ? "page" : undefined}
              >
                {words}
              </Link>
            ) : (
              words
            )}
          </li>
        );
      })}
    </ul>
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
  /**
   * What its number counts, under the label (12/16): "of 100", "vs. usual".
   * Said once in the head so no cell needs words under its value.
   */
  readonly unit?: string;
  /** A fixed width in spacing units, for a column whose value is short. */
  readonly width?: number;
}

/**
 * Records in rows, every column a chart. Wide, it scrolls sideways with the
 * row heads held at the left edge. Rows are ChartRow; a cell is ChartCell.
 */
export function ChartTable({
  caption,
  head,
  columns,
  dense = false,
  actions = false,
  children,
}: {
  /** Read by assistive tech: what the rows are and over what time. */
  caption: string;
  /** The first column's label: "Project", "Source", "Agent". */
  head: string;
  columns: readonly ChartColumn[];
  /** Rows 36px tall, for a table set up for many records. */
  dense?: boolean;
  /** Each row ends in a cell of its own actions (`ChartActions`). */
  actions?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={styles["scroller"]}>
      <table
        className={styles["table"]}
        data-dense={dense ? "" : undefined}
        data-actions={actions ? "" : undefined}
      >
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">{head}</th>
            {columns.map((column) => (
              <th
                scope="col"
                key={column.key}
                style={
                  column.width === undefined
                    ? undefined
                    : { width: `calc(var(--spacing) * ${column.width})` }
                }
              >
                <span className={styles["colLabel"]}>{column.label}</span>
                {column.unit ? (
                  <span className={styles["colUnit"]}>{column.unit}</span>
                ) : null}
              </th>
            ))}
            {actions ? (
              <th scope="col" className={styles["actionsHead"]}>
                <span className="sr-only">Actions</span>
              </th>
            ) : null}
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
  rowId,
  selected = false,
  quiet = false,
  active = false,
  arrived = false,
  index,
  onOpen,
  children,
}: {
  head: ReactNode;
  /** The record's id, so the page can find its row (to open from, focus). */
  rowId?: string | undefined;
  selected?: boolean;
  quiet?: boolean;
  /** The keyboard's row (J and K move it): a 2px edge, scrolled into view. */
  active?: boolean;
  /** Something arrived since the person last looked: raised to the top. */
  arrived?: boolean;
  /** Its place in the table, so its charts draw in a beat after the row above. */
  index?: number | undefined;
  onOpen?: (() => void) | undefined;
  children: ReactNode;
}) {
  return (
    <tr
      className={cn(styles["row"], onOpen && styles["opens"])}
      data-row={rowId}
      style={
        index === undefined ? undefined : ({ "--row": index } as CSSProperties)
      }
      data-quiet={quiet ? "" : undefined}
      data-selected={selected ? "" : undefined}
      data-active={active ? "" : undefined}
      data-arrived={arrived ? "" : undefined}
      ref={(node) => {
        if (node && active) {
          node.scrollIntoView({ block: "nearest" });
        }
      }}
      onClick={(event) => {
        // A menu opened from the row is drawn elsewhere but its clicks still
        // bubble here through React: choosing an item is not opening the row.
        if (
          onOpen &&
          !(event.target as HTMLElement).closest('a, button, [role="menu"]')
        ) {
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
  note,
  presence,
}: {
  glyph?: ReactNode;
  name: ReactNode;
  marks?: ReactNode;
  /** A quiet mark under the name: `SinceMark`. */
  note?: ReactNode;
  /** The agent on it right now, under the name (before `note`): `AgentPresence`. */
  presence?: ReactNode;
}) {
  return (
    <span className={styles["head"]}>
      {glyph ? <span className={styles["headGlyph"]}>{glyph}</span> : null}
      <span className={styles["headText"]}>
        <span className={styles["headName"]}>{name}</span>
        {presence ?? note}
      </span>
      {marks ? <span className={styles["headMarks"]}>{marks}</span> : null}
    </span>
  );
}

/** "since Tue": something arrived since the person last looked. */
export function SinceMark({ since }: { since: string }) {
  return <span className={styles["since"]}>{since}</span>;
}

/**
 * An agent working on the record right now: its mark with a soft ring that
 * breathes (still under reduced motion), and its own focus line.
 */
export function AgentPresence({
  name,
  label,
  focus,
}: {
  name: BrandMarkName;
  /** The agent's name: "Claude". */
  label: string;
  /** Its focus line, in its own words. */
  focus: string;
}) {
  return (
    <span className={styles["presence"]}>
      <span className={styles["presenceMark"]}>
        <BrandMark name={name} label={`${label}, working now`} size={12} />
      </span>
      <span className={styles["presenceWords"]}>
        {label} · {focus}
      </span>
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
  changed = false,
  side = false,
  evidence,
  children,
}: {
  value?: string | undefined;
  tone?: "warn" | undefined;
  /** The value to the right of its chart: an instrument drawn at its own size. */
  side?: boolean;
  /**
   * Something arrived here since the last look: a link-blue dot after the
   * value that stays until the next look (12/16), so a change made away from
   * where someone was looking is still there when they get to it.
   */
  changed?: boolean;
  /** What the value is made of: an `EvidenceTip`'s body, opened from the value. */
  evidence?: { readonly label: string; readonly body: ReactNode } | undefined;
  /** The chart, one of those in Chart.tsx. */
  children: ReactNode;
}) {
  return (
    <td className={styles["cellBox"]}>
      <div className={styles["cellFrame"]}>
        <div
          className={styles["cell"]}
          data-tone={tone}
          data-changed={changed ? "" : undefined}
          data-side={side ? "" : undefined}
        >
          {evidence && value ? (
            <EvidenceTip label={evidence.label} value={value}>
              {evidence.body}
            </EvidenceTip>
          ) : (
            <span
              className={styles["cellValue"]}
              aria-hidden={value ? undefined : true}
            >
              {value ?? " "}
            </span>
          )}
          {changed ? (
            <span className="sr-only">New since you last looked.</span>
          ) : null}
          {children}
        </div>
      </div>
    </td>
  );
}

/**
 * A number that says what it is made of: hovering, focusing or tapping it
 * opens a small reading popover (counts by kind and source, the newest
 * records linked). `label` names the number for a screen reader.
 */
export function EvidenceTip({
  label,
  value,
  children,
  variant = "cell",
}: {
  label: string;
  value: ReactNode;
  children: ReactNode;
  /** `figure`: a lead figure's number at 30. */
  variant?: "cell" | "figure";
}) {
  return (
    <Popover.Root>
      <Popover.Trigger
        openOnHover
        delay={250}
        closeDelay={120}
        className={styles["evidenceValue"]}
        data-variant={variant}
        aria-label={label}
      >
        {value}
      </Popover.Trigger>
      <Popover.Content size="tip" side="bottom" align="start" sideOffset={6}>
        <div className={styles["evidence"]}>{children}</div>
      </Popover.Content>
    </Popover.Root>
  );
}

/** An EvidenceTip's body: one line of counts, then the newest records. */
export function EvidenceBody({
  head,
  records,
}: {
  /** "25 of 28 days: 312 commits, 47 production deploys, from GitHub". */
  head: string;
  records: readonly {
    readonly key: string;
    readonly title: string;
    readonly when: string;
    readonly href: string | null;
  }[];
}) {
  return (
    <>
      <p className={styles["evidenceHead"]}>{head}</p>
      {records.length ? (
        <ul className={styles["evidenceList"]}>
          {records.map((record) => (
            <li key={record.key}>
              {record.href ? (
                <a
                  href={record.href}
                  target="_blank"
                  rel="noreferrer"
                  className={styles["evidenceTitle"]}
                >
                  {record.title}
                </a>
              ) : (
                <span className={styles["evidenceTitle"]}>{record.title}</span>
              )}
              <span className={styles["evidenceWhen"]}>{record.when}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </>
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

/**
 * A cell whose measure no connected source can report: the compact
 * EmptySlot naming the sources that would, never a 0 that reads as measured.
 * Marks on a dashed baseline, like every empty cell; the words are its
 * accessible name, never a line under the chart.
 */
export function ChartCellEmpty({
  sources,
  words,
}: {
  sources: readonly { readonly name: BrandMarkName; readonly label: string }[];
  /** One line; the marks name each source (their tooltips say it in full). */
  words?: string | undefined;
}) {
  return (
    <td className={styles["cellBox"]}>
      <EmptySlot sources={sources} words={words} compact />
    </td>
  );
}

/**
 * Records folded into one row ("3 quiet · 68 to 80 days"): a button that
 * opens and closes them, and a small strip per record so the fold still
 * shows its shape. The folded rows follow it when open.
 */
export function ChartFold({
  label,
  span,
  open,
  onToggle,
  strips,
}: {
  label: string;
  /** Columns after the head. */
  span: number;
  open: boolean;
  onToggle: () => void;
  /** One small chart per folded record. */
  strips: ReactNode;
}) {
  return (
    <tr className={styles["fold"]} data-open={open ? "" : undefined}>
      <th scope="row" className={styles["rowHead"]}>
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={open}
          onClick={onToggle}
        >
          <CaretRight
            size={12}
            aria-hidden="true"
            className={styles["foldCaret"]}
          />
          {label}
        </Button>
      </th>
      <td colSpan={span}>
        <div className={styles["foldStrips"]} aria-hidden={open || undefined}>
          {strips}
        </div>
      </td>
    </tr>
  );
}

/**
 * A heading row over the records that share something (a Stage): its glyph,
 * its word and how many, and a caret that folds its rows away.
 */
export function ChartGroup({
  label,
  glyph,
  count,
  span,
  open,
  onToggle,
}: {
  label: string;
  glyph?: ReactNode;
  count: number;
  /** Every column, the head and the actions included. */
  span: number;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <tr className={styles["group"]} data-open={open ? "" : undefined}>
      <th scope="colgroup" colSpan={span}>
        <Button
          variant="ghost"
          size="xs"
          className={styles["groupToggle"]}
          aria-expanded={open}
          onClick={onToggle}
        >
          <CaretRight
            size={12}
            aria-hidden="true"
            className={styles["foldCaret"]}
          />
          {glyph}
          <span>{label}</span>
          <span className={styles["groupCount"]}>{count}</span>
        </Button>
      </th>
    </tr>
  );
}

/** A row's last cell: its own actions, a menu's trigger. */
export function ChartActions({ children }: { children: ReactNode }) {
  return <td className={styles["actions"]}>{children}</td>;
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
/**
 * A Stage's word under a row's name (12/16): the glyph beside the name is
 * learned from this, so nobody has to remember what a hammer means.
 */
/** A Stage's word: "Building". */
export function stageWord(stage: StageName): string {
  return STAGE[stage].word;
}

export function StageWord({ stage }: { stage: StageName }) {
  return <span className={styles["stageNote"]}>{STAGE[stage].word}</span>;
}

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

/** The Stage's glyph alone, for a row that already names the project. */
export function StageIcon({
  stage,
  size = 16,
}: {
  stage: StageName;
  size?: number;
}) {
  const Glyph = STAGE[stage].glyph;
  return <Glyph size={size} aria-hidden="true" />;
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
  size = "row",
  words,
  compact = false,
}: {
  sources: readonly { readonly name: BrandMarkName; readonly label: string }[];
  /** "Connect a source": a secondary ButtonLink. */
  action?: ReactNode;
  /** `cell`: one measure's slot in a table cell, marks at 12 over the words. */
  size?: "row" | "cell";
  /** Shorter words where the marks already name each source (a cell). */
  words?: string;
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
    <div
      className={styles["empty"]}
      data-size={size}
      data-compact={compact ? "" : undefined}
    >
      <span className={styles["emptyMarks"]}>
        {sources.map((source) => (
          <BrandMark
            key={source.name}
            name={source.name}
            label={source.label}
            size={size === "cell" ? 12 : 16}
          />
        ))}
      </span>
      <span className={compact ? "sr-only" : styles["emptyWords"]}>
        {words ?? `From ${from}`}
      </span>
      {action}
    </div>
  );
}

/* ---------- Stage ladder ---------- */

/** The five Stages, in the order a project moves through them. */
export const STAGES: readonly StageName[] = [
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
 * that filled it, and `next` is the move that fills the first one ahead,
 * standing in that rung. `compact` (Peek) keeps the marks and drops the words.
 */
export function StageLadder({
  stage,
  reached = {},
  fills = {},
  next = null,
  compact = false,
}: {
  stage: StageName;
  reached?: Partial<
    Record<StageName, { readonly at: string; readonly mark: Marked }>
  >;
  fills?: Partial<Record<StageName, readonly Marked[]>>;
  next?: ReactNode;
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
            {index === at + 1 ? next : null}
          </li>
        );
      })}
    </ol>
  );
}

const DAY = new Intl.DateTimeFormat("en-US", {
  timeZone: BUFFALO_TIME_ZONE,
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
