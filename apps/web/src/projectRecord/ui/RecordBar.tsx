"use client";

import { useEffect, useRef, useState } from "react";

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

/** One search over everything every project has recorded. */
export function SearchField({
  query,
  onQuery,
}: {
  query: string;
  onQuery: (query: string) => void;
}) {
  const field = useRef<HTMLInputElement>(null);
  // "/" anywhere outside a text box jumps to search; Escape clears it.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      const typing =
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
      if (event.key === "/" && !typing) {
        event.preventDefault();
        field.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <div className={styles["search"]}>
      <Input
        ref={field}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            onQuery("");
          }
        }}
        type="search"
        value={query}
        onChange={(event) => onQuery(event.target.value)}
        placeholder="Search every project"
        aria-label="Search every project"
      />
    </div>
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
        title="Search failed"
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
        <Empty title="No matches" size="sm" />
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
