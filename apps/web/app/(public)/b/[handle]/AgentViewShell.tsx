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
import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import { Badge, Button, Surface } from "@/components/ui-next";
import { cn } from "@/lib/utils";
import { withViewTransition } from "@/lib/viewTransitions";

/** Honors prefers-reduced-motion so the view swap doesn't crossfade. */
function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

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
      // Crossfade the record between its two representations — unless the
      // viewer prefers reduced motion, in which case swap instantly.
      if (prefersReducedMotion()) {
        switchView(next);
        return;
      }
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

  const reactId = useId();
  const panelId = `record-view-panel-${reactId}`;
  const humanTabId = `record-view-tab-human-${reactId}`;
  const agentTabId = `record-view-tab-agent-${reactId}`;
  const humanRef = useRef<HTMLButtonElement>(null);
  const agentRef = useRef<HTMLButtonElement>(null);

  // Roving arrow-key navigation across the two tabs (WAI-ARIA tabs pattern):
  // ArrowLeft/Right move and activate; the active tab is the only tab stop.
  const onTabKeyDown = useCallback(
    (e: KeyboardEvent<HTMLButtonElement>) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        const next: RecordView = view === "human" ? "agent" : "human";
        toggleTo(next);
        (next === "human" ? humanRef : agentRef).current?.focus();
      }
    },
    [view, toggleTo],
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-end gap-2.5">
        <span
          id={`record-view-label-${reactId}`}
          className="text-[11px] uppercase tracking-[0.1em] text-foreground-tertiary"
        >
          View
        </span>
        <div
          role="tablist"
          aria-label="Record representation"
          aria-labelledby={`record-view-label-${reactId}`}
          aria-orientation="horizontal"
          className="flex items-center rounded-full border border-border p-0.5"
        >
          <ViewTab
            ref={humanRef}
            id={humanTabId}
            controls={panelId}
            active={view === "human"}
            onActivate={() => toggleTo("human")}
            onKeyDown={onTabKeyDown}
          >
            Record
          </ViewTab>
          <ViewTab
            ref={agentRef}
            id={agentTabId}
            controls={panelId}
            active={view === "agent"}
            onActivate={() => toggleTo("agent")}
            onKeyDown={onTabKeyDown}
          >
            Agent view
          </ViewTab>
        </div>
      </div>

      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={view === "human" ? humanTabId : agentTabId}
        tabIndex={0}
        className="focus-visible:outline-hidden"
      >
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
    </div>
  );
}

interface ViewTabProps {
  active: boolean;
  onActivate: () => void;
  onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => void;
  children: ReactNode;
  id: string;
  controls: string;
}

const ViewTab = forwardRef<HTMLButtonElement, ViewTabProps>(function ViewTab(
  { active, onActivate, onKeyDown, children, id, controls },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      role="tab"
      id={id}
      aria-selected={active}
      aria-controls={controls}
      // Roving tabindex: only the active tab is in the tab order.
      tabIndex={active ? 0 : -1}
      onClick={onActivate}
      onKeyDown={onKeyDown}
      className={cn(
        // 44px touch target via h-11; visible rationed-blue focus ring.
        "inline-flex h-11 items-center rounded-full px-3.5 text-[12px] transition-colors duration-200 focus-blue motion-reduce:transition-none",
        active
          ? "bg-foreground/10 font-medium text-foreground"
          : // Inactive raised to -secondary so it passes APCA, not -tertiary.
            "text-foreground-secondary hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
});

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

      <div
        role="status"
        aria-live="polite"
        className="max-h-[32rem] overflow-auto px-5 py-5 sm:px-7"
      >
        {loading && (
          <p className="font-mono text-[12px] text-foreground-tertiary">
            Reading {jsonPath.split("?")[0]} …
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
