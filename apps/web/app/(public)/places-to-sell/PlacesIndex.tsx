"use client";

import {
  parseAsString,
  parseAsStringLiteral,
  useQueryStates,
  type Values,
} from "nuqs";
import { Suspense, useId, useMemo, type ReactNode } from "react";

import { PlaceStatus } from "./PlaceParts";
import styles from "./Places.module.css";

import { Link } from "@/components/common/Link";
import { Empty } from "@/components/patterns/Empty";
import {
  Grid,
  type GridColumn,
  type GridRow,
} from "@/components/patterns/Grid";
import {
  filterChipClass,
  filterStripClass,
} from "@/components/patterns/IndexFilters";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { NativeSelect } from "@/components/ui/Select";
import { matchesWords } from "@/lib/wordMatch";
import {
  SELLING_KIND_LABELS,
  SELLING_KINDS,
  SELLING_MAKE_LABELS,
  SELLING_MAKES,
  SELLING_STATUSES,
  type SellingKind,
  type SellingMake,
  type SellingStatus,
} from "@/selling/contracts";
import { makesLine, SELLING_STATUS_LABELS, townsLine } from "@/selling/display";

export interface PlacesIndexItem {
  readonly id: string;
  readonly href: string;
  readonly name: string;
  readonly kind: SellingKind;
  readonly towns: readonly string[];
  /** Empty when its pages don't say. */
  readonly makes: readonly SellingMake[];
  readonly status: SellingStatus;
  /** "by Jan 31" or "opens Mar 1", when its page states one. */
  readonly date: string | null;
  /** What it costs, in one line; null when its page doesn't say. */
  readonly cost: string | null;
  /** The words a search looks through. */
  readonly fields: readonly string[];
}

const FILTER_KEYS = ["all", ...SELLING_STATUSES] as const;
type Filter = (typeof FILTER_KEYS)[number];
const FILTERS: readonly Filter[] = [
  "all",
  "taking",
  "later",
  "doesnt-say",
  "not-now",
];

/**
 * The search and every filter live in the address, so a list a maker
 * narrowed can be sent to someone else and opens the same.
 */
const ADDRESS = {
  q: parseAsString.withDefault(""),
  show: parseAsStringLiteral(FILTER_KEYS).withDefault("all"),
  makes: parseAsStringLiteral(SELLING_MAKES),
  kind: parseAsStringLiteral(SELLING_KINDS),
  town: parseAsString,
};
type Address = Values<typeof ADDRESS>;
/** A change to the address; null clears a key. */
type AddressPatch = { readonly [Key in keyof Address]?: Address[Key] | null };

const EMPTY_ADDRESS: Address = {
  q: "",
  show: "all",
  makes: null,
  kind: null,
  town: null,
};

/** One chip's address with everything else the page holds. */
function filterHref(address: Address, show: Filter): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...address, show })) {
    if (value && !(key === "show" && value === "all")) {
      params.set(key, value);
    }
  }
  const search = params.toString();
  return search ? `/places-to-sell?${search}` : "/places-to-sell";
}

type Column = "name" | "town" | "status" | "cost" | "kind" | "takes";

/** On a phone the status sits at the name's right, the town, kind and cost under it. */
const COLUMNS: readonly GridColumn<Column>[] = [
  {
    key: "name",
    header: "Place",
    width: "fill",
    sortable: true,
    phone: "title",
  },
  { key: "town", header: "Town", width: "md", sortable: true, phone: "meta" },
  {
    key: "status",
    header: "New makers",
    width: "lg",
    sortable: true,
    phone: "side",
  },
  { key: "cost", header: "Cost", width: "lg", phone: "line" },
  {
    key: "kind",
    header: "Kind",
    width: "md",
    sortable: true,
    hideBelow: "lg",
    phone: "meta",
  },
  { key: "takes", header: "What it takes", width: "md", hideBelow: "lg" },
];

function placeRow(item: PlacesIndexItem): GridRow<Column> {
  return {
    id: item.id,
    label: `${item.name}, ${townsLine(item.towns)}`,
    href: item.href,
    cells: {
      name: <Link href={item.href}>{item.name}</Link>,
      status: <PlaceStatus status={item.status} date={item.date} inRow />,
      cost: item.cost,
      town: townsLine(item.towns),
      kind: SELLING_KIND_LABELS[item.kind],
      takes: makesLine(item.makes),
    },
    sort: {
      name: item.name,
      status: FILTERS.indexOf(item.status),
      town: item.towns[0] ?? null,
      kind: SELLING_KIND_LABELS[item.kind],
    },
  };
}

function Choice<Value extends string>({
  label,
  value,
  options,
  onChange,
}: {
  readonly label: string;
  readonly value: Value | null;
  readonly options: readonly (readonly [Value, string])[];
  readonly onChange: (value: Value | null) => void;
}) {
  // The select isn't Field's own control, so the label names it by id.
  const id = useId();
  return (
    <Field.Root className={styles["choice"]}>
      <Field.Label htmlFor={id}>{label}</Field.Label>
      <NativeSelect
        id={id}
        value={value ?? ""}
        onChange={(event) =>
          onChange(
            options.find(([key]) => key === event.target.value)?.[0] ?? null,
          )
        }
      >
        <option value="">Any</option>
        {options.map(([key, name]) => (
          <option key={key} value={key}>
            {name}
          </option>
        ))}
      </NativeSelect>
    </Field.Root>
  );
}

