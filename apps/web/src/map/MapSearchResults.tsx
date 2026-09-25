"use client";

import Link from "next/link";

import styles from "./MapSearchResults.module.css";
import type {
  ClarificationAnswers,
  CriterionCheck,
  OrganizationResult,
  PublicSearchResult,
} from "./searchContract";
import type { MapSearchState } from "./useMapSearch";

import { RocketLoader } from "@/components/status/RocketLoader";
import { Button } from "@/components/ui/Button";
import { Check, Minus, X } from "@/icons";

const BASIS_COPY: Record<NonNullable<CriterionCheck["basis"]>, string> = {
  posting: "stated in the posting",
  classified: "classified by Jev from the posting",
  judged: "judged by Jev for this search",
};

const STATUS_COPY: Record<CriterionCheck["status"], string> = {
  met: "Meets",
  unmet: "Does not meet",
  unknown: "Not stated",
};

function CheckIcon({ status }: { status: CriterionCheck["status"] }) {
  if (status === "met") {
    return <Check aria-hidden weight="bold" />;
  }
  return status === "unmet" ? (
    <X aria-hidden weight="bold" />
  ) : (
    <Minus aria-hidden weight="bold" />
  );
}

/** "Why this matched": one chip per criterion, from the typed checks. */
export function CriterionChips({
  checks,
}: {
  checks: readonly CriterionCheck[];
}) {
  if (!checks.length) {
    return null;
  }
  return (
    <ul className={styles["chips"]} aria-label="Why this matched">
      {checks.map((check) => {
        const basis = check.basis ? BASIS_COPY[check.basis] : null;
        return (
          <li
            key={check.criterion}
            className={styles["chip"]}
            data-status={check.status}
            data-basis={check.basis ?? undefined}
            title={basis ?? undefined}
          >
            <CheckIcon status={check.status} />
            <span className={styles["srOnly"]}>
              {STATUS_COPY[check.status]}:{" "}
            </span>
            {check.label}
            {basis ? (
              <span className={styles["srOnly"]}> ({basis})</span>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

function relevanceLabel(result: { relevance: { score: number } | null }) {
  return result.relevance
    ? `${Math.round(result.relevance.score * 100)}% fit`
    : null;
}

function OrganizationRow({
  result,
  onSelect,
}: {
  result: OrganizationResult;
  onSelect: (id: string) => void;
}) {
  const more = result.matchingOpenings - result.postings.length;
  return (
    <li className={styles["result"]} data-kind="organization">
      <Button
        type="button"
        variant="ghost"
        size="content"
        className={styles["resultHeading"]}
        onClick={() => onSelect(result.id)}
        data-map-item-id={result.id}
      >
        <strong>{result.title}</strong>
        <span>
          {result.matchingOpenings
            ? `${result.matchingOpenings.toLocaleString("en-US")} of ${result.totalOpenings.toLocaleString("en-US")} ${result.totalOpenings === 1 ? "opening matches" : "openings match"}`
            : `${result.totalOpenings.toLocaleString("en-US")} open ${result.totalOpenings === 1 ? "role" : "roles"}`}
        </span>
      </Button>
      {result.postings.length ? (
        <ol className={styles["postings"]}>
          {result.postings.map((posting) => (
            <li key={posting.id} className={styles["posting"]}>
              <div className={styles["postingHeading"]}>
                <Link href={posting.detailPath}>{posting.title}</Link>
                {relevanceLabel(posting) ? (
                  <small>{relevanceLabel(posting)}</small>
                ) : null}
              </div>
              <span className={styles["postingMeta"]}>
                {[posting.location, posting.pay].filter(Boolean).join(" · ")}
              </span>
              <CriterionChips checks={posting.checks} />
            </li>
          ))}
        </ol>
      ) : null}
      {more > 0 ? (
        <p className={styles["more"]}>
          {`${more.toLocaleString("en-US")} more matching ${more === 1 ? "opening" : "openings"}`}
        </p>
      ) : null}
    </li>
  );
}

function ListingRow({
  result,
  onSelect,
}: {
  result: Exclude<PublicSearchResult, OrganizationResult>;
  onSelect: (id: string) => void;
}) {
  return (
    <li className={styles["result"]} data-kind={result.kind}>
      <Button
        type="button"
        variant="ghost"
        size="content"
        className={styles["resultHeading"]}
        onClick={() => onSelect(result.id)}
        data-map-item-id={result.id}
      >
        <strong>{result.title}</strong>
        <span>
          {[result.organization, result.location].filter(Boolean).join(" · ")}
        </span>
        {relevanceLabel(result) ? (
          <small>{relevanceLabel(result)}</small>
        ) : null}
      </Button>
      <CriterionChips checks={result.checks} />
    </li>
  );
}

/** The answered search: interpretation, one clarifying question, and results. */
export function MapSearchResults({
  state,
  onSelect,
  onClarify,
  onRetry,
}: {
  state: Exclude<MapSearchState, { status: "idle" }>;
  onSelect: (id: string) => void;
  onClarify: <K extends keyof ClarificationAnswers>(
    id: K,
    value: ClarificationAnswers[K],
  ) => void;
  onRetry: () => void;
}) {
  if (state.status === "loading") {
    return (
      <div className={styles["status"]} role="status">
        <RocketLoader compact message="Reading your search" />
      </div>
    );
  }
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
  const { response } = state;
  const { clarification } = response;
  return (
    <section className={styles["answer"]} aria-label="Search results">
      <p className={styles["interpretation"]} aria-live="polite">
        {response.interpretation}
      </p>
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
      {response.results.length ? (
        <ol className={styles["results"]}>
          {response.results.map((result) =>
            result.kind === "organization" ? (
              <OrganizationRow
                key={result.id}
                result={result}
                onSelect={onSelect}
              />
            ) : (
              <ListingRow key={result.id} result={result} onSelect={onSelect} />
            ),
          )}
        </ol>
      ) : (
        <p className={styles["empty"]}>
          Nothing published matches that yet. Try fewer requirements.
        </p>
      )}
    </section>
  );
}
