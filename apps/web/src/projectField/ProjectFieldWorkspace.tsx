"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

import {
  parseProjectFieldResponse,
  type FieldCandidate,
  type FieldChange,
  type FieldMatch,
  type JsonValue,
  type ProjectFieldResponse,
} from "./projectFieldResponse";
import styles from "./ProjectFieldWorkspace.module.css";

import { BuffaloProjectsMark } from "@/components/public/BuffaloProjectsMark";

type RequestState =
  | { readonly kind: "idle" }
  | { readonly kind: "loading" }
  | { readonly kind: "error" }
  | { readonly kind: "success"; readonly result: ProjectFieldResponse };

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

function observedDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? value : dateFormatter.format(date);
}

function SourceReferences({
  candidate,
  sourceIds,
}: {
  candidate: FieldCandidate;
  sourceIds: readonly string[];
}) {
  const allowed = new Set(sourceIds);
  const references = candidate.evidence.filter((item) =>
    allowed.has(item.sourceId),
  );
  if (references.length === 0) {
    return null;
  }
  return (
    <ul className={styles["sources"]} aria-label="Evidence sources">
      {references.map((item) => (
        <li key={`${item.sourceId}:${item.observedAt}`}>
          {candidate.source?.id === item.sourceId && candidate.source.url ? (
            <a href={candidate.source.url} target="_blank" rel="noreferrer">
              {candidate.source.name}
            </a>
          ) : (
            <span>
              {candidate.source?.id === item.sourceId
                ? candidate.source.name
                : item.sourceId}
            </span>
          )}
          <time dateTime={item.observedAt}>
            {observedDate(item.observedAt)}
          </time>
        </li>
      ))}
    </ul>
  );
}

function EmptyField() {
  return (
    <section className={styles["emptyState"]} aria-labelledby="empty-title">
      <span className={styles["emptyGlyph"]} aria-hidden="true">
        ◌
      </span>
      <div>
        <h2 id="empty-title">No supported matches yet</h2>
        <p>
          The current sources did not support a useful match for this intent.
          Add a concrete need, place, constraint, or kind of organization and
          try again.
        </p>
      </div>
    </section>
  );
}

