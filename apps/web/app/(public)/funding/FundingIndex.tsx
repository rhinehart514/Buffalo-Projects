"use client";

import {
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates,
  type Values,
} from "nuqs";
import {
  Fragment,
  Suspense,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import styles from "./Funding.module.css";
import { NeedField } from "./NeedField";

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
import { SectionHead } from "@/components/patterns/PageHead";
import { Button } from "@/components/ui/Button";
import { Collapsible } from "@/components/ui/Collapsible";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { NativeSelect } from "@/components/ui/Select";
import { StatusWord, type TelemetryTone } from "@/components/ui/StatusWord";
import { LookedForBeacon } from "@/demand/LookedForBeacon";
import { FUNDING_SECTORS, type FundingRule } from "@/funding/contracts";
import {
  FUNDING_AGE_LABELS,
  FUNDING_AGES,
  FUNDING_PLACES,
  FUNDING_RAISED,
  FUNDING_TEAMS,
  FUNDING_FIT_LABELS,
  FUNDING_FIT_ORDER,
  FUNDING_PLACE_LABELS,
  FUNDING_RAISED_LABELS,
  FUNDING_SECTOR_LABELS,
  FUNDING_TEAM_LABELS,
  fundingAnswersSchema,
  fundingFit,
  hasFundingAnswers,
  type FundingAnswers,
  type FundingFit,
  type FundingFitState,
} from "@/funding/fit";
import { sayNeed, splitByNeed, type AwardRange } from "@/funding/need";
import { ListFilter } from "@/icons";
import { cn } from "@/lib/utils";
import { LEFT_IN_BROWSER } from "@/services/http/pagePerson";

export interface FundingIndexItem {
  readonly id: string;
  readonly href: string;
  readonly name: string;
  /** Who runs it, said short ("Reach East"). */
  readonly organizer: string;
  /** The town its own page puts it in, when that isn't Buffalo ("Rochester"). */
  readonly place: string | null;
  readonly kind: string;
  readonly group: Group;
  readonly award: string | null;
  /** "27 days" to a deadline, else "Rolling" or "Opens Jan 15". */
  readonly when: string;
  /** Sorts deadlines first, soonest first; rolling, then upcoming, after. */
  readonly whenSort: string;
  readonly dueSoon: boolean;
  readonly noEquity: boolean;
  readonly searchText: string;
  readonly rules: readonly FundingRule[];
  /** What its award quote says it gives, in dollars; null when it doesn't. */
  readonly gives?: AwardRange | null;
  /** The award in full, when the amount alone leaves out a condition. */
  readonly awardCatch?: string | null;
}

export type Group = "money" | "competitions" | "programs";
const FILTER_KEYS = [
  "all",
  "fits",
  "check",
  "money",
  "competitions",
  "programs",
  "no-equity",
] as const;
type Filter = (typeof FILTER_KEYS)[number];

const FILTERS: readonly (readonly [Filter, string])[] = [
  ["all", "All"],
  ["fits", FUNDING_FIT_LABELS.open],
  ["check", FUNDING_FIT_LABELS.check],
  ["money", "Grants, loans and investment"],
  ["competitions", "Competitions"],
  ["programs", "Accelerators and programs"],
  ["no-equity", "No equity"],
];

type Column = "name" | "when" | "organizer" | "kind" | "award" | "fit";

const FIT_TONE: Record<FundingFitState, TelemetryTone> = {
  open: "done",
  check: "queued",
  unknown: "queued",
  "not-for-you": "idle",
};

const STORAGE_KEY = LEFT_IN_BROWSER.fundingFit;

/**
 * The address of one filter with everything else the page holds, so a chip
 * can be shared and opened in a new tab like every other list's.
 */
function filterHref(address: Address, show: Filter): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...address, show })) {
    if (value === null || value === "" || (key === "show" && value === "all")) {
      continue;
    }
    params.set(key, String(value));
  }
  const search = params.toString();
  return search ? `/funding?${search}` : "/funding";
}

function inFilter(
  item: FundingIndexItem,
  filter: Filter,
  fit: FundingFitState | undefined,
): boolean {
  return filter === "all"
    ? true
    : filter === "fits"
      ? fit === "open"
      : filter === "check"
        ? fit === "check"
        : filter === "no-equity"
          ? item.noEquity
          : item.group === filter;
}

const MWBE_KEYS = ["yes", "no"] as const;
const MWBE_LABELS = { yes: "Yes", no: "No" } as const;

/**
 * The search, the filter and every answer live in the address, so a list a
 * founder narrowed can be sent to someone else and opens the same.
 */
