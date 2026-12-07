"use client";

import { useEffect, useId, useMemo, useState, type ReactNode } from "react";

import styles from "./Funding.module.css";

import { Link } from "@/components/common/Link";
import {
  Grid,
  type GridColumn,
  type GridRow,
} from "@/components/patterns/Grid";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Mark } from "@/components/ui/Mark";
import { NativeSelect } from "@/components/ui/Select";
import { StatusWord, type TelemetryTone } from "@/components/ui/StatusWord";
import { FUNDING_SECTORS, type FundingRule } from "@/funding/contracts";
import {
  FUNDING_AGE_LABELS,
  FUNDING_AGES,
  FUNDING_PLACES,
  FUNDING_RAISED,
  FUNDING_TEAMS,
  FUNDING_FIT_LABELS,
  FUNDING_PLACE_LABELS,
  FUNDING_RAISED_LABELS,
  FUNDING_SECTOR_LABELS,
  FUNDING_TEAM_LABELS,
  fundingAnswersSchema,
  fundingFit,
  hasFundingAnswers,
  type FundingAnswers,
  type FundingFitState,
} from "@/funding/fit";
import { cn } from "@/lib/utils";

export interface FundingIndexItem {
  readonly id: string;
  readonly href: string;
  readonly name: string;
  readonly organizer: string;
  readonly kind: string;
  readonly group: Group;
  readonly award: string | null;
  readonly when: string;
  /** Sorts deadlines first, soonest first; rolling, then upcoming, after. */
  readonly whenSort: string;
  readonly dueSoon: boolean;
  readonly noEquity: boolean;
  readonly searchText: string;
  readonly rules: readonly FundingRule[];
}

export type Group = "money" | "competitions" | "programs";
type Filter = "all" | Group | "no-equity" | "fits";

const FILTERS: readonly (readonly [Filter, string])[] = [
  ["all", "All"],
  ["fits", "Open to you"],
  ["money", "Grants, loans and investment"],
  ["competitions", "Competitions"],
  ["programs", "Accelerators and programs"],
  ["no-equity", "No equity"],
];

type Column = "name" | "organizer" | "award" | "fit" | "when";

const FIT_TONE: Record<FundingFitState, TelemetryTone> = {
  open: "done",
  unknown: "queued",
  "not-for-you": "idle",
};
const FIT_ORDER: Record<FundingFitState, number> = {
  open: 0,
  unknown: 1,
  "not-for-you": 2,
};

const STORAGE_KEY = "buffalo-funding-fit";

/** What a founder answered last time, kept only in this browser. */
function readAnswers(): FundingAnswers {
  try {
    const parsed = fundingAnswersSchema.safeParse(
      JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}"),
    );
    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
}

function writeAnswers(answers: FundingAnswers): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(answers));
  } catch {
    // Private windows and blocked storage: answers last for this visit.
  }
}

function columns(personal: boolean): readonly GridColumn<Column>[] {
  return [
    {
      key: "name",
      header: "Program",
      width: "fill",
      sortable: true,
      phone: "title",
    },
    {
      key: "organizer",
      header: "Run by",
      width: "md",
      sortable: true,
      hideBelow: "lg",
    },
    { key: "award", header: "What it gives", width: "lg", hideBelow: "md" },
    ...(personal
      ? [
          {
            key: "fit" as const,
            header: "Your fit",
            width: "sm" as const,
            sortable: true,
            phone: "side" as const,
          },
        ]
      : []),
    {
      key: "when",
      header: "Apply by",
      width: "sm",
      sortable: true,
      ...(personal ? { hideBelow: "md" as const } : { phone: "side" as const }),
    },
  ];
}

function fundingRow(
  item: FundingIndexItem,
  fit: FundingFitState | null,
): GridRow<Column> {
  return {
    id: item.id,
    label: `${item.name}, ${item.organizer}`,
    href: item.href,
    pictures: { name: <Mark name={item.organizer} size="sm" /> },
    cells: {
      name: <Link href={item.href}>{item.name}</Link>,
      organizer: item.organizer,
      award: item.award ?? (
        <span className={styles["unstated"]}>Not stated</span>
      ),
      fit: fit ? (
        <StatusWord status={FIT_TONE[fit]}>
          {FUNDING_FIT_LABELS[fit]}
        </StatusWord>
      ) : null,
      when: (
        <span className={cn(item.dueSoon && styles["soon"])}>{item.when}</span>
      ),
    },
    sort: {
      name: item.name,
      organizer: item.organizer,
      award: item.award,
      fit: fit ? FIT_ORDER[fit] : null,
      when: item.whenSort,
    },
  };
}

function Question<Value extends string>({
  label,
  value,
  keys,
  labels,
  onChange,
}: {
  readonly label: string;
  readonly value: Value | undefined;
  readonly keys: readonly Value[];
  readonly labels: Record<Value, string>;
  readonly onChange: (value: Value | undefined) => void;
}) {
  // The select isn't Field's own control, so the label names it by id.
  const id = useId();
  return (
    <Field.Root className={styles["question"]}>
      <Field.Label htmlFor={id}>{label}</Field.Label>
      <NativeSelect
        id={id}
        value={value ?? ""}
        onChange={(event) =>
          onChange(keys.find((key) => key === event.target.value))
        }
      >
        <option value="">Skip</option>
        {keys.map((key) => (
          <option key={key} value={key}>
            {labels[key]}
          </option>
        ))}
      </NativeSelect>
    </Field.Root>
  );
}

const MWBE_KEYS = ["yes", "no"] as const;
const MWBE_LABELS = { yes: "Yes", no: "No" } as const;

/**
 * Every open program in one dense grid, soonest deadline first. A founder
 * can say a few things about their company to see which are open to them;
 * the answers never leave this browser. A row opens the program beside the
 * grid; its own page keeps every quote.
 */
