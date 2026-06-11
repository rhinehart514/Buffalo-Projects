"use client";

/**
 * AgentViewShell — the "view as agent" toggle on a public work record.
 *
 * The same record has two readers: people and AI agents. The human view is
 * the server-rendered record this shell wraps; the agent view is a designed
 * rendering of the machine-readable JSON twin (`/b/[handle]/json`) — the
 * exhaustive packet an agent actually receives. Swapping views runs through
 * a same-document view transition, so the record crossfades between its two
 * representations instead of hard-repainting.
 *
 * The twin is fetched lazily on first toggle; `?view=agent` deep-links into
 * the agent view so the representation itself is shareable.
 */

import { ExternalLink, Link2 } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { Badge, Button, Surface } from "@/components/ui-next";
import { cn } from "@/lib/utils";
import { withViewTransition } from "@/lib/viewTransitions";

type RecordView = "human" | "agent";

interface AgentViewShellProps {
  handle: string;
  token?: string;
  /** The server-rendered human record. */
  children: ReactNode;
}

export function AgentViewShell({
  handle,
  token,
  children,
}: AgentViewShellProps) {
  const [view, setView] = useState<RecordView>("human");
  const [twin, setTwin] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);

  const jsonPath = `/b/${handle}/json${
    token ? `?token=${encodeURIComponent(token)}` : ""
  }`;

  const fetchTwin = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const res = await fetch(jsonPath, {
        headers: { Accept: "application/json" },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data: unknown = await res.json();
      setTwin(JSON.stringify(data, null, 2));
    } catch (_err) {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [jsonPath]);

  const switchView = useCallback(
    (next: RecordView) => {
      setView((current) => {
        if (next === current) {
          return current;
        }
        return next;
      });
      if (next === "agent" && twin === null && !loading) {
        void fetchTwin();
      }
      const url = new URL(window.location.href);
      if (next === "agent") {
        url.searchParams.set("view", "agent");
      } else {
        url.searchParams.delete("view");
      }
      window.history.replaceState(null, "", url.toString());
    },
    [twin, loading, fetchTwin],
  );

  const toggleTo = useCallback(
    (next: RecordView) => {
      // Crossfade the record between its two representations.
      withViewTransition(() => switchView(next));
    },
    [switchView],
  );

  // Deep link: /b/[handle]?view=agent opens the record as an agent sees it.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("view") === "agent") {
      switchView("agent");
    }
    // Run once on mount; later changes go through the toggle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-end">
        <div
          role="group"
          aria-label="Record representation"
          className="flex items-center rounded-full border border-border p-0.5"
        >
          <ViewTab active={view === "human"} onClick={() => toggleTo("human")}>
            Record
          </ViewTab>
          <ViewTab active={view === "agent"} onClick={() => toggleTo("agent")}>
            Agent view
          </ViewTab>
        </div>
      </div>

      {view === "human" ? (
        children
      ) : (
        <AgentTwin
          handle={handle}
          jsonPath={jsonPath}
          twin={twin}
          loading={loading}
          failed={failed}
          onRetry={() => void fetchTwin()}
        />
      )}
    </div>
  );
}

function ViewTab({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-full px-3 py-1 text-[12px] transition-colors duration-200",
        active
          ? "bg-foreground/10 font-medium text-foreground"
          : "text-foreground-tertiary hover:text-foreground-secondary",
      )}
    >
      {children}
    </button>
  );
}

function AgentTwin({
  handle,
  jsonPath,
  twin,
  loading,
  failed,
  onRetry,
}: {
  handle: string;
  jsonPath: string;
  twin: string | null;
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
}) {
  const schemaVersion = twin ? extractSchemaVersion(twin) : null;

  const copyTwin = useCallback(async () => {
    if (!twin) {
      return;
    }
    try {
      await navigator.clipboard.writeText(twin);
      toast.success("Agent record copied");
    } catch (_err) {
      toast.error("Couldn't copy record");
    }
  }, [twin]);

  return (
    <Surface
      as="section"
      variant="raised"
      radius="lg"
      padding="none"
      className="overflow-hidden"
      aria-label={`Machine-readable record for ${handle}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-7">
        <div className="flex flex-wrap items-center gap-3">
          <p className="eyebrow">Agent view</p>
          <code className="font-mono text-[12px] text-foreground-secondary">
            GET {jsonPath.split("?")[0]}
          </code>
          {schemaVersion && (
            <Badge variant="secondary" appearance="ghost" size="sm">
              schema {schemaVersion}
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void copyTwin()}
            disabled={!twin}
            leftIcon={<Link2 aria-hidden />}
          >
            Copy JSON
          </Button>
          <Button asChild variant="secondary" size="sm">
            <a href={jsonPath} target="_blank" rel="noopener noreferrer">
              Raw
              <ExternalLink aria-hidden />
            </a>
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto px-5 py-5 sm:px-7">
        {loading && (
          <p className="font-mono text-[12px] text-foreground-tertiary">
            Fetching {jsonPath.split("?")[0]} …
          </p>
        )}
        {failed && !loading && (
          <div className="flex items-center gap-3">
            <p className="text-[13px] text-error">
              Couldn&apos;t load the machine-readable record.
            </p>
            <Button variant="secondary" size="sm" onClick={onRetry}>
              Retry
            </Button>
          </div>
        )}
        {twin && !loading && !failed && (
          <pre className="font-mono text-[12px] leading-[1.7]">
            {twin.split("\n").map((line, i) => (
              <JsonLine key={i} line={line} />
            ))}
          </pre>
        )}
      </div>
    </Surface>
  );
}

function extractSchemaVersion(twin: string): string | null {
  const match = twin.match(/"schemaVersion":\s*"([^"]+)"/);
  return match?.[1] ?? null;
}

/**
 * One line of pretty-printed JSON with quiet syntax tinting: keys recede to
 * secondary ink, values carry primary ink, structure sits in tertiary. No
 * neon syntax theme — this is telemetry, not a code editor.
 */
function JsonLine({ line }: { line: string }) {
  const match = line.match(/^(\s*)("(?:[^"\\]|\\.)*")(\s*:\s*)(.*)$/);
  if (!match) {
    return (
      <span className="block whitespace-pre text-foreground-tertiary">
        {line}
      </span>
    );
  }
  const [, indent, key, colon, rest] = match;
  return (
    <span className="block whitespace-pre">
      {indent}
      <span className="text-foreground-secondary">{key}</span>
      <span className="text-foreground-tertiary">{colon}</span>
      <span
        className={
          rest && rest.startsWith('"')
            ? "text-foreground"
            : "text-foreground/80"
        }
      >
        {rest}
      </span>
    </span>
  );
}