const ADDRESS = {
  q: parseAsString.withDefault(""),
  need: parseAsInteger,
  show: parseAsStringLiteral(FILTER_KEYS).withDefault("all"),
  where: parseAsStringLiteral(FUNDING_PLACES),
  age: parseAsStringLiteral(FUNDING_AGES),
  team: parseAsStringLiteral(FUNDING_TEAMS),
  raised: parseAsStringLiteral(FUNDING_RAISED),
  does: parseAsStringLiteral(FUNDING_SECTORS),
  mwbe: parseAsStringLiteral(MWBE_KEYS),
};
type Address = Values<typeof ADDRESS>;
/** A change to the address; null clears a key. */
type AddressPatch = { readonly [Key in keyof Address]?: Address[Key] | null };

const EMPTY_ADDRESS: Address = {
  q: "",
  need: null,
  show: "all",
  where: null,
  age: null,
  team: null,
  raised: null,
  does: null,
  mwbe: null,
};

/** The answers an address holds. */
export function answersFromAddress(
  address: Omit<Address, "q" | "need" | "show">,
): FundingAnswers {
  return {
    place: address.where ?? undefined,
    age: address.age ?? undefined,
    team: address.team ?? undefined,
    raised: address.raised ?? undefined,
    sector: address.does ?? undefined,
    mwbeCertified: address.mwbe === null ? undefined : address.mwbe === "yes",
  };
}

/** The address keys for a set of answers; a missing answer clears its key. */
export function addressFromAnswers(
  answers: FundingAnswers,
): Omit<Address, "q" | "need" | "show"> {
  return {
    where: answers.place ?? null,
    age: answers.age ?? null,
    team: answers.team ?? null,
    raised: answers.raised ?? null,
    does: answers.sector ?? null,
    mwbe:
      answers.mwbeCertified === undefined
        ? null
        : answers.mwbeCertified
          ? "yes"
          : "no",
  };
}

/** What a founder answered last time, kept in this browser as a convenience. */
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
  // The name leads, since a row opens on it. On a phone the amount sits at its
  // right and the rest is one line under it, the deadline first so it is
  // never the part cut off.
  return [
    {
      key: "name",
      header: "Program",
      width: "fill",
      sortable: true,
      phone: "title",
    },
    { key: "when", header: "Deadline", width: "sm", sortable: true },
    ...(personal
      ? [
          {
            key: "fit" as const,
            header: "Your fit",
            width: "md" as const,
            sortable: true,
          },
        ]
      : []),
    {
      key: "organizer",
      header: "Run by",
      width: "lg",
      sortable: true,
      hideBelow: "lg",
      phone: "meta",
    },
    {
      key: "kind",
      header: "Kind",
      width: "sm",
      sortable: true,
      hideBelow: "md",
      phone: "meta",
    },
    {
      key: "award",
      header: "What it gives",
      width: "lg",
      phone: "side",
    },
  ];
}

