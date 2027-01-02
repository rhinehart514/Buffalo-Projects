"use client";

import { parseAsString, useQueryState } from "nuqs";
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import styles from "./Grid.module.css";
import { HoverGround } from "./HoverGround";
import { Panel } from "./Panel";
import { Peek as PeekRecord, PeekFacts, type PeekFact } from "./Peek";
import { Sheet } from "./Sheet";

import { OutboundLink } from "@/components/common/OutboundLink";
import { Empty } from "@/components/patterns/Empty";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Icon } from "@/components/ui/Icon";
import { Key } from "@/components/ui/Key";
import { Skeleton } from "@/components/ui/Skeleton";
import { Tooltip } from "@/components/ui/Tooltip";
import { cn } from "@/lib/utils";

/** A column's fixed width, so sorting and selecting never reflow the table. */
export type GridWidth = "xs" | "sm" | "md" | "lg" | "fill";

export interface GridColumn<Key extends string> {
  readonly key: Key;
  readonly header: string;
  /** `fill` takes what the fixed columns leave; give one column `fill`. */
  readonly width: GridWidth;
  /** Figures: tabular and set on the right edge. */
  readonly numeric?: boolean;
  /** Sorts by each row's `sort[key]`; the choice lives in `?sort=`. */
  readonly sortable?: boolean;
  /** The first sort on this column runs high to low (dates, pay). */
  readonly sortFirst?: "asc" | "desc";
  /**
   * Drops when the grid is narrower than `md` (880px) or `lg` (1120px). On a
   * phone it drops too, unless the column names its `phone` place.
   */
  readonly hideBelow?: "md" | "lg";
  /**
   * Where the cell goes on a phone, where each row is two lines: `title`
   * leads line one, `side` ends it, `meta` cells share line two, `line`
   * is a sentence with lines of its own, `hide` leaves it out. Defaults to `meta`.
   */
  readonly phone?: "title" | "side" | "meta" | "line" | "hide";
}

/** An action on one row. Blue (`primary`) only when it is that row's job. */
export interface GridAction {
  readonly label: string;
  readonly href: string;
  readonly tone?: "primary" | "secondary";
  /** Leaves the site: counted through `goPath` (`/go/…`) when there is one. */
  readonly outbound?: { readonly goPath: string | null };
}

/** At most two actions on a row. */
export type GridActions =
  | readonly []
  | readonly [GridAction]
  | readonly [GridAction, GridAction];

export interface GridRow<Key extends string> {
  /** Stable across sorts; selection and focus follow it. */
  readonly id: string;
  /** The row's name: its checkbox, its panel and screen readers say it. */
  readonly label: string;
  /** The record's name alone, when `label` adds more ("Cook at Wegmans"). */
  readonly title?: string;
  /** The record's own page. Space or a click on the row opens it. */
  readonly href?: string;
  readonly cells: Readonly<Record<Key, ReactNode>>;
  /** A picture before a cell's words: an organization's Mark, an event's cover. */
  readonly pictures?: Readonly<Partial<Record<Key, ReactNode>>>;
  /** What each sortable column sorts this row by; null sorts last. */
  readonly sort?: Readonly<Partial<Record<Key, string | number | null>>>;
  readonly actions?: GridActions;
  /**
   * Rows folded under this one (requisitions a reader cannot tell apart).
   * They stay in the markup while folded, so every link is still there.
   */
  readonly rows?: readonly GridRow<Key>[];
  /**
   * What the row says about itself to the page around it, as `data-*`
   * attributes on the row: `{ tags: "remote pay" }` is `data-tags`.
   */
  readonly data?: Readonly<Record<string, string>>;
}

/**
 * What the selection bar offers. `copy-links` copies each selected row's
 * page; `run` takes a function, so only a client caller can pass it.
 */
export type GridBulkAction =
  | { readonly kind: "copy-links"; readonly label: string }
  | {
      readonly kind: "run";
      readonly label: string;
      readonly run: (ids: readonly string[]) => void;
    };

/** At most four actions in the selection bar. */
export type GridBulkActions =
  | readonly [GridBulkAction]
  | readonly [GridBulkAction, GridBulkAction]
  | readonly [GridBulkAction, GridBulkAction, GridBulkAction]
  | readonly [GridBulkAction, GridBulkAction, GridBulkAction, GridBulkAction];

