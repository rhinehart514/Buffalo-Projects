"use client";

import Image from "next/image";
import { useState, type CSSProperties } from "react";

import { compactPay } from "./compactPay";
import styles from "./MapSearchResults.module.css";
import {
  criterionLabel,
  isRemovableCriterion,
  type ClarificationAnswers,
  type OrganizationResult,
  type PublicSearchCriterion,
  type PublicSearchResponse,
  type PublicSearchResult,
  type RemovableCriterion,
  type SearchImage,
} from "./searchContract";
import type { PublicMapLayer } from "./types";
import type { MapSearchState } from "./useMapSearch";

import { SaveSearchCard } from "@/alerts/SaveSearchCard";
import { Link } from "@/components/common/Link";
import { RocketLoader } from "@/components/status/RocketLoader";
import { Button } from "@/components/ui/Button";
import { LinkPending } from "@/components/ui/LinkPending";
import { monogram } from "@/components/ui/Mark";
import { ArrowRight, ChevronRight, X } from "@/icons";
import {
  groupRequisitions,
  PAY_NOT_POSTED,
} from "@/queries/jobListingPresentation";

/** Rows (or employers) a group shows before "Show all". */
const GROUP_ROWS = 5;
const NUMERALS = ["I", "II", "III"] as const;

type GroupKind = PublicSearchResult["kind"];
type Noun = readonly [one: string, many: string];
type Listing = Exclude<PublicSearchResult, OrganizationResult>;

const GROUP_COPY: Record<GroupKind, { label: string; noun: Noun }> = {
  place: { label: "Places", noun: ["place", "places"] },
  event: { label: "Events", noun: ["event", "events"] },
  organization: { label: "Jobs", noun: ["job", "jobs"] },
};

const MONTH_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  timeZone: "UTC",
});

type ClarifyHandler = <K extends keyof ClarificationAnswers>(
  id: K,
  value: ClarificationAnswers[K],
) => void;

interface Selection {
  selectedId: string | null;
  onSelect: (id: string) => void;
}

function count(value: number, [one, many]: Noun) {
  return `${value.toLocaleString("en-US")} ${value === 1 ? one : many}`;
}

/** Month over day, the way a printed ticket reads. */
function DateTile({
  date,
  selected,
}: {
  date: string | null;
  selected: boolean;
}) {
  const valid = date !== null && /^\d{4}-\d{2}-\d{2}/.test(date);
  return (
    <span className={styles["dateTile"]} data-selected={selected || undefined}>
      {valid ? (
        <>
          <small>
            {MONTH_FORMATTER.format(new Date(`${date.slice(0, 10)}T12:00:00Z`))}
          </small>
          {Number(date.slice(8, 10))}
        </>
      ) : (
        <small>Ongoing</small>
      )}
    </span>
  );
}

function Mark({ image, name }: { image: SearchImage | null; name: string }) {
  // A logo that fails to load leaves the letters, never a broken image.
  const [failed, setFailed] = useState<string | null>(null);
  const logo = image && image.src !== failed ? image : null;
  return (
    <span className={styles["mark"]} data-logo={Boolean(logo) || undefined}>
      {logo ? (
        <Image
          src={logo.src}
          alt=""
          width={36}
          height={36}
          sizes="36px"
          onError={() => setFailed(logo.src)}
        />
      ) : (
        monogram(name)
      )}
    </span>
  );
}

