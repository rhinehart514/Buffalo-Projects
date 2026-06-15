"use client";

import { m, useReducedMotion } from "framer-motion";
import {
  type FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { enter } from "@/lib/animations";

import { Button, Input, Skeleton, Surface } from "@/components/ui-next";

// The real builder we probe on mount. If their record has real content it
// renders as live; until then the labeled example below is shown so the page
// teaches a full structure instead of an empty one. Publishing one project
// flips the default to the real twin with no code change.
const FEATURED_HANDLE = "jacobrhinehart";

// A clearly-labeled schema specimen — not a real builder. Shown only as a
// fallback so the shape is legible before a rich real record exists. Mirrors
// the live document's key order (see b/[handle]/json/route.ts).
const EXAMPLE = {
  schemaVersion: "2026-06-01",
  url: "https://buffaloprojects.com/b/example-builder",
  profile: {
    handle: "example-builder",
    name: "Example Builder",
    oneLiner: "Hardware + firmware, shipping in Buffalo",
    track: "builder",
    tags: ["embedded", "rust", "pcb"],
    links: {
      html: "https://buffaloprojects.com/b/example-builder",
      json: "https://buffaloprojects.com/b/example-builder/json",
    },
  },
  agentBrief: {
    summary:
      "Embedded builder with two shipped projects and steady recent activity; strongest evidence is a soil-sensor mesh with field photos and a mentor vouch.",
    strongestWork: "soil-sensor-mesh",
    recentVelocity: "4 work entries in the last 14 days",
    trustSummary: "GitHub-sourced commits, 1 mentor vouch, 6 evidence links",
    suggestedNextQuestions: [
      "What did the sensor mesh measure in the field?",
      "Which parts of the firmware are original vs. library?",
    ],
    caveats: ["No formal employment history attached."],
  },
  trustGraph: {
    claimedByBuilder: 5,
    sourcedFromGithub: 38,
    loggedByMcp: 7,
    loggedByCli: 3,
    vouchedByPerson: 1,
    visibleEvidenceLinks: 6,
    hiddenProjectCount: 1,
  },
  interfaces: {
    publicJson: {
      url: "https://buffaloprojects.com/b/example-builder/json",
      description: "Public or token-visible builder record.",
    },
    builderMcp: {
      transport: "stdio",
      package: "buffalo-projects-mcp",
      requiresBuilderToken: true,
    },
    llms: "https://buffaloprojects.com/llms.txt",
    developerDocs: "https://buffaloprojects.com/developers",
  },
  github: {
    username: "example-builder",
    repoCount: 11,
    languages: ["Rust", "C", "Python"],
    recentCommits: 38,
  },
  projects: [
    {
      slug: "soil-sensor-mesh",
      title: "Soil-sensor mesh",
      stage: "shipped",
      skills: ["rust", "lora", "pcb"],
      evidenceCount: 4,
      vouchCount: 1,
    },
    {
      slug: "bus-eta-display",
      title: "E-ink bus ETA display",
      stage: "active",
      skills: ["embedded-c", "esp32"],
      evidenceCount: 2,
      vouchCount: 0,
    },
  ],
  workLog: [
    {
      title: "Flashed v0.3 firmware to all 6 field nodes",
      source: "cli",
      occurredAt: "2026-06-09",
    },
    {
      title: "Added watchdog reset after LoRa timeout",
      source: "github_commit",
      occurredAt: "2026-06-05",
    },
  ],
};

const EXAMPLE_JSON = JSON.stringify(EXAMPLE, null, 2);

// A real twin is worth showing live only when it carries actual work.
function hasRealContent(data: {
  projects?: unknown[];
  workLog?: unknown[];
}): boolean {
  return (data.projects?.length ?? 0) > 0 || (data.workLog?.length ?? 0) > 0;
}

// Top-level keys worth teaching. Maps raw JSON to plain meaning so a reader
// understands the record without parsing every field. Order matches the
// document's own order (see app/(public)/b/[handle]/json/route.ts).
const LEGEND: { key: string; meaning: string }[] = [
  {
    key: "profile",
    meaning: "Who they are — handle, track, links. The stable identity.",
  },
  {
    key: "agentBrief",
    meaning:
      "The part your model reads first: strongest work, recent velocity, what to ask next.",
  },
  {
    key: "trustGraph",
    meaning:
      "Where each claim came from — GitHub, MCP, CLI, vouches. Counted, not asserted.",
  },
  {
    key: "interfaces",
    meaning:
      "How to go deeper: the builder-authorized MCP write path and docs.",
  },
];

type State =
  | { status: "example" }
  | { status: "loading" }
  | { status: "error"; code: number | null }
  | { status: "live"; json: string };

/** Escape, then wrap JSON tokens for two-tone highlighting. Input is always
 * the output of JSON.stringify, so the grammar is known and safe. */
function highlight(json: string): string {
  const escaped = json
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return escaped.replace(
    /("(?:\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)/g,
    (match) => {
      let cls = "twin-val"; // numbers, booleans, null
      if (/^"/.test(match)) {
        cls = /:$/.test(match) ? "twin-key" : "twin-str";
      }
      return `<span class="${cls}">${match}</span>`;
    },
  );
}

export function LiveTwin() {
  const reduce = useReducedMotion() ?? false;
  const enterVariants = enter.resolve(reduce);
  const [handle, setHandle] = useState(FEATURED_HANDLE);
  const [state, setState] = useState<State>({ status: "example" });
  const [path, setPath] = useState("/b/example-builder/json");
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Silent probe of the featured builder on mount. Only promotes to a live
  // render when the real record actually carries work — otherwise the labeled
  // example stays. Publishing project #1 makes this page go live for real.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(`/b/${FEATURED_HANDLE}/json`, {
          headers: { Accept: "application/json" },
        });
        if (cancelled || !res.ok) {
          return;
        }
        const data = (await res.json()) as {
          projects?: unknown[];
          workLog?: unknown[];
        };
        if (cancelled || !hasRealContent(data)) {
          return;
        }
        setPath(`/b/${FEATURED_HANDLE}/json`);
        setState({ status: "live", json: JSON.stringify(data, null, 2) });
      } catch {
        /* keep the example */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const runFetch = useCallback(async (raw: string) => {
    const next = raw.trim().replace(/^@/, "");
    if (!next) {
      return;
    }
    const p = `/b/${encodeURIComponent(next)}/json`;
    setPath(p);
    setState({ status: "loading" });
    try {
      const res = await fetch(p, { headers: { Accept: "application/json" } });
      if (!res.ok) {
        setState({ status: "error", code: res.status });
        return;
      }
      const data = (await res.json()) as unknown;
      setState({ status: "live", json: JSON.stringify(data, null, 2) });
    } catch {
      setState({ status: "error", code: null });
    }
  }, []);

  const submit = useCallback(
    (e: FormEvent) => {
      e.preventDefault();
      void runFetch(handle);
    },
    [handle, runFetch],
  );

  const shownJson =
    state.status === "live"
      ? state.json
      : state.status === "example"
        ? EXAMPLE_JSON
        : null;

  const copy = useCallback(() => {
    if (!shownJson) {
      return;
    }
    void navigator.clipboard?.writeText(shownJson);
    setCopied(true);
    if (copyTimer.current) {
      clearTimeout(copyTimer.current);
    }
    copyTimer.current = setTimeout(() => setCopied(false), 1600);
  }, [shownJson]);

  useEffect(
    () => () => {
      if (copyTimer.current) {
        clearTimeout(copyTimer.current);
      }
    },
    [],
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Toolbar: query a real handle, see the resolved endpoint */}
      <form
        onSubmit={submit}
        className="flex flex-wrap items-end gap-3"
        aria-label="Fetch a builder's JSON twin"
      >
        <label className="flex flex-col gap-1.5">
          <span className="eyebrow-mono">Handle</span>
          <div className="flex items-center gap-2">
            <span
              aria-hidden
              className="font-mono text-[13px] text-foreground-tertiary"
            >
              /b/
            </span>
            <Input
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              className="w-[180px] font-mono text-[13px]"
              aria-label="Builder handle"
            />
            <span
              aria-hidden
              className="font-mono text-[13px] text-foreground-tertiary"
            >
              /json
            </span>
          </div>
        </label>
        <Button type="submit" variant="secondary" size="md">
          Fetch
        </Button>
      </form>

      <Surface
        variant="panel"
        radius="lg"
        padding="none"
        className="overflow-hidden"
      >
        {/* Panel header — endpoint + live marker + copy */}
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="font-mono text-[12px] text-foreground-tertiary">
              GET
            </span>
            <span className="truncate font-mono text-[12px] text-foreground-secondary">
              {path}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            {state.status === "live" ? (
              <span className="flex items-center gap-1.5 text-[11px] text-foreground-tertiary">
                <span
                  aria-hidden
                  className="size-1.5 rounded-full bg-success"
                />
                200 · live
              </span>
            ) : state.status === "example" ? (
              <span className="rounded-badge border border-border px-1.5 py-0.5 text-[10px] uppercase tracking-[0.12em] text-foreground-tertiary">
                Example
              </span>
            ) : null}
            <button
              type="button"
              onClick={copy}
              disabled={!shownJson}
              className="rounded-control px-2 py-1 text-[12px] text-foreground-secondary transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40"
            >
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="max-h-[460px] overflow-auto px-4 py-3.5">
          {state.status === "loading" ? (
            <div className="flex flex-col gap-2">
              {Array.from({ length: 10 }).map((_, i) => (
                <Skeleton
                  key={i}
                  className="h-3.5"
                  style={{
                    width: `${[64, 82, 47, 71, 38, 76, 55, 88, 43, 69][i]}%`,
                  }}
                />
              ))}
            </div>
          ) : state.status === "error" ? (
            <p className="py-6 text-center text-[13.5px] leading-[1.6] text-foreground-secondary">
              {state.code === 404 ? (
                <>
                  No public record at{" "}
                  <code className="font-mono text-foreground">{path}</code>. A
                  private or unregistered handle returns 404 — that&rsquo;s the
                  gate working, not an error.
                </>
              ) : (
                <>Couldn&rsquo;t reach the record right now. Try again.</>
              )}
            </p>
          ) : shownJson ? (
            <m.pre
              // The resolved record arrives once (skeleton → live/example). Key
              // on the document so a fresh fetch re-runs the enter; a neutral
              // settle — this is a read the visitor triggered, not an away-write.
              key={path}
              variants={enterVariants}
              initial="initial"
              animate="animate"
              className="twin-code font-mono text-[12px] leading-[1.6] text-foreground-secondary"
            >
              <code
                dangerouslySetInnerHTML={{ __html: highlight(shownJson) }}
              />
            </m.pre>
          ) : null}
        </div>
      </Surface>

      {state.status === "example" ? (
        <p className="text-[12.5px] leading-[1.55] text-foreground-tertiary">
          Example record — the exact shape your agent receives. Fetch a real
          handle above to see a live response.
        </p>
      ) : null}

      {/* Legend — map the raw keys to plain meaning */}
      <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
        {LEGEND.map((row) => (
          <div key={row.key} className="flex flex-col gap-1">
            <dt className="font-mono text-[12.5px] text-foreground">
              {row.key}
            </dt>
            <dd className="text-[13px] leading-[1.5] text-foreground-secondary">
              {row.meaning}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