export function FundingIndex({
  items,
  peek,
}: {
  readonly items: readonly FundingIndexItem[];
  readonly peek?: (href: string) => Promise<ReactNode>;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [answers, setAnswers] = useState<FundingAnswers>({});
  useEffect(() => setAnswers(readAnswers()), []);
  const answer = (next: FundingAnswers) => {
    setAnswers(next);
    writeAnswers(next);
  };
  const personal = hasFundingAnswers(answers);

  const fits = useMemo(
    () =>
      new Map(
        items.map((item) => {
          return [item.id, { state: fundingFit(item, answers).state }];
        }),
      ),
    [items, answers],
  );
  const counts = useMemo(() => {
    const states = [...fits.values()].map((fit) => fit.state);
    return {
      open: states.filter((state) => state === "open").length,
      unknown: states.filter((state) => state === "unknown").length,
    };
  }, [fits]);

  // A filter shows only when something open is behind it.
  const filters = useMemo(
    () =>
      FILTERS.filter(
        ([value]) =>
          value === "all" ||
          (value === "fits"
            ? personal && counts.open > 0
            : items.some((item) =>
                value === "no-equity" ? item.noEquity : item.group === value,
              )),
      ),
    [items, personal, counts.open],
  );
  const rows = useMemo(() => {
    const words = query
      .trim()
      .toLocaleLowerCase()
      .split(/\s+/u)
      .filter(Boolean);
    const shown = items.filter(
      (item) =>
        words.every((word) => item.searchText.includes(word)) &&
        (filter === "all" ||
          (filter === "fits"
            ? fits.get(item.id)?.state === "open"
            : filter === "no-equity"
              ? item.noEquity
              : item.group === filter)),
    );
    // With answers, what's open to them leads; each group keeps deadline order.
    const ordered = personal
      ? [...shown].sort(
          (left, right) =>
            FIT_ORDER[fits.get(left.id)?.state ?? "unknown"] -
            FIT_ORDER[fits.get(right.id)?.state ?? "unknown"],
        )
      : shown;
    return ordered.map((item) =>
      fundingRow(item, personal ? (fits.get(item.id)?.state ?? null) : null),
    );
  }, [items, query, filter, fits, personal]);

  return (
    <>
      <section className={styles["fit"]} aria-labelledby="fit-title">
        <div className={styles["fitHead"]}>
          <h2 id="fit-title">See what’s open to you</h2>
          <p>
            Answer what you like. We check each program’s own rules and keep
            your answers in this browser only.
          </p>
        </div>
        <div className={styles["questions"]}>
          <Question
            label="Where is it?"
            value={answers.place}
            keys={FUNDING_PLACES}
            labels={FUNDING_PLACE_LABELS}
            onChange={(place) => answer({ ...answers, place })}
          />
          <Question
            label="Operating for"
            value={answers.age}
            keys={FUNDING_AGES}
            labels={FUNDING_AGE_LABELS}
            onChange={(age) => answer({ ...answers, age })}
          />
          <Question
            label="People, you included"
            value={answers.team}
            keys={FUNDING_TEAMS}
            labels={FUNDING_TEAM_LABELS}
            onChange={(team) => answer({ ...answers, team })}
          />
          <Question
            label="Equity raised"
            value={answers.raised}
            keys={FUNDING_RAISED}
            labels={FUNDING_RAISED_LABELS}
            onChange={(raised) => answer({ ...answers, raised })}
          />
          <Question
            label="What it does"
            value={answers.sector}
            keys={FUNDING_SECTORS}
            labels={FUNDING_SECTOR_LABELS}
            onChange={(sector) => answer({ ...answers, sector })}
          />
          <Question
            label="NYS-certified MWBE"
            value={
              answers.mwbeCertified === undefined
                ? undefined
                : answers.mwbeCertified
                  ? "yes"
                  : "no"
            }
            keys={MWBE_KEYS}
            labels={MWBE_LABELS}
            onChange={(value) =>
              answer({
                ...answers,
                mwbeCertified:
                  value === undefined ? undefined : value === "yes",
              })
            }
          />
        </div>
        {personal ? (
          <p className={styles["fitSummary"]} aria-live="polite">
            <strong>{counts.open} open to you</strong>
            {counts.unknown
              ? `, ${counts.unknown} need another answer or a look at their page`
              : ""}
            .{" "}
            <Button
              variant="ghost"
              size="sm"
              type="button"
              onClick={() => {
                answer({});
                setFilter("all");
              }}
            >
              Clear answers
            </Button>
          </p>
        ) : null}
      </section>

      <div className={styles["toolbar"]}>
        <div className={styles["search"]}>
          <Input
            type="search"
            aria-label="Search programs"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name, who runs it or what it's for"
            autoComplete="off"
          />
        </div>
        <div className={styles["filters"]} role="group" aria-label="Show">
          {filters.map(([value, label]) => (
            <Button
              key={value}
              variant="ghost"
              type="button"
              className={styles["filter"]}
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
            >
              {label}
            </Button>
          ))}
        </div>
        <p className={styles["count"]} aria-live="polite">
          {rows.length} open
        </p>
      </div>
      {rows.length > 0 ? (
        <Grid
          label="Open programs"
          columns={columns(personal)}
          rows={rows}
          peek={peek}
        />
      ) : (
        <div className={styles["empty"]} role="status">
          <h2>Nothing open matches that</h2>
          <p>
            Try fewer words or show everything. Programs leave this list the day
            their deadline passes.
          </p>
          <Button
            variant="ghost"
            onClick={() => {
              setQuery("");
              setFilter("all");
            }}
          >
            Show everything
          </Button>
        </div>
      )}
    </>
  );
}