function Filters({
  criteria,
  total,
  onRemove,
}: {
  criteria: readonly PublicSearchCriterion[];
  total: number;
  onRemove: (id: RemovableCriterion) => void;
}) {
  const removable = criteria.filter(isRemovableCriterion);
  return (
    <div className={styles["filters"]}>
      {removable.length ? (
        <ul className={styles["chips"]} aria-label="Filters">
          {removable.map((criterion, index) => (
            <li
              key={criterion.id}
              className={styles["chip"]}
              style={{ "--index": index } as CSSProperties}
            >
              {criterionLabel(criterion)}
              <Button
                type="button"
                variant="ghost"
                size="content"
                onClick={() => onRemove(criterion.id)}
                aria-label={`Remove ${criterionLabel(criterion)}`}
              >
                <X aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      <span className={styles["total"]}>
        {count(total, ["result", "results"])}
      </span>
    </div>
  );
}

function GroupHeading({
  id,
  numeral,
  label,
  size,
}: {
  id: string;
  numeral: string;
  label: string;
  size: number;
}) {
  return (
    <header className={styles["groupHeading"]}>
      <span className={styles["numeral"]} aria-hidden>
        {numeral}
      </span>
      <h2 id={id}>{label}</h2>
      <span className={styles["groupCount"]}>
        {size.toLocaleString("en-US")}
      </span>
    </header>
  );
}

function ShowAll({
  hidden,
  noun,
  onShow,
}: {
  hidden: number;
  noun: Noun;
  onShow: () => void;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="content"
      className={styles["showAll"]}
      onClick={onShow}
    >
      {`Show ${hidden.toLocaleString("en-US")} more ${hidden === 1 ? noun[0] : noun[1]}`}
      <ArrowRight aria-hidden />
    </Button>
  );
}

/** The best place with a photo leads its group; the photo carries it. */
function PlaceLead({
  result,
  image,
  selectedId,
  onSelect,
}: Selection & { result: Listing; image: SearchImage }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="content"
      className={styles["lead"]}
      data-selected={result.id === selectedId || undefined}
      onClick={() => onSelect(result.id)}
      data-map-item-id={result.id}
    >
      <span className={styles["leadPhoto"]}>
        <Image src={image.src} alt={image.alt} fill sizes="420px" />
        <span className={styles["glassBar"]}>
          <span className={styles["glassText"]}>
            <strong>{result.title}</strong>
            <span>
              {[result.location, result.organization]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </span>
          <span className={styles["glassAction"]} aria-hidden>
            <ArrowRight />
          </span>
        </span>
      </span>
    </Button>
  );
}

function ListingRow({
  result,
  selectedId,
  onSelect,
  index,
}: Selection & { result: Listing; index: number }) {
  const selected = result.id === selectedId;
  const meta =
    result.kind === "event"
      ? [result.when, result.location]
      : [result.location, result.organization];
  return (
    <li
      className={styles["row"]}
      data-selected={selected || undefined}
      style={{ "--index": index } as CSSProperties}
    >
      {result.kind === "event" ? (
        <DateTile date={result.date} selected={selected} />
      ) : null}
      <span className={styles["body"]}>
        <Button
          type="button"
          variant="ghost"
          size="content"
          className={styles["title"]}
          onClick={() => onSelect(result.id)}
          data-map-item-id={result.id}
          aria-current={selected || undefined}
        >
          {result.title}
        </Button>
        <span className={styles["meta"]}>
          {meta.filter(Boolean).join(" · ")}
        </span>
      </span>
      {result.image ? (
        <span className={styles["thumb"]}>
          <Image src={result.image.src} alt="" fill sizes="44px" />
        </span>
      ) : null}
    </li>
  );
}

function ListingGroup({
  kind,
  results,
  numeral,
  selectedId,
  onSelect,
}: Selection & {
  kind: "event" | "place";
  results: readonly Listing[];
  numeral: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const leadIndex =
    kind === "place" ? results.findIndex((result) => result.image) : -1;
  const lead = leadIndex >= 0 ? results[leadIndex] : undefined;
  const rest = lead
    ? results.filter((_, index) => index !== leadIndex)
    : results;
  const shown = expanded ? rest : rest.slice(0, GROUP_ROWS);
  const { label, noun } = GROUP_COPY[kind];
  const headingId = `search-group-${kind}`;
  return (
    <section className={styles["group"]} aria-labelledby={headingId}>
      <GroupHeading
        id={headingId}
        numeral={numeral}
        label={label}
        size={results.length}
      />
      {lead?.image ? (
        <PlaceLead
          result={lead}
          image={lead.image}
          selectedId={selectedId}
          onSelect={onSelect}
        />
      ) : null}
      {shown.length ? (
        <ol className={styles["panel"]}>
          {shown.map((result, index) => (
            <ListingRow
              key={result.id}
              result={result}
              index={index}
              selectedId={selectedId}
              onSelect={onSelect}
            />
          ))}
        </ol>
      ) : null}
      {rest.length > shown.length ? (
        <ShowAll
          hidden={rest.length - shown.length}
          noun={noun}
          onShow={() => setExpanded(true)}
        />
      ) : null}
    </section>
  );
}

function PostingPay({ pay }: { pay: string | null }) {
  return (
    <span
      className={styles["pay"]}
      data-unstated={!pay || undefined}
      title={pay ?? undefined}
    >
      {pay ? compactPay(pay) : PAY_NOT_POSTED}
    </span>
  );
}

function EmployerPanel({
  result,
  index,
  selectedId,
  onSelect,
}: Selection & { result: OrganizationResult; index: number }) {
  const selected = result.id === selectedId;
  const matching = result.matchingOpenings || result.postings.length;
  return (
    <li
      className={styles["employer"]}
      data-selected={selected || undefined}
      style={{ "--index": index } as CSSProperties}
    >
      <Button
        type="button"
        variant="ghost"
        size="content"
        className={styles["employerHeading"]}
        onClick={() => onSelect(result.id)}
        data-map-item-id={result.id}
        aria-current={selected || undefined}
      >
        <Mark image={result.logo} name={result.title} />
        <span className={styles["body"]}>
          <strong>{result.title}</strong>
          <span className={styles["meta"]}>
            {[
              matching
                ? `${matching.toLocaleString("en-US")} matching`
                : count(result.totalOpenings, ["opening", "openings"]),
              result.location,
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </span>
        <ChevronRight aria-hidden />
      </Button>
      {result.postings.length ? (
        <ol className={styles["postings"]}>
          {groupRequisitions(
            result.postings.map((posting) => ({
              ...posting,
              employer: result.title,
            })),
          ).map((group) => {
            const [first, ...rest] = group.jobs;
            if (!first) {
              return null;
            }
            return (
              <li key={group.key} className={styles["posting"]}>
                <span className={styles["body"]}>
                  <Link
                    href={first.detailPath}
                    className={styles["title"]}
                    transitionTypes={["nav-forward"]}
                  >
                    {rest.length
                      ? `${group.title} — ${group.jobs.length} openings`
                      : first.title}
                    <LinkPending />
                  </Link>
                  <span className={styles["meta"]}>{first.location}</span>
                  {rest.length ? (
                    <span className={styles["meta"]}>
                      {group.jobs.map((posting, index) => (
                        <span key={posting.id}>
                          {index ? " · " : ""}
                          <Link
                            href={posting.detailPath}
                            transitionTypes={["nav-forward"]}
                          >
                            Opening {index + 1}
                            <LinkPending />
                          </Link>
                        </span>
                      ))}
                    </span>
                  ) : null}
                </span>
                {rest.every((posting) => posting.pay === first.pay) ? (
                  <PostingPay pay={first.pay} />
                ) : (
                  <span className={styles["pay"]}>Pay varies by opening</span>
                )}
              </li>
            );
          })}
        </ol>
      ) : null}
    </li>
  );
}

function JobGroup({
  results,
  numeral,
  selectedId,
  onSelect,
}: Selection & { results: readonly OrganizationResult[]; numeral: string }) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? results : results.slice(0, GROUP_ROWS);
  const jobs = results.reduce(
    (sum, result) =>
      sum + Math.max(result.matchingOpenings, result.postings.length),
    0,
  );
  const headingId = "search-group-organization";
  return (
    <section className={styles["group"]} aria-labelledby={headingId}>
      <GroupHeading id={headingId} numeral={numeral} label="Jobs" size={jobs} />
      <ol className={styles["employers"]}>
        {shown.map((result, index) => (
          <EmployerPanel
            key={result.id}
            result={result}
            index={index}
            selectedId={selectedId}
            onSelect={onSelect}
          />
        ))}
      </ol>
      {results.length > shown.length ? (
        <ShowAll
          hidden={results.length - shown.length}
          noun={["employer", "employers"]}
          onShow={() => setExpanded(true)}
        />
      ) : null}
    </section>
  );
}

/** Results by kind, groups in the order their best result ranks. */
function groupResults(results: readonly PublicSearchResult[]) {
  const organizations: OrganizationResult[] = [];
  const listings = new Map<"event" | "place", Listing[]>();
  const order: GroupKind[] = [];
  for (const result of results) {
    if (!order.includes(result.kind)) {
      order.push(result.kind);
    }
    if (result.kind === "organization") {
      organizations.push(result);
    } else {
      listings.set(result.kind, [...(listings.get(result.kind) ?? []), result]);
    }
  }
  return { order, organizations, listings };
}

function resultTotal(results: readonly PublicSearchResult[]) {
  return results.reduce(
    (sum, result) =>
      sum +
      (result.kind === "organization"
        ? Math.max(result.matchingOpenings, result.postings.length, 1)
        : 1),
    0,
  );
}

function NoResults({
  response,
  layers,
  onRemove,
}: {
  response: PublicSearchResponse;
  layers: readonly PublicMapLayer[];
  onRemove: (id: RemovableCriterion) => void;
}) {
  const filters = response.criteria.filter(isRemovableCriterion).length;
  return (
    <div className={styles["noResults"]}>
      <div className={styles["noResultsCopy"]}>
        <h2>No results</h2>
        <p>
          {filters > 1
            ? `Nothing published matches all ${filters.toLocaleString("en-US")} filters.`
            : "Nothing published matches this search yet."}
        </p>
      </div>
      {response.relaxations.length ? (
        <ul className={styles["panel"]} aria-label="Search without a filter">
          {response.relaxations.map((relaxation) => (
            <li key={relaxation.id}>
              <Button
                type="button"
                variant="ghost"
                size="content"
                className={styles["wayOut"]}
                onClick={() => onRemove(relaxation.id)}
              >
                <span>{`Without ${relaxation.label}`}</span>
                <span className={styles["meta"]}>
                  {count(relaxation.count, ["result", "results"])}
                </span>
                <ArrowRight aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      <SaveSearchCard query={response.query} layers={layers} />
    </div>
  );
}

function Answer({
  response,
  layers,
  selectedId,
  onSelect,
  onClarify,
  onRemove,
}: Selection & {
  response: PublicSearchResponse;
  layers: readonly PublicMapLayer[];
  onClarify: ClarifyHandler;
  onRemove: (id: RemovableCriterion) => void;
}) {
  const { clarification } = response;
  const { order, organizations, listings } = groupResults(response.results);
  return (
    <>
      <Filters
        criteria={response.criteria}
        total={resultTotal(response.results)}
        onRemove={onRemove}
      />
      {clarification ? (
        <div
          className={styles["clarification"]}
          role="group"
          aria-label={clarification.question}
        >
          <p>{clarification.question}</p>
          <div className={styles["options"]}>
            {clarification.options.map((option) => (
              <Button
                key={option.value}
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  // SAFETY: options come from the contract's fixed copy for
                  // this question id, so each value is one of its answers.
                  onClarify(
                    clarification.id,
                    option.value as ClarificationAnswers[typeof clarification.id],
                  )
                }
              >
                {option.label}
              </Button>
            ))}
          </div>
        </div>
      ) : null}
      {order.length ? (
        <>
          {order.map((kind, index) => {
            const numeral = NUMERALS[index] ?? String(index + 1);
            return kind === "organization" ? (
              <JobGroup
                key={kind}
                results={organizations}
                numeral={numeral}
                selectedId={selectedId}
                onSelect={onSelect}
              />
            ) : (
              <ListingGroup
                key={kind}
                kind={kind}
                results={listings.get(kind) ?? []}
                numeral={numeral}
                selectedId={selectedId}
                onSelect={onSelect}
              />
            );
          })}
          <SaveSearchCard query={response.query} layers={layers} />
        </>
      ) : (
        <NoResults response={response} layers={layers} onRemove={onRemove} />
      )}
    </>
  );
}

/**
 * The answered search: the filters it applied, then results grouped by kind.
 * While the next answer loads, the last one fades out and the rocket builds
 * in the middle of the rail.
 */
export function MapSearchResults({
  state,
  layers,
  selectedId,
  onSelect,
  onClarify,
  onRemove,
  onRetry,
}: Selection & {
  state: Exclude<MapSearchState, { status: "idle" }>;
  layers: readonly PublicMapLayer[];
  onClarify: ClarifyHandler;
  onRemove: (id: RemovableCriterion) => void;
  onRetry: () => void;
}) {
  if (state.status === "error") {
    return (
      <div className={styles["status"]} role="alert">
        <p>Search could not finish.</p>
        <Button
          type="button"
          variant="primary"
          size="content"
          onClick={onRetry}
        >
          Try again
        </Button>
      </div>
    );
  }
  const response = state.status === "ready" ? state.response : state.previous;
  return (
    <section
      // A new key replays the motion: the old answer leaves, the new one rises.
      key={state.status}
      className={styles["answer"]}
      aria-label="Search results"
      aria-busy={state.status === "loading" || undefined}
      data-state={state.status}
    >
      {response ? (
        <div className={styles["answerBody"]}>
          <Answer
            response={response}
            layers={layers}
            selectedId={selectedId}
            onSelect={onSelect}
            onClarify={onClarify}
            onRemove={onRemove}
          />
        </div>
      ) : null}
      {state.status === "loading" ? (
        <div className={styles["loading"]}>
          <RocketLoader compact message="Searching" />
        </div>
      ) : null}
    </section>
  );
}
