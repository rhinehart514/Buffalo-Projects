"use client";

import {
  ArrowRight,
  Check,
  MagnifyingGlass,
  MapPin,
  PencilSimple,
  X,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useId, useRef, useState } from "react";

import styles from "./AiSearchOptions.module.css";

type SearchKind = "jobs" | "events" | "everything";
type SearchState = "ready" | "resolved";

function BuffaloMap() {
  return (
    <div aria-hidden="true" className={styles["map"]}>
      <svg
        className={styles["mapDrawing"]}
        preserveAspectRatio="none"
        viewBox="0 0 1400 820"
      >
        <path
          className={styles["water"]}
          d="M0 0h220l48 124-25 116 49 112-76 118 23 109-78 241H0Z"
        />
        <g className={styles["roads"]}>
          <path d="M230 62 1350 690" />
          <path d="M244 716 1250 68" />
          <path d="M174 278 1376 331" />
          <path d="M350 0 605 820" />
          <path d="M790 0 560 820" />
          <path d="M1105 0 896 820" />
          <path d="M304 152 1302 164" />
          <path d="M318 520 1360 584" />
          <path d="M565 0 1300 760" />
        </g>
        <g className={styles["parks"]}>
          <path d="m435 108 124 8 21 64-132 18Z" />
          <path d="m846 214 168 14-18 86-181-20Z" />
          <path d="m594 462 138 10-24 93-147-18Z" />
          <path d="m1082 442 155 21-31 88-162-17Z" />
        </g>
      </svg>
      <span className={styles["buffaloLabel"]}>Buffalo</span>
      <span className={styles["waterLabel"]}>Lake Erie</span>
      <span className={styles["mapPoint"]} data-point="one" />
      <span className={styles["mapPoint"]} data-point="two" />
      <span className={styles["mapPoint"]} data-point="three" />
    </div>
  );
}

function countFor(kind: SearchKind) {
  if (kind === "jobs") {
    return "164 jobs";
  }
  if (kind === "events") {
    return "12 events";
  }
  return "176 results";
}

function interpretationFor(query: string, kind: SearchKind) {
  if (/\bremote\b/i.test(query)) {
    return "Remote jobs and online events";
  }
  if (kind === "events") {
    return "Events related to your words";
  }
  if (kind === "jobs") {
    return "Jobs related to your words";
  }
  return "Jobs and events related to your words";
}

export function AiSearchOptions() {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("remote");
  const [submittedQuery, setSubmittedQuery] = useState("remote");
  const [state, setState] = useState<SearchState>("resolved");
  const [kind, setKind] = useState<SearchKind>("everything");

  const runSearch = () => {
    const nextQuery = query.trim();
    if (!nextQuery) {
      setState("ready");
      return;
    }

    setSubmittedQuery(nextQuery);
    if (/\b(event|events|workshop|meetup)\b/i.test(nextQuery)) {
      setKind("events");
    } else if (/\b(job|jobs|role|roles|work)\b/i.test(nextQuery)) {
      setKind("jobs");
    } else {
      setKind("everything");
    }
    setState("resolved");
  };

  return (
    <main className={`bp-system ${styles["page"]}`}>
      <header className={styles["prototypeHeader"]}>
        <div>
          <span>Search prototype</span>
          <strong>One field. The search does the interpretation.</strong>
        </div>
        <Link href="/design">Back to design workbench</Link>
      </header>

      <section aria-labelledby="prototype-title" className={styles["stage"]}>
        <BuffaloMap />
        <div className={styles["intro"]}>
          <h1 id="prototype-title">Find what could move you forward.</h1>
          <p>Jobs and events from their original sources.</p>
        </div>

        <div className={styles["searchExperience"]} data-state={state}>
          <form
            className={styles["searchBar"]}
            onSubmit={(event) => {
              event.preventDefault();
              runSearch();
            }}
            role="search"
          >
            <label className={styles["srOnly"]} htmlFor={inputId}>
              Search Buffalo jobs and events
            </label>
            <MagnifyingGlass aria-hidden className={styles["searchIcon"]} />
            <input
              autoComplete="off"
              id={inputId}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Try “design events this week”"
              ref={inputRef}
              spellCheck={false}
              value={query}
            />
            {query ? (
              <button
                aria-label="Clear search"
                className={styles["clearButton"]}
                onClick={() => {
                  setQuery("");
                  setState("ready");
                }}
                type="button"
              >
                <X aria-hidden />
              </button>
            ) : null}
            <button aria-label="Search" className={styles["submitButton"]}>
              <ArrowRight aria-hidden />
            </button>
          </form>

          {state === "resolved" ? (
            <div className={styles["resolved"]}>
              <div className={styles["resultCopy"]} aria-live="polite">
                <div className={styles["resultSummary"]}>
                  <span className={styles["resolvedCheck"]}>
                    <Check aria-hidden weight="bold" />
                  </span>
                  <span>
                    <strong>{countFor(kind)}</strong> for “{submittedQuery}”
                  </span>
                </div>
                <div className={styles["interpretation"]}>
                  <span>Understood as</span>
                  <strong>{interpretationFor(submittedQuery, kind)}</strong>
                  <span aria-hidden>·</span>
                  <span className={styles["region"]}>
                    <MapPin aria-hidden /> Buffalo + Western New York
                  </span>
                </div>
              </div>
              <button
                className={styles["changeButton"]}
                onClick={() => {
                  inputRef.current?.focus();
                  inputRef.current?.select();
                }}
                type="button"
              >
                <PencilSimple aria-hidden />
                <span>Change search</span>
              </button>
            </div>
          ) : null}
        </div>

        <div className={styles["stageNote"]}>
          <span>Type naturally. Every search goes straight to results.</span>
          <span>
            The interpretation stays visible without becoming another task.
          </span>
        </div>
      </section>
    </main>
  );
}