export type GridState =
  | { readonly kind: "ready" }
  /** Skeleton rows in the same columns. */
  | { readonly kind: "loading"; readonly rows?: number }
  | {
      readonly kind: "error";
      readonly title: string;
      readonly description?: string;
      readonly retry?: () => void;
    };

export interface GridProps<Key extends string> {
  /** The table's accessible name. */
  readonly label: string;
  readonly columns: readonly GridColumn<Key>[];
  readonly rows: readonly GridRow<Key>[];
  readonly state?: GridState;
  /** What an empty grid says, in a sentence. */
  readonly empty?: { readonly title: string; readonly description?: string };
  /** A checkbox on every row and a bar of these actions once one is ticked. */
  readonly bulk?: GridBulkActions;
  /** A row number before the first column. */
  readonly numbered?: boolean;
  /**
   * The record a row opens, beside the grid (a sheet on a phone), while the
   * address shows the record's page. Pass a server function; without one a
   * row opens its page.
   */
  readonly peek?: (href: string) => Promise<ReactNode>;
  /** The line under the grid, such as "25 of 312 openings". */
  readonly summary?: ReactNode;
  /**
   * Row actions on a phone. `false` leaves them to the record a row opens,
   * so a phone row is its two lines and no button.
   */
  readonly actionsOnPhone?: boolean;
  /**
   * `tiles` (the default) is a list of records: each leads with the column
   * whose `phone` place is `side`. `table` keeps the columns, for figures
   * read against each other down the page.
   */
  readonly look?: "tiles" | "table";
}

const SORT = "sort";
const ACTION_CAP = 2;
const BULK_CAP = 4;
const PHONE = "(max-width: 639px)";
/** How long a pointer rests on a row before its record is asked for. */
const PREFETCH_INTENT_MS = 120;
const PREFETCH_KEEP = 12;

type Direction = "asc" | "desc";
interface Sort {
  readonly key: string;
  readonly direction: Direction;
}

function readSort(value: string | null): Sort | null {
  if (!value) {
    return null;
  }
  return value.startsWith("-")
    ? { key: value.slice(1), direction: "desc" }
    : { key: value, direction: "asc" };
}

function writeSort(sort: Sort | null): string | null {
  return sort ? `${sort.direction === "desc" ? "-" : ""}${sort.key}` : null;
}

/** Asc, then desc, then the page's own order; `sortFirst` flips the first two. */
export function nextSort(
  current: Sort | null,
  key: string,
  first: Direction = "asc",
): Sort | null {
  const second: Direction = first === "asc" ? "desc" : "asc";
  if (current?.key !== key) {
    return { key, direction: first };
  }
  return current.direction === first ? { key, direction: second } : null;
}

function compare(
  left: string | number | null | undefined,
  right: string | number | null | undefined,
): number {
  if (left === right) {
    return 0;
  }
  if (left === null || left === undefined) {
    return 1;
  }
  if (right === null || right === undefined) {
    return -1;
  }
  return String(left).localeCompare(String(right), "en-US", {
    numeric: true,
    sensitivity: "base",
  });
}

/** Rows in sort order; empty values last either way, ties keep page order. */
export function sortRows<Key extends string>(
  rows: readonly GridRow<Key>[],
  columns: readonly GridColumn<Key>[],
  sort: Sort | null,
): readonly GridRow<Key>[] {
  // A key from the address that names no sortable column is ignored.
  const key = columns.find(
    (column) => column.sortable && column.key === sort?.key,
  )?.key;
  if (!sort || !key) {
    return rows;
  }
  const sign = sort.direction === "asc" ? 1 : -1;
  const value = (row: GridRow<Key>) => row.sort?.[key] ?? null;
  return [...rows].sort((left, right) => {
    const a = value(left);
    const b = value(right);
    if (a === null || b === null) {
      return compare(a, b);
    }
    return compare(a, b) * sign;
  });
}

