"use client";

import { useEffect, useState } from "react";

import type { FeedItemView, People } from "../contracts";

import styles from "./Record.module.css";
import { recordClient } from "./recordClient";
import { ago, kindWord, markOf, whoDid } from "./words";

import { Link } from "@/components/common/Link";
import {
  DetailEvent,
  DetailFeed,
  DetailSection,
} from "@/components/patterns/Detail";
import { Empty } from "@/components/patterns/Empty";
import { Input } from "@/components/ui/Input";

const PLACES = [
  { key: "today", href: "/app/today", label: "Today" },
  { key: "portfolio", href: "/app/portfolio", label: "Portfolio" },
] as const;

/** Today and Portfolio, and one search over everything every project has recorded. */
export function RecordBar({
  current,
  query,
  onQuery,
}: {
  current: "today" | "portfolio" | "project";
  query: string;
  onQuery: (query: string) => void;
}) {
  return (
    <nav className={styles["bar"]} aria-label="Projects">
      <div className={styles["places"]}>
        {PLACES.map((place) => (
          <Link
            key={place.key}
            href={place.href}
            className={styles["place"]}
            aria-current={current === place.key ? "page" : undefined}
          >
            {place.label}
          </Link>
        ))}
      </div>
      <div className={styles["search"]}>
        <Input
          type="search"
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          placeholder="Search every decision, finding and update"
          aria-label="Search every project"
        />
      </div>
    </nav>
  );
}

/** Results for the bar's search, across every project the person is on. */
export function SearchResults({ query }: { query: string }) {
  const [result, setResult] = useState<
    | { readonly kind: "idle" }
    | { readonly kind: "loading" }
    | { readonly kind: "failed"; readonly message: string }
    | {
        readonly kind: "ready";
        readonly items: readonly FeedItemView[];
        readonly people: People;
      }
  >({ kind: "idle" });
  useEffect(() => {
    const words = query.trim();
    if (words.length < 2) {
      setResult({ kind: "idle" });
      return undefined;
    }
    setResult({ kind: "loading" });
    let live = true;
    const timer = window.setTimeout(() => {
      recordClient
        .search(words)
        .then((data) => {
          if (live) {
            setResult({
              kind: "ready",
              items: data.items,
              people: data.people,
            });
          }
        })
        .catch((error: Error) => {
          if (live) {
            setResult({ kind: "failed", message: error.message });
          }
        });
    }, 250);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [query]);

  if (result.kind === "idle") {
    return null;
  }
  if (result.kind === "failed") {
    return (
      <Empty
        variant="error"
        title="Search didn’t finish"
        description={result.message}
        size="sm"
      />
    );
  }
  const items = result.kind === "ready" ? result.items : [];
  return (
    <DetailSection
      id="search"
      title={
        result.kind === "loading"
          ? "Searching"
          : `Found in ${new Set(items.map((i) => i.project.id)).size} projects`
      }
      count={result.kind === "ready" ? items.length : undefined}
    >
      {result.kind === "ready" && items.length === 0 ? (
        <Empty
          title="Nothing recorded says that"
          description="Search reads titles and detail of every update, decision, finding and task."
          size="sm"
        />
      ) : (
        <DetailFeed>
          {items.map((item) => (
            <DetailEvent
              key={item.event.id}
              mark={
                result.kind === "ready"
                  ? markOf(item.event.actor, result.people)
                  : ""
              }
              line={
                <>
                  <Link href={`/app/p/${item.project.id}`}>
                    {item.project.name}
                  </Link>
                  {" · "}
                  {kindWord(item.event.kind)}: {item.event.title}
                </>
              }
              when={ago(item.event.recordedAt)}
              note={
                result.kind === "ready"
                  ? whoDid(item.event.actor, result.people)
                  : undefined
              }
            />
          ))}
        </DetailFeed>
      )}
    </DetailSection>
  );
}
