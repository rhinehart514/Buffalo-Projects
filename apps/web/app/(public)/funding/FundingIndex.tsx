"use client";

import { useMemo, useState, type ReactNode } from "react";

import styles from "./Funding.module.css";

import { Link } from "@/components/common/Link";
import {
  Grid,
  type GridColumn,
  type GridRow,
} from "@/components/patterns/Grid";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Mark } from "@/components/ui/Mark";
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
}

export type Group = "money" | "competitions" | "programs";
type Filter = "all" | Group | "no-equity";

const FILTERS: readonly (readonly [Filter, string])[] = [
  ["all", "All"],
  ["money", "Grants, loans and investment"],
  ["competitions", "Competitions"],
  ["programs", "Accelerators and programs"],
  ["no-equity", "No equity"],
];

type Column = "name" | "organizer" | "kind" | "award" | "when";

const COLUMNS: readonly GridColumn<Column>[] = [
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
    hideBelow: "md",
  },
  { key: "kind", header: "Kind", width: "sm", sortable: true, hideBelow: "lg" },
  { key: "award", header: "What it gives", width: "lg", hideBelow: "md" },
  {
    key: "when",
    header: "Apply by",
    width: "sm",
    sortable: true,
    phone: "side",
  },
];

function fundingRow(item: FundingIndexItem): GridRow<Column> {
  return {
    id: item.id,
    label: `${item.name}, ${item.organizer}`,
    href: item.href,
    pictures: { name: <Mark name={item.organizer} size="sm" /> },
    cells: {
      name: <Link href={item.href}>{item.name}</Link>,
      organizer: item.organizer,
      kind: item.kind,
      award: item.award ?? (
        <span className={styles["unstated"]}>Not stated</span>
      ),
      when: (
        <span className={cn(item.dueSoon && styles["soon"])}>{item.when}</span>
      ),
    },
    sort: {
      name: item.name,
      organizer: item.organizer,
      kind: item.kind,
      award: item.award,
      when: item.whenSort,
    },
  };
}

/**
 * Every open program in one dense grid, soonest deadline first. A row opens
 * the program beside the grid; its own page keeps every quote.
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
  // A filter shows only when something open is behind it.
  const filters = useMemo(
    () =>
      FILTERS.filter(
        ([value]) =>
          value === "all" ||
          items.some((item) =>
            value === "no-equity" ? item.noEquity : item.group === value,
          ),
      ),
    [items],
  );
  const rows = useMemo(() => {
    const words = query
      .trim()
      .toLocaleLowerCase()
      .split(/\s+/u)
      .filter(Boolean);
    return items
      .filter(
        (item) =>
          words.every((word) => item.searchText.includes(word)) &&
          (filter === "all" ||
            (filter === "no-equity" ? item.noEquity : item.group === filter)),
      )
      .map(fundingRow);
  }, [items, query, filter]);

  return (
    <>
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
        <Grid label="Open programs" columns={COLUMNS} rows={rows} peek={peek} />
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