function subscribePhone(onChange: () => void): () => void {
  const query = window.matchMedia(PHONE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function usePhone(): boolean {
  return useSyncExternalStore(
    subscribePhone,
    () => window.matchMedia(PHONE).matches,
    () => false,
  );
}

/**
 * A cell's words on one line; the whole of them in a tooltip once clipped.
 * Clipping is read when a pointer arrives, not on mount: measuring every cell
 * and giving each its own tooltip cost a 400-row directory over 100ms of
 * blocked main thread on load. The tooltip opens on the next pointer move.
 */
function CellText({ children }: { children: ReactNode }) {
  const [clipped, setClipped] = useState(false);
  const text = (
    <span
      className={styles["text"]}
      onPointerEnter={(event) =>
        setClipped(
          event.currentTarget.scrollWidth > event.currentTarget.clientWidth,
        )
      }
    >
      {children}
    </span>
  );
  return clipped ? <Tooltip label={children}>{text}</Tooltip> : text;
}

/** A row's own `data` as `data-*` attributes. */
function rowData(
  data: GridRow<string>["data"],
): Record<`data-${string}`, string> {
  return Object.fromEntries(
    Object.entries(data ?? {}).map(([name, value]) => [`data-${name}`, value]),
  );
}

/** A column that names its phone place keeps it, however narrow the grid. */
function phoneKept<Key extends string>(
  column: GridColumn<Key>,
): "" | undefined {
  return column.hideBelow && column.phone && column.phone !== "hide"
    ? ""
    : undefined;
}

function RowAction({ action }: { action: GridAction }) {
  const variant = action.tone === "primary" ? "primary" : "secondary";
  if (action.outbound) {
    return (
      <ButtonLink
        variant={variant}
        size="xs"
        render={
          <OutboundLink url={action.href} goPath={action.outbound.goPath}>
            {action.label}
          </OutboundLink>
        }
      >
        {action.label}
      </ButtonLink>
    );
  }
  return (
    <ButtonLink variant={variant} size="xs" href={action.href}>
      {action.label}
    </ButtonLink>
  );
}

type PeekContent =
  | { readonly kind: "loading" }
  | { readonly kind: "ready"; readonly node: ReactNode }
  | { readonly kind: "error" };

interface Peek {
  readonly href: string;
  readonly label: string;
  /** The record's name alone, for the panel's head while it loads. */
  readonly title: string;
  readonly facts: readonly PeekFact[];
  readonly content: PeekContent;
}

function PeekBody({ peek, onRetry }: { peek: Peek; onRetry: () => void }) {
  if (peek.content.kind === "ready") {
    return <>{peek.content.node}</>;
  }
  if (peek.content.kind === "error") {
    return (
      <Empty
        variant="error"
        size="sm"
        title="This record did not load"
        description="Try again, or open its page."
        action={
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Try again
          </Button>
        }
      />
    );
  }
  // The row's own words land at once; only what the row didn't carry waits.
  return (
    <div className={styles["peekLoading"]} aria-busy="true">
      <PeekRecord title={peek.title}>
        {peek.facts.length ? <PeekFacts facts={peek.facts} /> : null}
      </PeekRecord>
      <Skeleton variant="text" />
      <Skeleton variant="block" />
    </div>
  );
}

/** The record beside the grid: a panel on a wide screen, a sheet on a phone. */
function PeekView({
  peek,
  onClose,
  onRetry,
}: {
  peek: Peek;
  onClose: () => void;
  onRetry: () => void;
}) {
  const phone = usePhone();
  const body = (
    <>
      <PeekBody peek={peek} onRetry={onRetry} />
      <a className={styles["peekFull"]} href={peek.href}>
        Open the full page
      </a>
    </>
  );
  if (phone) {
    return (
      <div data-instrument="">
        <Sheet title={peek.label} hideTitle onClose={onClose}>
          <div className={styles["peekSheet"]}>{body}</div>
        </Sheet>
      </div>
    );
  }
  return (
    <Panel
      as="aside"
      aria-label={peek.label}
      className={styles["peek"]}
      data-beside=""
      onEscape={onClose}
      initial={{ opacity: 0, x: 16 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.22 }}
    >
      <div className={styles["peekHead"]}>
        <span className={styles["peekKeys"]}>
          <Key>Esc</Key> closes
        </span>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Close"
          onClick={onClose}
        >
          <Icon name="x" size={16} />
        </Button>
      </div>
      <div className={styles["peekScroll"]}>{body}</div>
    </Panel>
  );
}

/** Opens records beside the grid and keeps the address on the open one. */
function usePeek<Key extends string>(
  rows: readonly GridRow<Key>[],
  load: GridProps<Key>["peek"],
) {
  const [peek, setPeek] = useState<Peek | null>(null);
  const home = useRef<string | null>(null);
  const pushed = useRef(false);
  // Records asked for when a pointer settled on their row, so the click
  // finds them already on the way. A failed one is dropped and asked again.
  const early = useRef(new Map<string, Promise<ReactNode>>());

  const request = useCallback(
    (href: string): Promise<ReactNode> | null => {
      if (!load) {
        return null;
      }
      let pending = early.current.get(href);
      if (!pending) {
        pending = load(href);
        pending.catch(() => early.current.delete(href));
        early.current.set(href, pending);
        // A long hover across the list keeps only the recent few.
        if (early.current.size > PREFETCH_KEEP) {
          const oldest = early.current.keys().next().value;
          if (oldest !== undefined) {
            early.current.delete(oldest);
          }
        }
      }
      return pending;
    },
    [load],
  );

  const fetchInto = useCallback(
    async (href: string) => {
      const pending = request(href);
      if (!pending) {
        return;
      }
      let content: PeekContent;
      try {
        content = { kind: "ready", node: await pending };
      } catch (error) {
        console.error("[grid] record did not load", error);
        content = { kind: "error" };
      }
      setPeek((now) => (now?.href === href ? { ...now, content } : now));
    },
    [request],
  );

  const show = useCallback(
    (
      row: Pick<GridRow<Key>, "href" | "label" | "title"> & {
        readonly facts?: readonly PeekFact[];
      },
      push: boolean,
    ) => {
      if (!row.href) {
        return;
      }
      home.current ??= window.location.pathname + window.location.search;
      setPeek({
        href: row.href,
        label: row.label,
        title: row.title ?? row.label,
        facts: row.facts ?? [],
        content: { kind: "loading" },
      });
      if (push && window.location.pathname !== row.href) {
        window.history.pushState(null, "", row.href);
        pushed.current = true;
      }
      void fetchInto(row.href);
    },
    [fetchInto],
  );

  const close = useCallback(() => {
    if (pushed.current) {
      pushed.current = false;
      window.history.back();
    } else if (home.current) {
      window.history.replaceState(null, "", home.current);
    }
    setPeek(null);
  }, []);

  // Back closes the record; forward opens it again.
  useEffect(() => {
    if (!load) {
      return undefined;
    }
    const onPop = () => {
      const path = window.location.pathname;
      const row = rows
        .flatMap((item) => [item, ...(item.rows ?? [])])
        .find((item) => item.href === path);
      if (row) {
        pushed.current = true;
        show(row, false);
      } else {
        pushed.current = false;
        setPeek(null);
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [load, rows, show]);

  return { peek, show, close, request };
}

const WIDTH_CLASS: Record<GridWidth, string | undefined> = {
  xs: styles["wXs"],
  sm: styles["wSm"],
  md: styles["wMd"],
  lg: styles["wLg"],
  fill: undefined,
};

interface View<Key extends string> extends GridProps<Key> {
  readonly sort: Sort | null;
  readonly onSort: ((sort: Sort | null) => void) | null;
}

function GridView<Key extends string>({
  label,
  columns,
  rows,
  state = { kind: "ready" },
  empty,
  bulk,
  numbered = false,
  peek: load,
  summary,
  actionsOnPhone = true,
  look = "tiles",
  sort: addressSort,
  onSort,
}: View<Key>) {
  const selectable = Boolean(bulk?.length);
  const { peek, show, close, request } = usePeek(rows, load);
  // The address names the record while it is open, which drops `?sort=`;
  // the rows keep the order they had when it opened.
  const [heldSort, setHeldSort] = useState<Sort | null>(null);
  const sort = peek ? heldSort : addressSort;
  const ordered = useMemo(
    () => sortRows(rows, columns, sort),
    [rows, columns, sort],
  );
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [active, setActive] = useState<string | null>(null);
  const [copied, setCopied] = useState<number | null>(null);
  const body = useRef<HTMLTableSectionElement>(null);

  const leaves = useMemo(
    () => ordered.flatMap((row) => (row.rows?.length ? [...row.rows] : [row])),
    [ordered],
  );
  const byId = useMemo(
    () =>
      new Map(
        ordered
          .flatMap((row) => [row, ...(row.rows ?? [])])
          .map((row) => [row.id, row]),
      ),
    [ordered],
  );
  const actionCount = Math.min(
    ACTION_CAP,
    Math.max(0, ...leaves.map((row) => row.actions?.length ?? 0)),
  );
  // One short action ("Apply ↗", "Save") needs the small step, not the
  // medium one: the room it frees goes to the fill column.
  const shortActions = leaves.every((row) =>
    (row.actions ?? []).every((action) => action.label.length <= 8),
  );
  const focusId = active ?? ordered[0]?.id ?? null;

  const toggle = useCallback((id: string) => {
    setSelected((now) => {
      const next = new Set(now);
      if (!next.delete(id)) {
        next.add(id);
      }
      return next;
    });
  }, []);

  // Every column after the name, as the row showed it: employer, place, pay.
  const factsOf = useCallback(
    (row: GridRow<Key>): readonly PeekFact[] =>
      columns.slice(1).flatMap((column) => {
        const value = row.cells[column.key];
        return value === "" || value === null || value === undefined
          ? []
          : [{ label: column.header, value }];
      }),
    [columns],
  );

  const openRow = useCallback(
    (row: GridRow<Key>, element: HTMLElement) => {
      if (row.rows?.length) {
        setOpen((now) => {
          const next = new Set(now);
          if (!next.delete(row.id)) {
            next.add(row.id);
          }
          return next;
        });
        return;
      }
      if (!row.href) {
        return;
      }
      if (load) {
        setHeldSort(sort);
        show({ ...row, facts: factsOf(row) }, true);
        return;
      }
      const link = [...element.querySelectorAll("a")].find(
        (anchor) => anchor.getAttribute("href") === row.href,
      );
      if (link) {
        link.click();
      } else {
        window.location.assign(row.href);
      }
    },
    [factsOf, load, show, sort],
  );

  const rowsInView = () => [
    ...(body.current?.querySelectorAll<HTMLTableRowElement>(
      "tr[data-row]:not([hidden])",
    ) ?? []),
  ];

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    const target = event.target;
    if (!(target instanceof HTMLElement)) {
      return;
    }
    const tr = target.closest<HTMLTableRowElement>("tr[data-row]");
    const row = tr ? byId.get(tr.dataset["row"] ?? "") : undefined;
    if (!tr || !row) {
      return;
    }
    const onRow = target === tr;
    const key = event.key.toLowerCase();
    if (key === "j" || key === "k" || (onRow && key.startsWith("arrow"))) {
      const down = key === "j" || key === "arrowdown";
      const up = key === "k" || key === "arrowup";
      if (!down && !up) {
        return;
      }
      const list = rowsInView();
      const next = list[list.indexOf(tr) + (down ? 1 : -1)];
      event.preventDefault();
      if (next) {
        setActive(next.dataset["row"] ?? null);
        next.focus();
        next.scrollIntoView?.({ block: "nearest" });
      }
      return;
    }
    if (key === "x" && selectable && !row.rows?.length) {
      event.preventDefault();
      toggle(row.id);
      return;
    }
    if ((key === " " || key === "enter") && onRow) {
      event.preventDefault();
      openRow(row, tr);
      return;
    }
    if (key === "escape" && selected.size > 0) {
      event.preventDefault();
      event.stopPropagation();
      setSelected(new Set());
    }
  };

  const onClick = (event: MouseEvent) => {
    const target = event.target;
    if (!(target instanceof Element) || event.button !== 0) {
      return;
    }
    const tr = target.closest<HTMLTableRowElement>("tr[data-row]");
    const row = tr ? byId.get(tr.dataset["row"] ?? "") : undefined;
    if (!tr || !row) {
      return;
    }
    setActive(row.id);
    const control = target.closest("a, button, input, label, [role=checkbox]");
    if (control) {
      // A plain click on the row's own link opens the record in place.
      const own =
        load &&
        control instanceof HTMLAnchorElement &&
        control.getAttribute("href") === row.href &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.shiftKey &&
        !event.altKey;
      if (own) {
        event.preventDefault();
        tr.focus();
        openRow(row, tr);
      }
      return;
    }
    openRow(row, tr);
  };

  // Listened for natively on the body, so a click on a row's own link is
  // seen (and kept from navigating) before the link's handler runs.
  useEffect(() => {
    const element = body.current;
    if (!element) {
      return undefined;
    }
    element.addEventListener("keydown", onKeyDown);
    element.addEventListener("click", onClick);
    return () => {
      element.removeEventListener("keydown", onKeyDown);
      element.removeEventListener("click", onClick);
    };
  });

  // A pointer that rests on a row asks for its record, so the click that
  // follows opens it whole instead of waiting on the server. Only where a
  // pointer can rest: a touch is already the click.
  useEffect(() => {
    const element = body.current;
    if (!element || !load || !window.matchMedia("(hover: hover)").matches) {
      return undefined;
    }
    let timer: number | undefined;
    const onOver = (event: PointerEvent) => {
      const tr =
        event.target instanceof Element
          ? event.target.closest<HTMLTableRowElement>("tr[data-row]")
          : null;
      const row = tr ? byId.get(tr.dataset["row"] ?? "") : undefined;
      window.clearTimeout(timer);
      if (!row?.href || row.rows?.length) {
        return;
      }
      const href = row.href;
      timer = window.setTimeout(() => void request(href), PREFETCH_INTENT_MS);
    };
    const onLeave = () => window.clearTimeout(timer);
    element.addEventListener("pointerover", onOver);
    element.addEventListener("pointerleave", onLeave);
    return () => {
      window.clearTimeout(timer);
      element.removeEventListener("pointerover", onOver);
      element.removeEventListener("pointerleave", onLeave);
    };
  }, [byId, load, request]);

  // J or K with nothing focused steps into the first grid on the page, so
  // the keys work from the moment it loads, not only once a row is clicked.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (
        (key !== "j" && key !== "k") ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.defaultPrevented
      ) {
        return;
      }
      const focused = document.activeElement;
      if (focused && focused !== document.body) {
        return;
      }
      const table = body.current?.closest("table");
      if (
        !table ||
        document.querySelector("[data-slot=grid] table") !== table
      ) {
        return;
      }
      const first = rowsInView()[0];
      if (first) {
        event.preventDefault();
        setActive(first.dataset["row"] ?? null);
        first.focus();
        first.scrollIntoView?.({ block: "nearest" });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Escape anywhere on the page clears a selection, unless something
  // nearer (a panel, a menu) already took it.
  useEffect(() => {
    if (selected.size === 0) {
      return undefined;
    }
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        setSelected(new Set());
      }
    };
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, [selected.size]);

  const copyLinks = async () => {
    const links = [...selected]
      .map((id) => byId.get(id)?.href)
      .filter((href): href is string => Boolean(href))
      .map((href) => new URL(href, window.location.origin).toString());
    await navigator.clipboard.writeText(links.join("\n"));
    setCopied(links.length);
  };

  const selectableIds = leaves.map((row) => row.id);
  const allOn =
    selectableIds.length > 0 && selectableIds.every((id) => selected.has(id));
  const someOn = !allOn && selectableIds.some((id) => selected.has(id));
  const span =
    columns.length +
    (selectable ? 1 : 0) +
    (numbered ? 1 : 0) +
    (actionCount ? 1 : 0);

  const cell = (
    column: GridColumn<Key>,
    content: ReactNode,
    first: boolean,
    row: GridRow<Key>,
    depth: number,
  ) => (
    <td
      key={column.key}
      className={styles["cell"]}
      data-col={column.key}
      data-numeric={column.numeric ? "" : undefined}
      data-phone={column.phone ?? "meta"}
      data-hide-below={column.hideBelow}
      data-phone-kept={phoneKept(column)}
      data-sorted={sort?.key === column.key ? "" : undefined}
      data-empty={
        content === "" || content === null || content === undefined
          ? ""
          : undefined
      }
    >
      <span
        className={styles["cellInner"]}
        data-depth={first && depth ? "" : undefined}
      >
        {first && row.rows?.length ? (
          <Button
            variant="ghost"
            size="icon"
            className={styles["fold"]}
            aria-expanded={open.has(row.id)}
            aria-label={`${open.has(row.id) ? "Hide" : "Show"} ${row.rows.length} in ${row.label}`}
            onClick={() => openRow(row, document.body)}
          >
            <Icon
              name={open.has(row.id) ? "chevronDown" : "chevronRight"}
              size={14}
            />
          </Button>
        ) : null}
        {row.pictures?.[column.key] ? (
          <span className={styles["picture"]}>{row.pictures[column.key]}</span>
        ) : null}
        <CellText>{content}</CellText>
      </span>
    </td>
  );

  const renderRow = (
    row: GridRow<Key>,
    depth: number,
    number: number | null,
    hidden: boolean,
  ): ReactNode => {
    const isSelected = selected.has(row.id);
    const canSelect = selectable && !row.rows?.length;
    const actions = (row.actions ?? []).slice(0, ACTION_CAP);
    return (
      <tr
        key={row.id}
        data-row={row.id}
        data-listing=""
        data-depth={depth || undefined}
        data-selected={isSelected ? "" : undefined}
        data-opened={peek?.href === row.href && row.href ? "" : undefined}
        aria-label={row.label}
        tabIndex={row.id === focusId ? 0 : -1}
        hidden={hidden}
        className={styles["row"]}
        {...rowData(row.data)}
      >
        {selectable ? (
          <td className={styles["select"]}>
            {canSelect ? (
              <Checkbox
                checked={isSelected}
                onCheckedChange={() => toggle(row.id)}
                aria-label={`Select ${row.label}`}
              />
            ) : null}
          </td>
        ) : null}
        {numbered ? <td className={styles["number"]}>{number ?? ""}</td> : null}
        {columns.map((column, index) =>
          cell(column, row.cells[column.key], index === 0, row, depth),
        )}
        {actionCount ? (
          <td className={styles["actions"]}>
            {actions.length ? (
              <span className={styles["actionList"]}>
                {actions.map((action) => (
                  <RowAction key={action.label} action={action} />
                ))}
              </span>
            ) : null}
          </td>
        ) : null}
      </tr>
    );
  };

  let tbody: ReactNode;
  if (state.kind === "loading") {
    tbody = Array.from({ length: state.rows ?? 8 }, (_, index) => (
      <tr key={index} className={styles["row"]} aria-hidden>
        {selectable ? <td className={styles["select"]} /> : null}
        {numbered ? <td className={styles["number"]} /> : null}
        {columns.map((column) => (
          <td
            key={column.key}
            className={styles["cell"]}
            data-phone={column.phone ?? "meta"}
            data-hide-below={column.hideBelow}
          >
            <Skeleton variant="text" className={styles["skeleton"]} />
          </td>
        ))}
        {actionCount ? <td className={styles["actions"]} /> : null}
      </tr>
    ));
  } else if (state.kind === "error") {
    tbody = (
      <tr>
        <td colSpan={span} className={styles["message"]}>
          <Empty
            variant="error"
            size="sm"
            title={state.title}
            description={state.description}
            action={
              state.retry ? (
                <Button variant="secondary" size="sm" onClick={state.retry}>
                  Try again
                </Button>
              ) : undefined
            }
          />
        </td>
      </tr>
    );
  } else if (rows.length === 0) {
    tbody = (
      <tr>
        <td colSpan={span} className={styles["message"]}>
          <Empty
            size="sm"
            title={empty?.title ?? "Nothing here yet"}
            description={empty?.description}
          />
        </td>
      </tr>
    );
  } else {
    tbody = ordered.flatMap((row, index) => [
      renderRow(row, 0, index + 1, false),
      ...(row.rows ?? []).map((child) =>
        renderRow(child, 1, null, !open.has(row.id)),
      ),
    ]);
  }

  const bulkActions = (bulk ?? []).slice(0, BULK_CAP);

  return (
    <div className={styles["root"]} data-slot="grid">
      <HoverGround className={styles["frame"]}>
        <table
          className={styles["table"]}
          data-look={look}
          data-phone-actions={actionsOnPhone ? undefined : "none"}
          aria-label={label}
          aria-busy={state.kind === "loading" || undefined}
        >
          <thead>
            <tr>
              {selectable ? (
                <th scope="col" className={styles["select"]}>
                  <Checkbox
                    checked={allOn}
                    indeterminate={someOn}
                    disabled={state.kind !== "ready" || !selectableIds.length}
                    onCheckedChange={() =>
                      setSelected(allOn ? new Set() : new Set(selectableIds))
                    }
                    aria-label="Select every row"
                  />
                </th>
              ) : null}
              {numbered ? (
                <th scope="col" className={styles["number"]}>
                  <span className={styles["hidden"]}>Row</span>#
                </th>
              ) : null}
              {columns.map((column) => {
                const sorted = sort?.key === column.key ? sort.direction : null;
                return (
                  <th
                    key={column.key}
                    scope="col"
                    className={cn(styles["head"], WIDTH_CLASS[column.width])}
                    data-numeric={column.numeric ? "" : undefined}
                    data-hide-below={column.hideBelow}
                    data-sortable={column.sortable ? "" : undefined}
                    data-sorted={sorted ? "" : undefined}
                    aria-sort={
                      sorted === "asc"
                        ? "ascending"
                        : sorted === "desc"
                          ? "descending"
                          : undefined
                    }
                  >
                    {column.sortable && onSort ? (
                      <Button
                        variant="ghost"
                        size="xs"
                        className={styles["sort"]}
                        onClick={() =>
                          onSort(nextSort(sort, column.key, column.sortFirst))
                        }
                      >
                        {column.header}
                        {sorted ? (
                          <Icon
                            name="chevronDown"
                            size={14}
                            className={
                              sorted === "asc" ? styles["up"] : undefined
                            }
                          />
                        ) : null}
                      </Button>
                    ) : (
                      <span className={styles["headText"]}>
                        {column.header}
                      </span>
                    )}
                  </th>
                );
              })}
              {actionCount ? (
                <th
                  scope="col"
                  className={cn(
                    styles["actions"],
                    actionCount > 1
                      ? styles["wLg"]
                      : shortActions
                        ? styles["wSm"]
                        : styles["wMd"],
                  )}
                >
                  <span className={styles["hidden"]}>Actions</span>
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody ref={body}>{tbody}</tbody>
        </table>
      </HoverGround>
      {selected.size > 0 ? (
        <div
          className={styles["bulk"]}
          role="toolbar"
          aria-label="Selected rows"
        >
          <span className={styles["bulkCount"]} aria-live="polite">
            {selected.size.toLocaleString("en-US")} selected
          </span>
          {bulkActions.map((action) => (
            <Button
              key={action.label}
              variant="secondary"
              size="xs"
              status={
                action.kind === "copy-links" && copied === selected.size
                  ? "success"
                  : undefined
              }
              onClick={() => {
                if (action.kind === "copy-links") {
                  void copyLinks();
                } else {
                  action.run([...selected]);
                }
              }}
            >
              {action.label}
            </Button>
          ))}
          <Button
            variant="secondary"
            size="xs"
            onClick={() => setSelected(new Set())}
          >
            Clear
          </Button>
          <span className={styles["bulkHint"]}>
            <Key on="dark">Esc</Key> clears
          </span>
        </div>
      ) : null}
      {summary ? (
        <div className={styles["status"]}>
          <span>{summary}</span>
        </div>
      ) : null}
      {peek ? (
        <PeekView
          key={peek.href}
          peek={peek}
          onClose={close}
          onRetry={() => {
            show(peek, false);
          }}
        />
      ) : null}
    </div>
  );
}

function UrlSortedGrid<Key extends string>(props: GridProps<Key>) {
  const [value, setValue] = useQueryState(
    SORT,
    parseAsString.withOptions({ history: "replace", scroll: false }),
  );
  return (
    <GridView
      {...props}
      sort={readSort(value)}
      onSort={(sort) => void setValue(writeSort(sort))}
    />
  );
}

/**
 * A list of records as tiles, or with `look="table"` a table of figures with
 * fixed column widths. Either way: a sticky header that sorts, kept in
 * `?sort=`, an optional checkbox and row number,
 * up to two actions a row and a selection bar of up to four. J and K move
 * between rows, X ticks one, Space opens it beside the grid; Escape closes
 * the record, then clears the selection. Rows carry `data-listing`, so one
 * hover ground glides between them. On a phone each row is two lines.
 *
 * Rows render on the server in the page's order; the sort is read from the
 * address once the page is in the browser.
 */
export function Grid<Key extends string>(props: GridProps<Key>) {
  // Nothing to sort, so nothing to read from the address: a table like this
  // works on a page that has no address-state provider.
  if (!props.columns.some((column) => column.sortable)) {
    return <GridView {...props} sort={null} onSort={null} />;
  }
  return (
    <Suspense fallback={<GridView {...props} sort={null} onSort={null} />}>
      <UrlSortedGrid {...props} />
    </Suspense>
  );
}