const MAKES_OPTIONS = SELLING_MAKES.map(
  (make) => [make, SELLING_MAKE_LABELS[make]] as const,
);
const KIND_OPTIONS = SELLING_KINDS.map(
  (kind) => [kind, SELLING_KIND_LABELS[kind]] as const,
);

interface PlacesIndexProps {
  readonly items: readonly PlacesIndexItem[];
  readonly towns: readonly string[];
  readonly peek?: (href: string) => Promise<ReactNode>;
}

/**
 * Every place in one grid: taking makers first, soonest deadline on top. A
 * row opens the place beside the grid; its own page keeps every quote.
 *
 * The page is prerendered and reading the address needs a Suspense boundary;
 * the fallback is the whole list with nothing chosen.
 */
export function PlacesIndex(props: PlacesIndexProps) {
  return (
    <Suspense
      fallback={
        <PlacesIndexBody
          {...props}
          address={EMPTY_ADDRESS}
          update={() => undefined}
        />
      }
    >
      <AddressedPlacesIndex {...props} />
    </Suspense>
  );
}

function AddressedPlacesIndex(props: PlacesIndexProps) {
  const [address, setAddress] = useQueryStates(ADDRESS, {
    history: "replace",
    scroll: false,
  });
  return (
    <PlacesIndexBody
      {...props}
      address={address}
      update={(next) => void setAddress(next)}
    />
  );
}

function PlacesIndexBody({
  items,
  towns,
  peek,
  address,
  update,
}: PlacesIndexProps & {
  readonly address: Address;
  readonly update: (next: AddressPatch) => void;
}) {
  const { q, show, makes, kind, town } = address;
  // What the search and the selects find; each chip counts its share of it.
  const { found, makesNotStated } = useMemo(() => {
    const near = items.filter(
      (item) =>
        (!kind || item.kind === kind) &&
        (!town || item.towns.includes(town)) &&
        matchesWords(item.fields, q),
    );
    return {
      found: near.filter((item) => !makes || item.makes.includes(makes)),
      makesNotStated: makes
        ? near.filter((item) => item.makes.length === 0)
        : [],
    };
  }, [items, q, makes, kind, town]);
  const inFilter = (filter: Filter) => (item: PlacesIndexItem) =>
    filter === "all" || item.status === filter;
  const rows = found.filter(inFilter(show)).map(placeRow);
  const silent = makesNotStated.filter(inFilter(show)).length;

  return (
    <div>
      <div className={styles["toolbar"]}>
        <div className={styles["search"]}>
          <Input
            type="search"
            aria-label="Filter places"
            value={q}
            onChange={(event) => update({ q: event.target.value || null })}
            placeholder="Filter by name, town or what you make"
            aria-keyshortcuts="/"
            data-shell-bar=""
            autoComplete="off"
          />
        </div>
        <nav className={styles["filters"]} aria-label="Show">
          <ul className={filterStripClass}>
            {FILTERS.map((filter) => (
              <li key={filter}>
                <Link
                  href={filterHref(address, filter)}
                  scroll={false}
                  className={filterChipClass}
                  aria-current={show === filter ? "page" : undefined}
                  onClick={(event) => {
                    if (
                      event.metaKey ||
                      event.ctrlKey ||
                      event.shiftKey ||
                      event.button !== 0
                    ) {
                      return;
                    }
                    event.preventDefault();
                    update({ show: filter === "all" ? null : filter });
                  }}
                >
                  {filter === "all" ? "All" : SELLING_STATUS_LABELS[filter]}{" "}
                  <span>{found.filter(inFilter(filter)).length}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <p className="sr-only" aria-live="polite">
          {rows.length} {rows.length === 1 ? "place" : "places"}
        </p>
      </div>
      <div className={styles["choices"]}>
        <Choice
          label="What you make"
          value={makes}
          options={MAKES_OPTIONS}
          onChange={(value) => update({ makes: value })}
        />
        <Choice
          label="Kind"
          value={kind}
          options={KIND_OPTIONS}
          onChange={(value) => update({ kind: value })}
        />
        <Choice
          label="Town"
          value={town}
          options={towns.map((name) => [name, name] as const)}
          onChange={(value) => update({ town: value })}
        />
      </div>
      {rows.length > 0 ? (
        <Grid
          label="Places to sell"
          columns={COLUMNS}
          rows={rows}
          peek={peek}
        />
      ) : (
        <Empty
          headingAs="h2"
          title={
            q.trim()
              ? `Nothing here matches “${q.trim()}”`
              : "Nothing matches that"
          }
          description="Try fewer words, or any town."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => update(CLEARED)}
            >
              Show everything
            </Button>
          }
        />
      )}
      {silent > 0 ? (
        <p className={styles["silent"]}>
          {silent === 1
            ? "1 more place doesn’t say what it takes."
            : `${silent} more places don’t say what they take.`}{" "}
          <Button
            variant="ghost"
            size="sm"
            type="button"
            onClick={() => update({ makes: null })}
          >
            Show all kinds of makers
          </Button>
        </p>
      ) : null}
    </div>
  );
}

const CLEARED: AddressPatch = {
  q: null,
  show: null,
  makes: null,
  kind: null,
  town: null,
};
