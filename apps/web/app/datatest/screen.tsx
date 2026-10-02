"use client";
import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type FormEvent,
} from "react";
import { z } from "zod";

import styles from "./styles.module.css";

import {
  PersonDetailSchema,
  SearchResultSchema,
  type PersonDetail,
  type SearchResult,
  type SourceValue,
} from "@/community-commons/types";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Select } from "@/components/ui/Select";
const labels = new Map(
  Object.entries({
    researchers: "Research publications",
    developers: "GitHub",
    university: "Universities",
    regional_institutions: "Regional institutions",
    ecosystem: "Ecosystem",
  }),
);
const ALL_SOURCES = "all";
const sourceItems = {
  [ALL_SOURCES]: "All sources",
  ...Object.fromEntries(labels),
};
const searchMethods = [
  { value: "jev", label: "JEV relevance" },
  { value: "keyword", label: "Keyword" },
] as const;
const label = (text: string) => labels.get(text) ?? text.replaceAll("_", " ");
const stringSchema = z.string();
function text(value: SourceValue | undefined): string {
  const string = stringSchema.safeParse(value);
  if (string.success) {
    return string.data;
  }
  return value == null ? "" : JSON.stringify(value);
}
function Source({
  url,
  children,
}: {
  url: SourceValue | undefined;
  children?: ReactNode;
}) {
  const value = text(url);
  if (!/^https?:\/\//i.test(value)) {
    return null;
  }
  return (
    <a
      href={value}
      target="_blank"
      rel="noopener noreferrer"
      className={styles["source"]}
    >
      {children ?? "View source"} ↗
    </a>
  );
}
const errorSchema = z.object({ error: z.string() });
const okSchema = z.object({ ok: z.literal(true) });
async function read<T>(response: Response, schema: z.ZodType<T>): Promise<T> {
  const result = z.json().parse(await response.json());
  if (!response.ok) {
    throw new Error(
      errorSchema.safeParse(result).data?.error ??
        "Something went wrong. Please try again.",
    );
  }
  return schema.parse(result);
}
export function DataTest({ unlocked }: { unlocked: boolean }) {
  const [access, setAccess] = useState(unlocked);
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<"jev" | "keyword">("jev");
  const [collector, setCollector] = useState("");
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<SearchResult>();
  const [selected, setSelected] = useState("");
  const [detail, setDetail] = useState<PersonDetail>();
  const [detailError, setDetailError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!access) {
      return;
    }
    const controller = new AbortController();
    setPending(true);
    setError("");
    setResult(undefined);
    const params = new URLSearchParams({
      q: query,
      collector,
      page: String(page),
    });
    const init = { signal: controller.signal, cache: "no-store" } as const;
    (mode === "jev" && query
      ? fetch("/datatest/api/search", {
          ...init,
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query, collector, page }),
        })
      : fetch(`/datatest/api/people?${params}`, init)
    )
      .then((response) => {
        if (response.status === 401) {
          setAccess(false);
          setResult(undefined);
          setDetail(undefined);
        }
        return read(response, SearchResultSchema);
      })
      .then(setResult)
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(
            cause instanceof Error ? cause.message : "Could not load data.",
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setPending(false);
        }
      });
    return () => controller.abort();
  }, [access, query, collector, page, revision, mode]);
  useEffect(() => {
    setDetail(undefined);
    setDetailError("");
    if (!selected || !access) {
      return;
    }
    const controller = new AbortController();
    fetch(`/datatest/api/people/${encodeURIComponent(selected)}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then((response) => {
        if (response.status === 401) {
          setAccess(false);
          setResult(undefined);
        }
        return read(response, PersonDetailSchema);
      })
      .then(setDetail)
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setDetailError(
            cause instanceof Error ? cause.message : "Could not load record.",
          );
        }
      });
    return () => controller.abort();
  }, [selected, access, revision]);
  useEffect(() => {
    if (selected) {
      heading.current?.focus();
    }
  }, [selected]);
  async function login(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      await read(
        await fetch("/datatest/api/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password }),
        }),
        okSchema,
      );
      setPassword("");
      setAccess(true);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not unlock the dataset.",
      );
    } finally {
      setPending(false);
    }
  }
  async function logout() {
    setPending(true);
    setError("");
    try {
      await read(
        await fetch("/datatest/api/session", { method: "DELETE" }),
        okSchema,
      );
      setAccess(false);
      setResult(undefined);
      setDetail(undefined);
      setSelected("");
      setDraft("");
      setQuery("");
    } catch {
      setError("Could not lock the session. Please try again.");
    } finally {
      setPending(false);
    }
  }
  function search(event: FormEvent) {
    event.preventDefault();
    setQuery(draft.trim());
    setPage(1);
    setSelected("");
    setRevision((value) => value + 1);
  }
  return (
    <div className={`bp-system ${styles["shell"]}`} data-material="workspace">
      <header className={styles["header"]}>
        <Link href="/" className={styles["brand"]}>
          <img src="/favicon.svg" alt="" width="30" height="30" />
          Buffalo Projects
        </Link>
        <span className={styles["headerLabel"]}>Community Commons</span>
        {access && (
          <Button
            variant="ghost"
            onClick={() => {
              void logout();
            }}
            disabled={pending}
          >
            Lock session
          </Button>
        )}
      </header>
      {!access ? (
        <main className={styles["gate"]}>
          <h1>Explore the people data.</h1>
          <p>
            A private look at the regional records behind Community Commons.
          </p>
          <form
            onSubmit={(event) => {
              void login(event);
            }}
            className={styles["login"]}
          >
            <label htmlFor="commons-password">Password</label>
            <Input
              id="commons-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              maxLength={128}
            />
            <Button type="submit" status={pending ? "pending" : "idle"}>
              Open dataset
            </Button>
            {error && (
              <p role="alert" className={styles["error"]}>
                {error}
              </p>
            )}
          </form>
          <p className={styles["note"]}>
            Hosted privately. Access lasts eight hours.
          </p>
        </main>
      ) : (
        <main className={styles["main"]}>
          <div className={styles["title"]}>
            <div>
              <h1>People & evidence</h1>
              <p>
                Search regional ties. Open a record to see what the sources
                actually say.
              </p>
            </div>
            <span className={styles["private"]}>Private data test</span>
          </div>
          <form onSubmit={search} role="search" className={styles["search"]}>
            <div>
              <label htmlFor="commons-query">
                What kind of person are you looking for?
              </label>
              <Input
                id="commons-query"
                type="search"
                placeholder={
                  mode === "jev"
                    ? "Find robotics researchers with Buffalo ties"
                    : "Name, organization, topic or place"
                }
                value={draft}
                maxLength={200}
                onChange={(event) => setDraft(event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="commons-source">Collection source</label>
              <Select.Root
                value={collector || ALL_SOURCES}
                items={sourceItems}
                onValueChange={(value) => {
                  setCollector(!value || value === ALL_SOURCES ? "" : value);
                  setPage(1);
                  setSelected("");
                }}
              >
                <Select.Trigger id="commons-source">
                  <Select.Value />
                </Select.Trigger>
                <Select.Portal>
                  <Select.Positioner>
                    <Select.Popup>
                      {Object.entries(sourceItems).map(([value, name]) => (
                        <Select.Item key={value} value={value}>
                          {name}
                        </Select.Item>
                      ))}
                    </Select.Popup>
                  </Select.Positioner>
                </Select.Portal>
              </Select.Root>
            </div>
            <Button type="submit" status={pending ? "pending" : "idle"}>
              Search people
            </Button>
          </form>
          <fieldset className={styles["methods"]}>
            <legend>Search method</legend>
            <SegmentedControl
              label="Search method"
              options={searchMethods}
              value={mode}
              onValueChange={(value) => {
                setMode(value);
                setPage(1);
                setSelected("");
              }}
            />
            <p>
              {mode === "jev"
                ? "Typesafe JEV checks source evidence against your request. It reviews up to 40 retrieved candidates."
                : "Matches every search term in the stored evidence."}
            </p>
          </fieldset>
          {error && (
            <div role="alert" className={styles["error"]}>
              {error}{" "}
              <Button
                variant="link"
                size="sm"
                onClick={() => setRevision((value) => value + 1)}
              >
                Retry
              </Button>
            </div>
          )}
          <div className={styles["context"]}>
            <p>
              Records include Buffalo, WNY and Rochester / Finger Lakes. A
              historical affiliation does not establish where someone lives now.
            </p>
            {result && (
              <span>
                {result.snapshot.counts["profiles"]?.toLocaleString()} source
                records ·{" "}
                {result.snapshot.counts["observations"]?.toLocaleString()}{" "}
                observations
              </span>
            )}
          </div>
          {result?.ranking && (
            <p className={styles["ranking"]} role="status">
              JEV assessed {result.ranking.reviewed} of{" "}
              {result.ranking.candidateCount.toLocaleString()} candidates
              retrieved by search terms. These are model assessments, not
              verified facts.
              {result.ranking.cached
                ? " Reused this snapshot’s assessment."
                : ""}
            </p>
          )}
          <div
            className={`${styles["workspace"]} ${selected ? styles["hasSelection"] : ""}`}
          >
            <section
              className={styles["results"]}
              aria-label="People results"
              aria-busy={pending}
            >
              <div className={styles["listHeader"]}>
                <h2 aria-live="polite">
                  {pending
                    ? mode === "jev" && query
                      ? "JEV is reviewing evidence…"
                      : "Searching…"
                    : result
                      ? `${result.total.toLocaleString()} ${result.ranking ? "assessed candidates" : "matching records"}`
                      : error
                        ? "Search unavailable"
                        : "Loading dataset…"}
                </h2>
                {query && <span>“{query}”</span>}
              </div>
              {!pending && result?.total === 0 && (
                <div className={styles["empty"]}>
                  <h3>No records match.</h3>
                  <p>Try fewer words or choose all sources.</p>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setQuery("");
                      setDraft("");
                      setCollector("");
                      setPage(1);
                    }}
                  >
                    Clear search
                  </Button>
                </div>
              )}
              {result?.people.map((person) => (
                <Button
                  key={person.id}
                  variant="ghost"
                  size="content"
                  className={`${styles["person"]} ${selected === person.id ? styles["selected"] : ""}`}
                  onClick={() => setSelected(person.id)}
                  aria-pressed={selected === person.id}
                >
                  <span className={styles["personTop"]}>
                    <strong>{person.name || "Unnamed source record"}</strong>
                    <span>{label(person.collector)}</span>
                  </span>
                  <span className={styles["personOrg"]}>
                    {[person.role, person.organization]
                      .filter(Boolean)
                      .join(" · ") || "Organization not recorded"}
                  </span>
                  <span className={styles["personMeta"]}>
                    {person.evidence_date
                      ? `Evidence: ${person.evidence_date}`
                      : "Evidence date not recorded"}
                    {person.claimCount > 0
                      ? ` · ${person.claimCount} enriched claims`
                      : ""}
                  </span>
                  {person.assessment && (
                    <span className={styles["assessment"]}>
                      JEV:{" "}
                      {person.assessment.confidence < 0.7 ||
                      (person.assessment.field === "none" &&
                        person.assessment.relevance !== "insufficient")
                        ? "Review needed"
                        : person.assessment.relevance === "strong"
                          ? "Strong match"
                          : person.assessment.relevance === "partial"
                            ? "Partial match"
                            : "Insufficient evidence"}{" "}
                      · {Math.round(person.assessment.confidence * 100)}% model
                      confidence
                      {person.assessment.excerpt && (
                        <span>
                          Evidence in {label(person.assessment.field)}: “
                          {person.assessment.excerpt}”
                        </span>
                      )}
                    </span>
                  )}
                  {person.matchedFields.length > 0 && (
                    <span className={styles["match"]}>
                      Matched: {person.matchedFields.map(label).join(", ")}
                    </span>
                  )}
                </Button>
              ))}
              {result && result.total > 0 && (
                <nav aria-label="Result pages" className={styles["pagination"]}>
                  <Button
                    variant="secondary"
                    disabled={pending || result.page === 1}
                    onClick={() => setPage(result.page - 1)}
                  >
                    Previous
                  </Button>
                  <span>
                    {result.page} / {Math.ceil(result.total / result.pageSize)}
                  </span>
                  <Button
                    variant="secondary"
                    disabled={
                      pending || result.page * result.pageSize >= result.total
                    }
                    onClick={() => setPage(result.page + 1)}
                  >
                    Next
                  </Button>
                </nav>
              )}
            </section>
            <section className={styles["detail"]} aria-label="Record evidence">
              {selected ? (
                <>
                  <Button
                    variant="link"
                    size="sm"
                    className={styles["back"]}
                    onClick={() => {
                      setSelected("");
                      setDetail(undefined);
                    }}
                  >
                    Back to results
                  </Button>
                  <h2 tabIndex={-1} ref={heading}>
                    {detail ? text(detail.record["name"]) : "Loading record…"}
                  </h2>
                  {detailError && (
                    <p role="alert" className={styles["error"]}>
                      {detailError}{" "}
                      <Button
                        variant="link"
                        size="sm"
                        onClick={() => setRevision((v) => v + 1)}
                      >
                        Retry
                      </Button>
                    </p>
                  )}
                  {detail && (
                    <>
                      <p className={styles["detailOrg"]}>
                        {text(detail.record["organization"]) ||
                          "Organization not recorded"}
                      </p>
                      <div className={styles["sources"]}>
                        <Source url={detail.record["profile_url"]}>
                          Original profile
                        </Source>
                        <Source url={detail.record["source_url"]}>
                          Collection source
                        </Source>
                      </div>
                      <h3>Regional evidence</h3>
                      <p>
                        {text(detail.record["regional_evidence"]) ||
                          "No regional evidence text was recorded."}
                      </p>
                      <dl className={styles["facts"]}>
                        {[
                          "role",
                          "location",
                          "regional_tie",
                          "evidence_date",
                          "observed_at",
                          "expertise",
                        ].map((key) => (
                          <div key={key}>
                            <dt>{label(key)}</dt>
                            <dd>
                              {text(detail.record[key]) || "Not recorded"}
                            </dd>
                          </div>
                        ))}
                      </dl>
                      <h3>
                        Enriched evidence <span>{detail.claims.length}</span>
                      </h3>
                      {detail.claims.length === 0 ? (
                        <p className={styles["note"]}>
                          No enrichment claims have been collected for this
                          record.
                        </p>
                      ) : (
                        detail.claims.map((claim, i) => (
                          <article key={i} className={styles["evidence"]}>
                            <strong>{label(claim.predicate)}</strong>
                            <p>{text(claim.value)}</p>
                            <div className={styles["evidenceMeta"]}>
                              <Source url={claim.url}>
                                {label(claim.provider)}
                              </Source>
                              <span>
                                Observed{" "}
                                {new Date(
                                  claim.observed * 1000,
                                ).toLocaleDateString()}
                              </span>
                            </div>
                          </article>
                        ))
                      )}
                      <h3>
                        Recorded relationships{" "}
                        <span>{detail.relationships.length}</span>
                      </h3>
                      <p className={styles["note"]}>
                        These describe source-backed affiliations, not personal
                        connections.
                      </p>
                      {detail.relationships.map((rel, i) => (
                        <article key={i} className={styles["evidence"]}>
                          <strong>
                            {text(rel["object_name"]) || "Related entity"}
                          </strong>
                          <p>
                            {label(text(rel["relation"]))}
                            {rel["evidence_date"]
                              ? ` · ${text(rel["evidence_date"])}`
                              : ""}
                          </p>
                          <p>{text(rel["evidence"])}</p>
                          <Source url={rel["source_url"]} />
                        </article>
                      ))}
                      <details className={styles["raw"]}>
                        <summary>
                          Original observations ({detail.observations.length})
                        </summary>
                        <pre>
                          {JSON.stringify(detail.observations, null, 2)}
                        </pre>
                      </details>
                      <details className={styles["raw"]}>
                        <summary>Full source record</summary>
                        <pre>{JSON.stringify(detail.record, null, 2)}</pre>
                      </details>
                      <p>
                        <a
                          href={`/datatest/api/people/${encodeURIComponent(detail.id)}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Open this record as JSON ↗
                        </a>
                      </p>
                    </>
                  )}
                </>
              ) : (
                <div className={styles["empty"]}>
                  <h2>Follow the evidence.</h2>
                  <p>
                    Select a person to inspect their regional ties, original
                    sources and enriched claims.
                  </p>
                  <p className={styles["note"]}>
                    Source records may refer to the same person. Identity
                    matches and current locations still need verification.
                  </p>
                </div>
              )}
            </section>
          </div>
          <footer className={styles["footer"]}>
            <a
              href="https://github.com/rhinehart514/community-commons"
              target="_blank"
              rel="noreferrer"
            >
              Community Commons · Open-source infrastructure ↗
            </a>
            <span>
              {result
                ? `Hosted snapshot · ${new Date(result.snapshot.createdAt).toLocaleDateString()}`
                : "Hosted in Buffalo Projects’ private storage"}
            </span>
          </footer>
        </main>
      )}
    </div>
  );
}