function fundingRow(
  item: FundingIndexItem,
  personalFit: FundingFit | null,
  need: number | null,
): GridRow<Column> {
  const fit = personalFit?.state ?? null;
  const [, days, unit] = /^(\d+) (days?)$/u.exec(item.when) ?? [];
  return {
    id: item.id,
    label: `${item.name}, ${item.organizer}`,
    href: item.href,
    cells: {
      name: (
        <>
          <Link href={item.href}>{item.name}</Link>
          {item.place && item.place !== "Buffalo" ? (
            <span className={styles["rowPlace"]}> · {item.place}</span>
          ) : null}
          {fit === "check" && personalFit?.notes.length ? (
            <span className={styles["rowNotes"]}>
              {personalFit.notes.map((note) => note.line).join(" ")}
            </span>
          ) : null}
          {need !== null && item.awardCatch ? (
            <span className={styles["rowNotes"]}>{item.awardCatch}</span>
          ) : null}
        </>
      ),
      organizer: <span className={styles["runBy"]}>{item.organizer}</span>,
      kind: item.kind,
      award: item.award ?? (
        <span className={styles["unstated"]}>Not stated</span>
      ),
      fit: fit ? (
        <StatusWord status={FIT_TONE[fit]}>
          {FUNDING_FIT_LABELS[fit]}
        </StatusWord>
      ) : null,
      when: (
        <span
          className={cn(
            styles["whenCell"],
            // A count of days is a figure; "Rolling" and "Opens Jan 11" are
            // words, quiet, so the two real deadlines stand out.
            !days && styles["whenWord"],
            item.dueSoon && styles["soon"],
          )}
        >
          {days ? (
            <>
              <span className={styles["whenCount"]}>{days}</span> {unit}
            </>
          ) : (
            item.when
          )}
        </span>
      ),
    },
    sort: {
      name: item.name,
      organizer: item.organizer,
      kind: item.kind,
      award: item.award,
      fit: fit ? FUNDING_FIT_ORDER[fit] : null,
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
        <option value="">Any</option>
        {keys.map((key) => (
          <option key={key} value={key}>
            {labels[key]}
          </option>
        ))}
      </NativeSelect>
    </Field.Root>
  );
}

interface FundingIndexProps {
  readonly items: readonly FundingIndexItem[];
  readonly peek?: (href: string) => Promise<ReactNode>;
  /** Offers "I need $5,000". Off until its gate opens. */
  readonly byNeed?: boolean;
}

/**
 * Every open program in one dense grid, soonest deadline first. A founder
 * can say a few things about their company to see which are open to them;
 * the answers sit in the address and are never sent to us. A row opens the
 * program beside the grid; its own page keeps every quote.
 *
 * /funding is prerendered and reading the address needs a Suspense boundary;
 * the fallback is the whole list with nothing chosen.
 */
export function FundingIndex(props: FundingIndexProps) {
  return (
    <Suspense
      fallback={
        <FundingIndexBody
          {...props}
          address={EMPTY_ADDRESS}
          update={() => undefined}
        />
      }
    >
      <AddressedFundingIndex {...props} />
    </Suspense>
  );
}

function AddressedFundingIndex(props: FundingIndexProps) {
  const [address, setAddress] = useQueryStates(ADDRESS, {
    history: "replace",
    scroll: false,
  });
  // Answers from an earlier visit come back only when the address has none,
  // so a shared link always opens as it was sent.
  const arrived = useRef<Address | null>(address);
  useEffect(() => {
    const first = arrived.current;
    arrived.current = null;
    if (!first || hasFundingAnswers(answersFromAddress(first))) {
      return;
    }
    const saved = readAnswers();
    if (hasFundingAnswers(saved)) {
      void setAddress(addressFromAnswers(saved));
    }
  }, [setAddress]);
  return (
    <FundingIndexBody
      {...props}
      address={address}
      update={(next) => void setAddress(next)}
    />
  );
}

function FundingIndexBody({
  items,
  peek,
  byNeed = false,
  address,
  update,
}: FundingIndexProps & {
  readonly address: Address;
  readonly update: (next: AddressPatch) => void;
}) {
  const query = address.q;
  const need = byNeed && (address.need ?? 0) > 0 ? address.need : null;
  const filter: Filter = address.show;
  const answers = useMemo(() => answersFromAddress(address), [address]);
  const setQuery = (q: string) => update({ q: q || null });
  const setFilter = (show: Filter) =>
    update({ show: show === "all" ? null : show });
  const answer = (next: FundingAnswers) => {
    update(addressFromAnswers(next));
    writeAnswers(next);
  };
  const personal = hasFundingAnswers(answers);
  // The six questions fold behind one chip so the list leads; a page opened
  // with answers in its address shows them.
  const [fitOpen, setFitOpen] = useState(personal);
  const answered = Object.values(answers).filter(
    (value) => value !== undefined,
  ).length;

  const fits = useMemo(
    () => new Map(items.map((item) => [item.id, fundingFit(item, answers)])),
    [items, answers],
  );
  const counts = useMemo(() => {
    const states = [...fits.values()].map((fit) => fit.state);
    return {
      open: states.filter((state) => state === "open").length,
      check: states.filter((state) => state === "check").length,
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
            : value === "check"
              ? personal && counts.check > 0
              : items.some((item) =>
                  value === "no-equity" ? item.noEquity : item.group === value,
                )),
      ),
    [items, personal, counts.open, counts.check],
  );
  // What the search finds; each chip counts its share of it.
  const searched = useMemo(() => {
    const words = query
      .trim()
      .toLocaleLowerCase()
      .split(/\s+/u)
      .filter(Boolean);
    return items.filter((item) =>
      words.every((word) => item.searchText.includes(word)),
    );
  }, [items, query]);
  const split = useMemo(
    () =>
      need === null
        ? null
        : splitByNeed(searched, need, ({ gives }) => gives ?? null),
    [searched, need],
  );
  const found = split?.gives ?? searched;
  const rowsOf = (programs: readonly FundingIndexItem[]) => {
    const shown = programs.filter((item) =>
      inFilter(item, filter, fits.get(item.id)?.state),
    );
    // With answers, what's open to them leads; each group keeps deadline order.
    const ordered = personal
      ? [...shown].sort(
          (left, right) =>
            FUNDING_FIT_ORDER[fits.get(left.id)?.state ?? "unknown"] -
            FUNDING_FIT_ORDER[fits.get(right.id)?.state ?? "unknown"],
        )
      : shown;
    return ordered.map((item) =>
      fundingRow(item, personal ? (fits.get(item.id) ?? null) : null, need),
    );
  };
  const rows = rowsOf(found);
  const unsaid = split ? rowsOf(split.unsaid) : [];
  const another = split ? rowsOf(split.another).length : 0;

  return (
    <div>
      {/* The search words only, never the answers below. */}
      <LookedForBeacon kind="funding" query={query} results={found.length} />
      <Collapsible.Root open={fitOpen} onOpenChange={setFitOpen}>
        <div
          className={styles["toolbar"]}
          data-end=""
          data-need={byNeed || undefined}
        >
          <div className={styles["search"]}>
            <Input
              type="search"
              aria-label="Filter programs"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Filter by name, who runs it or what it's for"
              aria-keyshortcuts="/"
              data-shell-bar=""
              autoComplete="off"
            />
          </div>
          {byNeed ? (
            <NeedField
              need={need}
              onChange={(next) => update({ need: next })}
            />
          ) : null}
          {/* The same chips as every Index list: links, sized to their words,
            each with how many it holds, scrolling when they run out of room. */}
          <nav className={styles["filters"]} aria-label="Show">
            <ul className={filterStripClass}>
              {filters.map(([value, label]) => (
                <li key={value}>
                  <Link
                    href={filterHref(address, value)}
                    scroll={false}
                    className={filterChipClass}
                    aria-current={filter === value ? "page" : undefined}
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
                      setFilter(value);
                    }}
                  >
                    {label}{" "}
                    <span>
                      {
                        found.filter((item) =>
                          inFilter(item, value, fits.get(item.id)?.state),
                        ).length
                      }
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <Collapsible.Trigger
            className={cn(filterChipClass, styles["fitTrigger"])}
          >
            <ListFilter aria-hidden size={14} />
            Which fit you
            {personal ? <span>{answered}</span> : null}
          </Collapsible.Trigger>
          <p className="sr-only" aria-live="polite">
            {rows.length} programs
          </p>
        </div>
        <Collapsible.Panel
          className={styles["fit"]}
          render={<section aria-label="Which programs fit you" />}
        >
          <p className={styles["fitNote"]}>
            Answer what you like. We check each program’s own rules. Your
            answers go in this page’s address, so you can send the list as you
            see it.
          </p>
          <div className={styles["questions"]}>
            <Question
              label="Where it’s based"
              value={answers.place}
              keys={FUNDING_PLACES}
              labels={FUNDING_PLACE_LABELS}
              onChange={(place) => answer({ ...answers, place })}
            />
            <Question
              label="How long it’s run"
              value={answers.age}
              keys={FUNDING_AGES}
              labels={FUNDING_AGE_LABELS}
              onChange={(age) => answer({ ...answers, age })}
            />
            <Question
              label="Team, counting you"
              value={answers.team}
              keys={FUNDING_TEAMS}
              labels={FUNDING_TEAM_LABELS}
              onChange={(team) => answer({ ...answers, team })}
            />
            <Question
              label="Investment raised"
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
              label="NYS-certified minority- or women-owned"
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
              {(["open", "check", "unknown"] as const)
                .filter((state) => counts[state] > 0)
                .map((state, index) => (
                  <Fragment key={state}>
                    {index ? " · " : null}
                    {FUNDING_FIT_LABELS[state]}:{" "}
                    <strong>{counts[state]}</strong>
                  </Fragment>
                ))}{" "}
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
        </Collapsible.Panel>
      </Collapsible.Root>
      {need !== null ? (
        <p className={styles["needSummary"]} aria-live="polite">
          <strong>
            {rows.length === 0
              ? `None state ${sayNeed(need)}.`
              : `${rows.length} ${rows.length === 1 ? "states" : "state"} ${sayNeed(need)} or more on their own page.`}
          </strong>{" "}
          {another > 0
            ? `${another} ${another === 1 ? "gives" : "give"} only less, or start higher. `
            : null}
          {rows.length > 1 ? "Smallest limit first." : null}
        </p>
      ) : null}
      {rows.length > 0 ? (
        <div className={styles["list"]}>
          {" "}
          <Grid
            label="Open programs"
            columns={columns(personal)}
            rows={rows}
            peek={peek}
          />
        </div>
      ) : need !== null && unsaid.length > 0 ? null : (
        <Empty
          headingAs="h2"
          title={
            query.trim()
              ? `Nothing open matches “${query.trim()}”`
              : "Nothing open matches that"
          }
          description="Programs leave this list the day their deadline passes."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                update({ q: null, show: null, need: null });
              }}
            >
              Show everything
            </Button>
          }
        />
      )}
      {unsaid.length > 0 ? (
        <section className={styles["unsaid"]} aria-labelledby="funding-unsaid">
          <SectionHead
            id="funding-unsaid"
            title="Don’t say, so ask"
            count={unsaid.length}
          />
          <div className={styles["list"]}>
            <Grid
              label="Programs that don’t say how much"
              columns={columns(personal)}
              rows={unsaid}
              peek={peek}
            />
          </div>
        </section>
      ) : null}
    </div>
  );
}