function Moves({ result }: { result: ProjectFieldResponse }) {
  return (
    <section className={styles["moves"]} aria-labelledby="moves-title">
      <div className={styles["sectionHeading"]}>
        <div>
          <p>Strongest moves</p>
          <h2 id="moves-title">Where to look first</h2>
        </div>
        <span>Recommendations, not actions</span>
      </div>
      {result.moves.length === 0 ? (
        <div className={styles["partialState"]}>
          <strong>No supported next moves yet</strong>
          <p>
            There are relevant records below, but the available evidence does
            not support ordering a next move.
          </p>
        </div>
      ) : (
        <ol className={styles["moveList"]}>
          {result.moves.map((move) => (
            <li key={`${move.subject.id}:${move.rank}`}>
              <span className={styles["rank"]}>
                {String(move.rank).padStart(2, "0")}
              </span>
              <div className={styles["moveBody"]}>
                <div className={styles["eyebrow"]}>
                  <span>{move.subject.label}</span>
                  <span>{move.timing}</span>
                </div>
                <h3>{move.title}</h3>
                <p>{move.rationale}</p>
                {move.uncertainty === null ? null : (
                  <p className={styles["uncertainty"]}>
                    <strong>Uncertain:</strong> {move.uncertainty}
                  </p>
                )}
                <div className={styles["moveMeta"]}>
                  <span>{move.impact} impact</span>
                  <span>{move.effort} effort</span>
                  <span>{move.evidenceSourceIds.length} source reference</span>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function Changes({ changes }: { changes: readonly FieldChange[] }) {
  return (
    <section className={styles["changes"]} aria-labelledby="changes-title">
      <div className={styles["sectionHeading"]}>
        <div>
          <p>Meaningful changes</p>
          <h2 id="changes-title">What changed in the evidence</h2>
        </div>
      </div>
      {changes.length === 0 ? (
        <p className={styles["noChanges"]}>
          Change tracking needs another comparable source observation.
        </p>
      ) : (
        <ul className={styles["changeList"]}>
          {changes.map((item) => (
            <li key={item.change.id}>
              <div>
                <strong>{item.change.summary}</strong>
                <span>{item.subject.label}</span>
              </div>
              <p>{item.whyItMatters}</p>
              <time dateTime={item.change.observedAt}>
                Observed {observedDate(item.change.observedAt)}
              </time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Matches({
  matches,
  onInspect,
}: {
  matches: readonly FieldMatch[];
  onInspect: (id: string, trigger: HTMLButtonElement) => void;
}) {
  return (
    <section className={styles["matches"]} aria-labelledby="matches-title">
      <div className={styles["sectionHeading"]}>
        <div>
          <p>Possible matches</p>
          <h2 id="matches-title">Relevant current records</h2>
        </div>
        <span>{matches.length} found</span>
      </div>
      <ul className={styles["matchList"]}>
        {matches.map((match) => (
          <li key={match.candidate.id}>
            <button
              type="button"
              onClick={(event) =>
                onInspect(match.candidate.id, event.currentTarget)
              }
              aria-label={`Inspect ${match.candidate.label}`}
            >
              <div className={styles["matchHeading"]}>
                <span>{match.candidate.recordType}</span>
                <span>{match.fit} fit</span>
              </div>
              <strong>{match.candidate.label}</strong>
              <p>{match.whyItMatters}</p>
              <span className={styles["inspectLabel"]}>Inspect evidence →</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Inspector({
  match,
  changes,
  onClose,
}: {
  match: FieldMatch;
  changes: readonly FieldChange[];
  onClose: () => void;
}) {
  const inspectorRef = useRef<HTMLElement>(null);
  const recentChanges = changes.filter(
    (item) => item.subject.id === match.candidate.id,
  );
  useEffect(() => {
    inspectorRef.current?.focus();
  }, []);
  return (
    <aside
      ref={inspectorRef}
      className={styles["inspector"]}
      aria-label={`${match.candidate.label} details`}
      tabIndex={-1}
    >
      <div className={styles["inspectorTop"]}>
        <div>
          <span>{match.candidate.recordType}</span>
          <h2>{match.candidate.label}</h2>
        </div>
        <button type="button" onClick={onClose} aria-label="Close details">
          ×
        </button>
      </div>
      <p className={styles["summary"]}>{match.candidate.summary}</p>
      <section>
        <h3>Why it may matter</h3>
        <p>{match.whyItMatters}</p>
      </section>
      {match.candidate.facts.length === 0 ? null : (
        <section>
          <h3>Source-backed facts</h3>
          <dl className={styles["facts"]}>
            {match.candidate.facts.map((fact) => (
              <div key={fact.id}>
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      {match.uncertainties.length === 0 ? null : (
        <section className={styles["uncertaintyPanel"]}>
          <h3>Still uncertain</h3>
          <ul>
            {match.uncertainties.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      )}
      {recentChanges.length === 0 ? null : (
        <section>
          <h3>Recent source-backed changes</h3>
          <ul className={styles["inspectorChanges"]}>
            {recentChanges.map((item) => (
              <li key={item.change.id}>{item.change.summary}</li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h3>Evidence</h3>
        <SourceReferences
          candidate={match.candidate}
          sourceIds={match.evidenceSourceIds}
        />
      </section>
      {match.candidate.detailPath === null ? null : (
        <a
          className={styles["detailLink"]}
          href={match.candidate.detailPath}
          aria-label="View source-backed details"
        >
          View source-backed details ↗
        </a>
      )}
    </aside>
  );
}

function BriefActions({ markdown }: { markdown: string }) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">(
    "idle",
  );

  async function copyBrief() {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  }

  return (
    <div className={styles["briefActions"]}>
      <button type="button" onClick={() => void copyBrief()}>
        Copy brief
      </button>
      <a
        href={`data:text/markdown;charset=utf-8,${encodeURIComponent(markdown)}`}
        download="buffalo-project-brief.md"
      >
        Download brief
      </a>
      {copyState === "idle" ? null : (
        <span role="status">
          {copyState === "copied" ? "Brief copied" : "Copy failed"}
        </span>
      )}
    </div>
  );
}

export function ProjectFieldWorkspace() {
  const [intent, setIntent] = useState("");
  const [submittedIntent, setSubmittedIntent] = useState("");
  const [request, setRequest] = useState<RequestState>({ kind: "idle" });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const inspectorTriggerRef = useRef<HTMLButtonElement | null>(null);

  function inspect(id: string, trigger: HTMLButtonElement) {
    inspectorTriggerRef.current = trigger;
    setSelectedId(id);
  }

  function closeInspector() {
    setSelectedId(null);
    window.requestAnimationFrame(() => inspectorTriggerRef.current?.focus());
  }

  async function buildField(nextIntent: string) {
    const normalizedIntent = nextIntent.trim();
    if (!normalizedIntent || request.kind === "loading") {
      return;
    }
    setSubmittedIntent(normalizedIntent);
    setSelectedId(null);
    setRequest({ kind: "loading" });
    try {
      const response = await fetch("/api/project-field", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ intent: normalizedIntent }),
      });
      if (!response.ok) {
        throw new Error("Grounded intelligence request failed");
      }
      // SAFETY: JSON.parse produces a JSON-shaped value; Zod validates every field before the UI uses it.
      const payload = JSON.parse(await response.text()) as JsonValue;
      const result = parseProjectFieldResponse(payload);
      setRequest({ kind: "success", result });
    } catch {
      setRequest({ kind: "error" });
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void buildField(intent);
  }

  const result = request.kind === "success" ? request.result : null;
  const selectedMatch =
    result?.matches.find((match) => match.candidate.id === selectedId) ?? null;
  const hasResults = result !== null && result.matches.length > 0;

  return (
    <div
      className={`${styles["workspace"]} ${result === null ? styles["start"] : styles["resolved"]}`}
    >
      {result === null ? null : (
        <a className={styles["skipLink"]} href="#field-results">
          Skip to results
        </a>
      )}
      <header className={styles["header"]}>
        <a href="/" className={styles["brand"]}>
          <BuffaloProjectsMark />
          <span>Buffalo Projects</span>
        </a>
        <a href="/" className={styles["exploreLink"]}>
          Explore Buffalo →
        </a>
      </header>

      <div className={styles["body"]}>
        <section className={styles["startPanel"]} aria-labelledby="field-title">
          <p className={styles["kicker"]}>Buffalo intelligence</p>
          <h1 id="field-title">
            {result === null
              ? "What are you trying to make happen?"
              : "Build from what matters now."}
          </h1>
          {result === null ? (
            <p className={styles["introduction"]}>
              Describe the work in your own words. Buffalo Projects will look
              for current, source-backed records that could materially move it
              forward.
            </p>
          ) : null}
          <form className={styles["composer"]} onSubmit={submit}>
            <label htmlFor="project-field-intent">
              What are you trying to make happen?
            </label>
            <textarea
              ref={composerRef}
              id="project-field-intent"
              value={intent}
              onChange={(event) => setIntent(event.target.value)}
              placeholder="I’m building…"
              maxLength={2_000}
              required
              disabled={request.kind === "loading"}
            />
            <div className={styles["composerFooter"]}>
              <span>
                Your intent stays ephemeral unless you choose otherwise.
              </span>
              <button type="submit" disabled={request.kind === "loading"}>
                {request.kind === "loading"
                  ? "Finding grounded matches"
                  : "Find what can move this forward"}
              </button>
            </div>
          </form>
          {request.kind === "loading" ? (
            <div className={styles["loading"]} role="status">
              <span aria-hidden="true" />
              <p>
                <strong>Checking current Buffalo sources</strong>
                Matching only what the available evidence can support.
              </p>
            </div>
          ) : null}
          {request.kind === "error" ? (
            <div className={styles["error"]} role="alert">
              <div>
                <strong>
                  We couldn’t build a grounded field from the current sources.
                </strong>
                <p>No result was saved. You can retry the same intent.</p>
              </div>
              <button
                type="button"
                onClick={() => void buildField(submittedIntent)}
              >
                Try again
              </button>
            </div>
          ) : null}
        </section>

        {result === null ? (
          <section className={styles["principles"]} aria-label="How this works">
            <span>01</span>
            <p>
              <strong>Grounded in current records</strong>
              Every match keeps its evidence and observed time attached.
            </p>
            <span>02</span>
            <p>
              <strong>Uncertainty stays visible</strong>A recommendation never
              becomes an action or claimed result.
            </p>
          </section>
        ) : (
          <div id="field-results" className={styles["resultShell"]}>
            <div className={styles["resultTop"]}>
              <div>
                <p className={styles["kicker"]}>Your working context</p>
                <h2>{result.contextSummary}</h2>
                <p>
                  Generated from current admitted records on{" "}
                  <time dateTime={result.generatedAt}>
                    {observedDate(result.generatedAt)}
                  </time>
                  . This is a temporary interpretation, not a saved Project.
                </p>
              </div>
              <div className={styles["resultActions"]}>
                <button
                  type="button"
                  onClick={() => {
                    setRequest({ kind: "idle" });
                    setSelectedId(null);
                    window.requestAnimationFrame(() =>
                      composerRef.current?.focus(),
                    );
                  }}
                >
                  Refine intent
                </button>
                {result.markdown === null ? null : (
                  <BriefActions markdown={result.markdown} />
                )}
              </div>
            </div>

            {!hasResults ? (
              <EmptyField />
            ) : (
              <div className={styles["resultGrid"]}>
                <div className={styles["resultContent"]}>
                  <Moves result={result} />
                  <Changes changes={result.changes} />
                  <Matches matches={result.matches} onInspect={inspect} />
                </div>
                {selectedMatch === null ? (
                  <aside className={styles["inspectorPlaceholder"]}>
                    <span aria-hidden="true">↗</span>
                    <strong>Inspect a grounded match</strong>
                    <p>
                      Open a record to see why it matters, what remains
                      uncertain, and which sources support it.
                    </p>
                  </aside>
                ) : (
                  <Inspector
                    match={selectedMatch}
                    changes={result.changes}
                    onClose={closeInspector}
                  />
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
