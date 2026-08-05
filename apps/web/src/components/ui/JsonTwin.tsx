/**
 * JsonTwin — a record's machine-readable twin, rendered as first-class branded
 * design instead of a raw curl dump.
 *
 * The agent-readable record is a product strength (PRIMITIVES.md §"Command &
 * machine surfaces": the JSON twin "presented readable and branded"). This is
 * the component that shows `/b/[handle]/json` on-brand — used by the landing's
 * agent-readable band, the record's "Agent view", and the /developers
 * reference. Pure presentational, no client runtime — safe in server components.
 *
 * Color is RATIONED so blue keeps its meaning (DESIGN.md: blue = live / done /
 * active / focus only): keys are neutral, JSON structure is muted, string values
 * read foreground, and the ONE success-blue accent is reserved for a reachable
 * endpoint path (a leading-slash value) — so the eye lands on the live interface,
 * never on syntax decoration. Deterministic, no highlighter library.
 */

import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

// Colorizes the segment after a key: a reachable endpoint path (a leading-slash
// string) gets the rationed success accent; other strings stay foreground;
// structure (braces, commas) stays muted.
function JsonValue({ rest }: { rest: string }): ReactNode {
  const parts = rest.split(/("(?:[^"\\]|\\.)*")/g);
  return parts.map((part, i) => {
    if (!part.startsWith('"')) {
      return (
        <span key={i} className="text-muted-foreground">
          {part}
        </span>
      );
    }
    const isEndpoint = /^"\/\S*"$/.test(part);
    return (
      <span key={i} className={isEndpoint ? "text-success" : "text-foreground"}>
        {part}
      </span>
    );
  });
}

// One line of pretty-printed JSON: key neutral (foreground-secondary), the colon
// and punctuation muted, the value colorized by JsonValue.
function JsonLine({ line }: { line: string }) {
  const match = line.match(/^(\s*)(?:("(?:[^"\\]|\\.)*")(\s*:\s*))?(.*)$/);
  if (!match) {
    return <span className="block text-muted-foreground">{line}</span>;
  }
  const [, indent, key, colon, rest] = match;
  return (
    <span className="block">
      {indent}
      {key ? <span className="text-foreground-secondary">{key}</span> : null}
      {colon ? <span className="text-muted-foreground">{colon}</span> : null}
      <JsonValue rest={rest ?? ""} />
    </span>
  );
}

export interface JsonTwinProps {
  /** The object to render as its machine-readable JSON twin (pretty-printed). */
  data: unknown;
  /**
   * Endpoint path shown in the window-chrome header (e.g. "/b/handle/json").
   * Rendered mono + muted — it is the chrome label, not the live blue accent.
   */
  endpoint?: string;
  /** Show the window chrome (three dots + endpoint label). Default true. */
  frame?: boolean;
  className?: string;
}

export function JsonTwin({
  data,
  endpoint,
  frame = true,
  className,
}: JsonTwinProps) {
  const lines = JSON.stringify(data, null, 2).split("\n");
  return (
    <div
      className={cn(
        "overflow-hidden rounded-card border border-border bg-card shadow-card",
        className,
      )}
    >
      {frame ? (
        <div className="flex items-center gap-2 border-b border-border px-4 py-2.5">
          <span className="size-2.5 rounded-full bg-muted" />
          <span className="size-2.5 rounded-full bg-muted" />
          <span className="size-2.5 rounded-full bg-muted" />
          {endpoint ? (
            <span className="ml-2 font-mono text-[11px] text-muted-foreground">
              {endpoint}
            </span>
          ) : null}
        </div>
      ) : null}
      <pre className="overflow-x-auto px-4 py-4 font-mono text-[12px] leading-relaxed">
        <code>
          {lines.map((line, i) => (
            <JsonLine key={i} line={line} />
          ))}
        </code>
      </pre>
    </div>
  );
}
