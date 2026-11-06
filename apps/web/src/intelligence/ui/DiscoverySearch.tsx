"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

import {
  discoverInputSchema,
  discoveryOutputSchema,
  kindSchema,
  type DiscoveryInput,
  type DiscoveryMatch,
  type DiscoveryOutput,
} from "../contracts";
import "./intelligence.css";

import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";

const kindItems = {
  "": "All connected kinds",
  ...Object.fromEntries(
    kindSchema.options
      .filter((value) =>
        ["job", "event", "ask", "exhibit", "output", "space"].includes(value),
      )
      .map((value) => [
        value,
        value === "ask"
          ? "Asks and offers"
          : `${value[0]?.toUpperCase()}${value.slice(1)}s`,
      ]),
  ),
};

export function EvidenceMatch({ match }: { match: DiscoveryMatch }) {
  const record = match.record;
  return (
    <article className="intel-result">
      <div className="intel-meta">
        <span>
          {record.kind.replaceAll("_", " ")}
          {record.organization ? ` · ${record.organization}` : ""}
        </span>
        <span>
          {record.startsOn ?? record.location ?? "Location not confirmed"}
        </span>
      </div>
      <h2>
        <a href={record.url}>{record.title}</a>
      </h2>
      <p className="intel-summary">
        {record.summary.slice(0, 380)}
        {record.summary.length > 380 ? "…" : ""}
      </p>
      <details>
        <summary>Evidence and limits</summary>
        <div className="intel-evidence">
          {match.why.map((reason) => (
            <p key={reason}>{reason}</p>
          ))}
          {match.gaps.map((gap) => (
            <p key={gap}>{gap}</p>
          ))}
          {record.evidence.map((evidence) => (
            <p key={`${evidence.sourceId}:${evidence.url}`}>
              <a href={evidence.url} rel="noreferrer">
                {evidence.name}
              </a>{" "}
              · {evidence.state} ·{" "}
              {evidence.observedAt
                ? `last checked ${evidence.observedAt.slice(0, 10)}`
                : "check date unknown"}
            </p>
          ))}
          <p>
            Ranking:{" "}
            {match.rankingMethod === "baseline"
              ? "Local text matching. Not a probability of success."
              : `${match.judgment.model}; inferred fit, not locally validated.`}
          </p>
          <p>
            No booking, introduction, application, or publication has been made.
          </p>
        </div>
      </details>
      <div className="intel-actions">
        <a href={record.url}>Inspect the record</a>
        <a href={`/intelligence/${record.id}`}>See related Buffalo records</a>
        {record.actionUrl && record.actionUrl !== record.url ? (
          <a href={record.actionUrl} rel="noreferrer">
            Continue at the source
          </a>
        ) : null}
      </div>
    </article>
  );
}
export async function searchBuffalo(
  input: DiscoveryInput,
  signal?: AbortSignal,
): Promise<DiscoveryOutput> {
  const response = await fetch("/api/intelligence/discover", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    signal,
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(
      response.status === 429
        ? "Too many searches. Try again shortly."
        : "Search is unavailable right now. Your request was not saved.",
    );
  }
  return discoveryOutputSchema.parse(await response.json());
}
export function DiscoverySearch({
  onSave,
  search = searchBuffalo,
}: {
  onSave?: (input: DiscoveryInput) => Promise<void>;
  search?: (
    input: DiscoveryInput,
    signal?: AbortSignal,
  ) => Promise<DiscoveryOutput>;
}) {
  const [request, setRequest] = useState("");
  const [kind, setKind] = useState("");
  const [location, setLocation] = useState("");
  const [result, setResult] = useState<DiscoveryOutput | null>(null);
  const [submitted, setSubmitted] = useState<DiscoveryInput | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const sequence = useRef(0);
  useEffect(
    () => () => {
      abort.current?.abort();
      sequence.current++;
    },
    [],
  );
  async function submit(event: FormEvent) {
    event.preventDefault();
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    const turn = ++sequence.current;
    setBusy(true);
    setError(null);
    setSaved(false);
    setResult(null);
    setSubmitted(null);
    try {
      const input = discoverInputSchema.parse({
        request,
        criteria: {
          kinds: kind ? [kind] : undefined,
          location: location.trim() || undefined,
        },
      });
      const output = await search(input, controller.signal);
      if (turn !== sequence.current) {
        return;
      }
      setResult(output);
      setSubmitted(input);
    } catch (cause) {
      if (turn === sequence.current && !controller.signal.aborted) {
        setError(
          cause instanceof Error
            ? cause.message
            : "Search failed. Please try again.",
        );
      }
    } finally {
      if (turn === sequence.current) {
        setBusy(false);
      }
    }
  }
  async function save() {
    if (!submitted || !onSave || saving) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(submitted);
      setSaved(true);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not save this intention",
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <section className="intel-search" aria-label="Discover Buffalo">
      <form
        onSubmit={(event) => {
          void submit(event);
        }}
      >
        <Field.Root className="intel-field">
          <Field.Label>What are you trying to make happen?</Field.Label>
          <Textarea
            value={request}
            onChange={(event) => setRequest(event.target.value)}
            minLength={2}
            maxLength={1000}
            required
            placeholder="I know CAD and want to help build something physical."
            rows={3}
          />
        </Field.Root>
        <div className="intel-controls">
          <Field.Root className="intel-field">
            <Field.Label nativeLabel={false}>Look for</Field.Label>
            <Select.Root
              value={kind}
              items={kindItems}
              onValueChange={(next) => setKind(next ?? "")}
            >
              <Select.Trigger>
                <Select.Value />
              </Select.Trigger>
              <Select.Portal>
                <Select.Positioner>
                  <Select.Popup>
                    {Object.entries(kindItems).map(([value, label]) => (
                      <Select.Item key={value} value={value}>
                        {label}
                      </Select.Item>
                    ))}
                  </Select.Popup>
                </Select.Positioner>
              </Select.Portal>
            </Select.Root>
          </Field.Root>
          <Field.Root className="intel-field">
            <Field.Label>Location in the source (optional)</Field.Label>
            <Input
              value={location}
              onChange={(event) => setLocation(event.target.value)}
              maxLength={120}
              placeholder="Buffalo"
            />
          </Field.Root>
          <Button type="submit" disabled={busy}>
            {busy ? "Searching…" : "Search Buffalo"}
          </Button>
        </div>
        <p className="intel-note">
          No account needed. Search is not saved. No model, partner, or
          organizer is contacted.
        </p>
      </form>
      {error ? (
        <p className="intel-error" role="alert">
          {error}
        </p>
      ) : null}
      {busy ? (
        <p role="status" aria-live="polite">
          Checking current public records and their evidence…
        </p>
      ) : null}
      {result ? (
        <div aria-live="polite">
          <div className="intel-result-heading">
            <p>
              {result.matches.length}{" "}
              {result.matches.length === 1 ? "match" : "matches"} for “
              {result.request}”
            </p>
            {onSave && submitted ? (
              <Button
                variant="outline"
                disabled={saving || saved}
                onClick={() => {
                  void save();
                }}
              >
                {saved
                  ? "Saved privately"
                  : saving
                    ? "Saving…"
                    : "Keep watching this"}
              </Button>
            ) : (
              <a href="/app/intelligence">Save a private intention</a>
            )}
          </div>
          {!result.matches.length ? (
            <div className="intel-empty">
              <h2>No supported matches in this search.</h2>
              <p>
                That is a coverage or matching gap, not proof that Buffalo has
                nothing useful. Try a concrete skill, subject, or activity.
              </p>
            </div>
          ) : (
            result.matches.map((match) => (
              <EvidenceMatch match={match} key={match.record.id} />
            ))
          )}
          <details className="intel-coverage">
            <summary>What was searched?</summary>
            <p>
              {result.counts.scanned} published records considered. Query time{" "}
              {result.queriedAt}; source check dates are shown separately.
            </p>
            <div className="intel-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Kind</th>
                    <th>Coverage</th>
                    <th>Records</th>
                    <th>Limit</th>
                  </tr>
                </thead>
                <tbody>
                  {result.coverage.map((item) => (
                    <tr key={item.kind}>
                      <th>{item.kind}</th>
                      <td>{item.status.replaceAll("_", " ")}</td>
                      <td>{item.count}</td>
                      <td>{item.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </div>
      ) : null}
    </section>
  );
}
