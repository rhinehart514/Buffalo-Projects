"use client";

import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import { seedJoinPaste } from "@/lib/joinSeed";

/**
 * LandingWorkDemo — the film, made playable.
 *
 * Left: a Claude Code–style terminal where the builder's copilot calls the
 * Buffalo MCP tools. Right: the /b/ work page populating itself in sync. The
 * whole point of the product, shown instead of told: you talk to your copilot,
 * you don't touch a form, and the page keeps itself current.
 *
 * It loops a scripted showcase (RideMatch) as ambient motion. The moment the
 * visitor touches the input the loop pauses, and on submit the same page
 * rebuilds from THEIR words — the ElevenLabs/Hume "try it inline" pattern
 * applied to our mechanic.
 *
 * A/B FLAG: `playable` (prop → NEXT_PUBLIC_HERO_PLAYABLE → default on). When
 * off, it's the original passive looping film with no input. `?hero=passive`
 * / `?hero=playable` overrides at runtime for manual comparison.
 *
 * HONESTY GUARDRAILS — a marketing illustration, never a live write:
 *  - The visitor's run badges "Preview", not "Live". Nothing is saved.
 *  - Their panel renders ONLY what their words support (title, summary, tags,
 *    a detected category). Fabricated proof — evidence links, milestones,
 *    traction metrics — is gated behind `isExample`, so we never invent a repo,
 *    award, or number for them.
 *
 * Colors come only from semantic tokens: `success` is brand blue (live/done),
 * `warning` is amber (category tag), `ring` is the brand-blue focus accent. No
 * hardcoded hex — survives lint:colors. Under prefers-reduced-motion every run
 * renders its final state with no animation.
 */

const EASE = [0.16, 1, 0.3, 1] as const;

const HERO_PLAYABLE_DEFAULT = process.env["NEXT_PUBLIC_HERO_PLAYABLE"] !== "0";

const PROMPT_2 = "ship it to this week’s drop.";

interface Draft {
  isExample: boolean;
  prompt: string; // what the builder told their copilot
  handle: string; // /b/<handle>
  initials: string; // avatar monogram
  name: string; // identity name
  bio?: string; // identity bio line (showcase only)
  category: string; // amber eyebrow on the work card
  title: string;
  summary: string;
  tags: string[];
}

const EXAMPLE_DRAFT: Draft = {
  isExample: true,
  prompt:
    "I just shipped a ride-share matcher at the hackathon — add it to my Buffalo page.",
  handle: "zachbenson",
  initials: "ZB",
  name: "Zach Benson",
  bio: "CS @ UB. I build at hackathons and ship the weird ideas. Mostly real-time systems lately.",
  category: "Hackathon Project",
  title: "RideMatch",
  summary:
    "A live matching engine that pairs riders heading the same way in under 200 ms. Built solo at HackBuffalo ’26 in 36 hours.",
  tags: ["TypeScript", "WebSockets", "Redis", "Mapbox"],
};

// Prefilled examples the visitor can fire with one tap.
const EXAMPLES = [
  "RideMatch — a real-time ride-share matcher, <200ms pairing",
  "a Discord bot that schedules pickup soccer games",
  "Proteus — a research dashboard for protein folding, in Next.js",
];

// ── Parser ────────────────────────────────────────────────────────────────
// Turn a free-text "what I shipped" line into a Draft. Heuristic, not magic —
// honest enough for a preview that only echoes the visitor's own words.

// Leading lead-in / connector tokens stripped from the front before we look
// for the head noun ("I just shipped a …", "I've been working on a …").
const FRONT = new Set([
  "i",
  "im",
  "ive",
  "we",
  "weve",
  "just",
  "finally",
  "recently",
  "today",
  "tonight",
  "this",
  "week",
  "my",
  "our",
  "been",
  "working",
  "work",
  "also",
  "then",
  "so",
  "built",
  "build",
  "building",
  "shipped",
  "ship",
  "shipping",
  "made",
  "make",
  "making",
  "created",
  "create",
  "creating",
  "launched",
  "launch",
  "launching",
  "wrote",
  "write",
  "writing",
  "designed",
  "design",
  "developed",
  "develop",
  "developing",
  "hacked",
  "put",
  "together",
  "did",
  "prototyped",
  "prototype",
  "started",
  "finished",
  "released",
  "coded",
  "a",
  "an",
  "the",
  "on",
  "for",
  "to",
  "with",
  "of",
  "about",
  "in",
  "at",
  "by",
  "up",
]);

// Words that end the head noun phrase (a modifier/clause begins here).
const BOUNDARY = new Set([
  "that",
  "which",
  "who",
  "whom",
  "whose",
  "to",
  "for",
  "with",
  "using",
  "in",
  "on",
  "at",
  "of",
  "so",
  "and",
  "but",
  "because",
  "while",
  "where",
  "when",
  "after",
  "before",
  "from",
  "as",
  "plus",
]);

// Generic subject heads where the object after of/on/for/about is the real
// title ("research on protein folding" → "Protein Folding").
const RESCUE_HEADS = new Set([
  "research",
  "study",
  "analysis",
  "paper",
  "thesis",
  "writeup",
  "report",
  "deep",
]);
const OBJECT_PREPS = new Set(["of", "on", "for", "about"]);

// alias (matched as a whole word) → canonical tag label. Ordered so the most
// distinctive tokens win the 4-tag budget first.
const TAG_ALIASES: [string, string][] = [
  ["typescript", "TypeScript"],
  ["ts", "TypeScript"],
  ["javascript", "JavaScript"],
  ["js", "JavaScript"],
  ["python", "Python"],
  ["py", "Python"],
  ["react native", "React Native"],
  ["react", "React"],
  ["next.js", "Next.js"],
  ["nextjs", "Next.js"],
  ["node.js", "Node"],
  ["nodejs", "Node"],
  ["node", "Node"],
  ["rust", "Rust"],
  ["golang", "Go"],
  ["go", "Go"],
  ["swiftui", "SwiftUI"],
  ["swift", "Swift"],
  ["kotlin", "Kotlin"],
  ["postgresql", "Postgres"],
  ["postgres", "Postgres"],
  ["psql", "Postgres"],
  ["redis", "Redis"],
  ["sql", "SQL"],
  ["kubernetes", "Kubernetes"],
  ["k8s", "Kubernetes"],
  ["docker", "Docker"],
  ["websockets", "WebSockets"],
  ["websocket", "WebSockets"],
  ["ios", "iOS"],
  ["android", "Android"],
  ["figma", "Figma"],
  ["tailwind", "Tailwind"],
  ["supabase", "Supabase"],
  ["firebase", "Firebase"],
  ["llms", "LLM"],
  ["llm", "LLM"],
  ["rag", "RAG"],
  ["ai", "AI"],
  ["ml", "ML"],
  ["solidity", "Solidity"],
  ["unity", "Unity"],
  ["arduino", "Arduino"],
  ["mapbox", "Mapbox"],
  ["three.js", "Three.js"],
  ["webgl", "WebGL"],
];

// (regex, category) — first match wins; default is the neutral "Your project".
const CATEGORY_RULES: [RegExp, string][] = [
  [/hackathon|hackbuffalo|\bhack\b/i, "Hackathon Project"],
  [/research|thesis|\bpaper\b|\bstudy\b/i, "Research"],
  [/open[- ]?source|\boss\b/i, "Open Source"],
  [/\bgame\b|game ?jam/i, "Game"],
  [/startup|founded|co-?founded|\bmvp\b/i, "Startup"],
  [/\bdesign\b|\bui\b|\bux\b/i, "Design"],
];

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const norm = (w: string): string => w.toLowerCase().replace(/[^a-z0-9]/g, "");

function stripPunctEnds(s: string): string {
  return s.replace(/^[^a-z0-9(<"']+/i, "").replace(/[.,!?;:]+$/g, "");
}

function clamp(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s;
}

function titleCase(s: string): string {
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

// Derive a short project title from a free-text "what I shipped" line:
// CamelCase product name → head noun phrase → object rescue for generic heads.
function deriveNounPhrase(input: string): string {
  const toks = input
    .replace(/[.?!,]+$/, "")
    .split(/\s+/)
    .filter(Boolean);

  const camel = toks.find((w) =>
    /^[A-Za-z][a-z0-9]*[A-Z]/.test(stripPunctEnds(w)),
  );
  if (camel) {
    return clamp(stripPunctEnds(camel), 42);
  }

  let i = 0;
  while (i < toks.length && FRONT.has(norm(toks[i]!))) {
    i++;
  }
  const rest = toks.slice(i);
  if (!rest.length) {
    return titleCase(clamp(toks.slice(0, 4).join(" ") || "Your project", 42));
  }

  const phrase: string[] = [];
  let boundaryAt = -1;
  for (let j = 0; j < rest.length; j++) {
    if (BOUNDARY.has(norm(rest[j]!))) {
      boundaryAt = j;
      break;
    }
    phrase.push(stripPunctEnds(rest[j]!));
    if (phrase.length >= 5) {
      break;
    }
  }

  // "research on protein folding" → "Protein Folding".
  if (
    phrase.length <= 2 &&
    boundaryAt >= 0 &&
    OBJECT_PREPS.has(norm(rest[boundaryAt]!)) &&
    phrase.every((w) => RESCUE_HEADS.has(norm(w)))
  ) {
    const obj: string[] = [];
    for (let j = boundaryAt + 1; j < rest.length; j++) {
      if (FRONT.has(norm(rest[j]!)) && obj.length === 0) {
        continue;
      }
      if (BOUNDARY.has(norm(rest[j]!))) {
        break;
      }
      obj.push(stripPunctEnds(rest[j]!));
      if (obj.length >= 4) {
        break;
      }
    }
    if (obj.length) {
      return titleCase(clamp(obj.join(" "), 42));
    }
  }

  let p = phrase.join(" ").trim();
  if (p.length < 2) {
    p = rest.slice(0, 4).map(stripPunctEnds).join(" ");
  }
  return titleCase(clamp(p || "Your project", 42));
}

function detectTags(input: string): string[] {
  const text = ` ${input.toLowerCase()} `;
  const out: string[] = [];
  for (const [alias, canon] of TAG_ALIASES) {
    if (out.includes(canon)) {
      continue;
    }
    const re = new RegExp(
      `(^|[^a-z0-9.+#])${escapeRe(alias)}([^a-z0-9.+#]|$)`,
      "i",
    );
    if (re.test(text)) {
      out.push(canon);
    }
    if (out.length >= 4) {
      break;
    }
  }
  return out;
}

function detectCategory(input: string): string {
  for (const [re, label] of CATEGORY_RULES) {
    if (re.test(input)) {
      return label;
    }
  }
  return "Your project";
}

function parseShip(raw: string): Draft {
  const input = raw.trim().replace(/\s+/g, " ");
  const sep = input.match(/\s[—–]\s|\s-\s|:\s/);

  let title: string;
  let summary = input;

  // "Name — what it does" only when the left side reads like a name, not a
  // whole sentence. Otherwise the whole line is prose and we derive the title.
  if (sep && sep.index !== undefined) {
    const left = input.slice(0, sep.index).trim();
    const right = input.slice(sep.index + sep[0].length).trim();
    const looksLikeName =
      left.length > 0 &&
      left.split(/\s+/).length <= 4 &&
      !/\b(shipped|built|made|created|launched|building|is|are|that|which|a|an|the)\b/i.test(
        left,
      );
    if (looksLikeName) {
      title = clamp(stripPunctEnds(left), 42);
      summary = right || input;
    } else {
      title = deriveNounPhrase(input);
    }
  } else {
    title = deriveNounPhrase(input);
  }
  if (!title) {
    title = "Your project";
  }

  const handle =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "")
      .slice(0, 16) || "you";

  return {
    isExample: false,
    prompt: raw.trim(),
    handle,
    initials: "YOU",
    name: "Your work",
    category: detectCategory(input),
    title,
    summary,
    tags: detectTags(input),
  };
}

// ── Timeline ────────────────────────────────────────────────────────────────
// Each run advances `step` through ms offsets. The showcase tells the full
// save → milestone → ship-to-push story; the visitor's run stops at "page
// updated" because we won't fabricate proof for them.
const EXAMPLE_STEPS = [
  { at: 0, step: 0 },
  { at: 2600, step: 1 },
  { at: 3200, step: 2 },
  { at: 4400, step: 3 },
  { at: 5000, step: 4 },
  { at: 6000, step: 5 },
  { at: 6600, step: 6 },
  { at: 7700, step: 7 },
  { at: 9400, step: 8 },
  { at: 10200, step: 9 },
  { at: 11600, step: 10 },
] as const;

const YOUR_STEPS = [
  { at: 0, step: 0 },
  { at: 550, step: 1 },
  { at: 1100, step: 2 },
  { at: 2200, step: 3 },
  { at: 3000, step: 7 },
] as const;

const YOUR_FINAL = 7;
const LOOP_DWELL_MS = 3200; // hold the finished showcase before replaying

function useBuild(reduce: boolean) {
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Draft>(EXAMPLE_DRAFT);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const looping = useRef(false);

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const play = useCallback(
    (next: Draft, opts: { loop?: boolean } = {}) => {
      clearTimers();
      looping.current = !!opts.loop && !reduce;
      setDraft(next);
      const steps = next.isExample ? EXAMPLE_STEPS : YOUR_STEPS;
      const last = steps[steps.length - 1]!;
      if (reduce) {
        setStep(last.step);
        return;
      }
      setStep(0);
      timers.current = steps.map(({ at, step: s }) =>
        setTimeout(() => setStep(s), at),
      );
      if (looping.current) {
        timers.current.push(
          setTimeout(() => {
            if (looping.current) {
              play(next, { loop: true });
            }
          }, last.at + LOOP_DWELL_MS),
        );
      }
    },
    [reduce],
  );

  const stopLoop = useCallback(() => {
    looping.current = false;
  }, []);

  useEffect(() => clearTimers, []);

  return { step, draft, play, stopLoop };
}

// Typewriter for the prompt — only runs while active (showcase, step 0).
function useTypewriter(text: string, active: boolean, cps = 42) {
  const [n, setN] = useState(active ? 0 : text.length);
  useEffect(() => {
    if (!active) {
      setN(text.length);
      return;
    }
    setN(0);
    const id = setInterval(() => {
      setN((prev) => {
        if (prev >= text.length) {
          clearInterval(id);
          return prev;
        }
        return prev + 1;
      });
    }, 1000 / cps);
    return () => clearInterval(id);
  }, [text, active, cps]);
  return text.slice(0, n);
}

function WindowDots() {
  return (
    <span className="flex items-center gap-1.5" aria-hidden>
      <span className="size-2 rounded-full bg-foreground/15" />
      <span className="size-2 rounded-full bg-foreground/15" />
      <span className="size-2 rounded-full bg-foreground/15" />
    </span>
  );
}

function ToolCard({
  name,
  state,
  rows,
  slash = false,
}: {
  name: string;
  state: "running" | "done";
  rows: { k?: string; v: string; strong?: boolean }[];
  slash?: boolean;
}) {
  const done = state === "done";
  return (
    <m.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: EASE }}
      className={`rounded-lg border px-3 py-2.5 transition-colors duration-300 ${
        done
          ? "border-success/30 bg-success/[0.07]"
          : "border-border bg-background/60"
      }`}
    >
      <div className="flex items-center gap-2">
        <span
          className={`w-3 text-center text-[11px] ${done ? "text-success" : "text-foreground-secondary"}`}
        >
          {done ? "✓" : "⋮"}
        </span>
        {slash && <span className="font-mono text-[12px] text-warning">/</span>}
        <span className="font-mono text-[12px] font-medium text-foreground">
          {name}
        </span>
        <span className="flex-1" />
        <span
          className={`font-mono text-[9px] uppercase tracking-[0.12em] ${done ? "text-success" : "text-foreground-secondary/70"}`}
        >
          {done ? "done" : "running"}
        </span>
      </div>
      {rows.length > 0 && (
        <div className="mt-1.5 grid gap-0.5 pl-5">
          {rows.map((r, i) => (
            <div
              key={i}
              className="flex gap-2 font-mono text-[11px] leading-relaxed"
            >
              <span className="min-w-[52px] text-foreground/35">{r.k}</span>
              <span
                className={r.strong ? "text-foreground" : "text-foreground/55"}
              >
                {r.v}
              </span>
            </div>
          ))}
        </div>
      )}
    </m.div>
  );
}

function Terminal({ step, draft }: { step: number; draft: Draft }) {
  const typed1 = useTypewriter(draft.prompt, draft.isExample && step === 0);
  const typed2 = useTypewriter(PROMPT_2, draft.isExample && step === 9);
  const promptText = draft.isExample && step === 0 ? typed1 : draft.prompt;
  const updatedSummary = draft.isExample
    ? "1 project, 2 links, 1 milestone"
    : "1 project";

  return (
    <div className="flex h-full flex-col bg-card">
      {/* title bar */}
      <div className="flex h-9 shrink-0 items-center gap-2.5 border-b border-border bg-background/50 px-3.5 font-mono text-[11px] text-foreground-secondary">
        <WindowDots />
        <span>claude code</span>
        <span className="flex-1" />
        <span className="text-foreground/40">buffalo mcp</span>
      </div>

      {/* conversation — bottom anchored */}
      <div className="flex flex-1 flex-col justify-end gap-1.5 overflow-hidden p-3.5 font-mono text-[12px] leading-relaxed">
        <div className="text-[11px] text-foreground/40">
          <span className="text-success">✻ buffalo</span> mcp connected · 3
          tools available
        </div>

        {/* the builder's prompt */}
        <div className="flex gap-2">
          <span className="text-success">&gt;</span>
          <span className="flex-1 text-pretty text-foreground">
            {promptText}
            {draft.isExample &&
              step === 0 &&
              typed1.length < draft.prompt.length && (
                <span className="ml-0.5 inline-block h-3.5 w-1.5 translate-y-0.5 bg-success" />
              )}
          </span>
        </div>

        {step >= 1 && (
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-[11px] text-foreground/40"
          >
            Logging your work to{" "}
            <span className="text-foreground-secondary">/b/{draft.handle}</span>
            …
          </m.div>
        )}

        {step >= 2 && (
          <ToolCard
            name="buffalo.draft_project"
            state={step >= 3 ? "done" : "running"}
            rows={[
              { k: "title", v: `"${draft.title}"`, strong: true },
              { k: "summary", v: draft.summary },
            ]}
          />
        )}

        {/* save_work + log_milestone fabricate evidence — showcase only */}
        {draft.isExample && step >= 4 && (
          <ToolCard
            name="buffalo.save_work"
            state={step >= 5 ? "done" : "running"}
            rows={[
              { k: "evidence", v: "github.com/zb/ridematch" },
              { k: "", v: "devpost.com/ridematch — demo" },
            ]}
          />
        )}
        {draft.isExample && step >= 6 && (
          <ToolCard
            name="buffalo.log_milestone"
            state={step >= 7 ? "done" : "running"}
            rows={[
              { k: "event", v: "Shipped MVP — 1st place, Mobility" },
              { k: "where", v: "HackBuffalo ’26 · 36h build" },
            ]}
          />
        )}

        {step >= 7 && step < 9 && (
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-[11px] text-success"
          >
            ✓ page updated · {updatedSummary}
          </m.div>
        )}

        {/* ship-to-push — showcase only */}
        {draft.isExample && step >= 9 && (
          <div className="mt-1 flex gap-2">
            <span className="text-success">&gt;</span>
            <span className="flex-1 text-foreground">
              {step === 9 ? typed2 : PROMPT_2}
              {step === 9 && typed2.length < PROMPT_2.length && (
                <span className="ml-0.5 inline-block h-3.5 w-1.5 translate-y-0.5 bg-success" />
              )}
            </span>
          </div>
        )}
        {draft.isExample && step >= 9 && typed2.length >= PROMPT_2.length && (
          <ToolCard
            name="buffalo:ship-to-push"
            slash
            state={step >= 10 ? "done" : "running"}
            rows={[]}
          />
        )}
      </div>
    </div>
  );
}

function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="rounded border border-border px-2 py-1 font-mono text-[10px] text-foreground-secondary">
      {children}
    </span>
  );
}

function Metric({ value, label }: { value: string; label: string }) {
  return (
    <m.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: EASE }}
      className="rounded-md border border-border bg-background/50 px-2.5 py-2"
    >
      <div className="text-[15px] font-semibold leading-none text-success">
        {value}
      </div>
      <div className="mt-1 text-[9px] leading-tight text-foreground/45">
        {label}
      </div>
    </m.div>
  );
}

function WorkPanel({
  step,
  draft,
  reduce,
}: {
  step: number;
  draft: Draft;
  reduce: boolean;
}) {
  const isExample = draft.isExample;
  const inPush = isExample && step >= 10;
  const hasProject = step >= 3;
  const scrollRef = useRef<HTMLDivElement>(null);

  // The film's camera: pan to the milestone as the page builds (steps 7–8),
  // then snap back so the in-the-push banner lands (steps 9+). Showcase only —
  // the visitor's shorter run rests at the top.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) {
      return;
    }
    const top = isExample && (step === 7 || step === 8) ? el.scrollHeight : 0;
    el.scrollTo({ top, behavior: "smooth" });
  }, [step, isExample]);

  return (
    <div className="flex h-full flex-col bg-background">
      {/* browser chrome — "Preview" when it's the visitor's own input */}
      <div className="flex h-9 shrink-0 items-center gap-2 border-b border-border bg-card/40 px-3.5">
        <span className="font-mono text-[11px] text-foreground/40">🔒</span>
        <span className="truncate font-mono text-[11px] text-foreground-secondary">
          buffaloprojects.com
          <span className="text-foreground">/b/{draft.handle}</span>
        </span>
        <span className="flex-1" />
        <span
          className={`flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em] ${
            isExample ? "text-success" : "text-foreground-secondary"
          }`}
        >
          <span
            className={`size-1.5 rounded-full ${isExample ? "bg-success" : "bg-foreground-secondary"}`}
          />
          {isExample ? "Live" : "Preview"}
        </span>
      </div>

      <div
        ref={scrollRef}
        className="scrollbar-hide flex-1 overflow-hidden p-4"
      >
        {/* in-the-next-push banner — showcase only */}
        <AnimatePresence>
          {inPush && (
            <m.div
              initial={{ opacity: 0, height: 0, marginBottom: 0 }}
              animate={{ opacity: 1, height: "auto", marginBottom: 12 }}
              transition={{ duration: 0.4, ease: EASE }}
              className="flex items-center justify-between gap-2 overflow-hidden rounded-md border border-success/30 bg-success/[0.07] px-3 py-2"
            >
              <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-success">
                ✓ In this week’s drop
              </span>
              <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-foreground-secondary">
                Buffalo · on the map
              </span>
            </m.div>
          )}
        </AnimatePresence>

        {/* identity */}
        <div className="flex items-center gap-2.5">
          <div className="flex size-9 shrink-0 items-center justify-center rounded border border-border bg-card text-[13px] font-semibold text-foreground">
            {draft.initials}
          </div>
          <div className="min-w-0">
            <div className="text-[15px] font-semibold leading-tight text-foreground">
              {draft.name}
            </div>
            <div className="font-mono text-[10px] text-foreground-secondary">
              Builder · Buffalo, NY
            </div>
          </div>
        </div>
        {draft.bio && (
          <p className="mt-2 text-[11px] leading-snug text-foreground-secondary">
            {draft.bio}
          </p>
        )}

        {/* work */}
        <AnimatePresence>
          {hasProject && (
            <m.div
              key={draft.handle}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EASE }}
              className="mt-4"
            >
              <div className="mb-2 font-mono text-[9px] uppercase tracking-[0.16em] text-foreground/40">
                Work 01
              </div>
              <div className="relative rounded-lg border border-border bg-card/40 p-3">
                {/* one-shot "just written" flash — not a persistent pulse */}
                <m.span
                  key={`flash-${draft.handle}`}
                  aria-hidden
                  className="pointer-events-none absolute inset-0 rounded-lg ring-1 ring-success/60"
                  initial={{ opacity: reduce ? 0 : 1 }}
                  animate={{ opacity: 0 }}
                  transition={{ duration: 1.2, ease: EASE }}
                />
                <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-warning">
                  {draft.category}
                </div>
                <div className="mt-1 text-[16px] font-semibold text-foreground">
                  {draft.title}
                </div>
                <p className="mt-1 text-[11px] leading-snug text-foreground-secondary">
                  {draft.summary}
                </p>

                {/* traction tiles — fabricated, showcase only */}
                <AnimatePresence>
                  {inPush && (
                    <m.div
                      initial={{ opacity: 0, height: 0, marginTop: 0 }}
                      animate={{ opacity: 1, height: "auto", marginTop: 10 }}
                      transition={{ duration: 0.4, ease: EASE }}
                      className="grid grid-cols-3 gap-1.5 overflow-hidden"
                    >
                      <Metric value="<200ms" label="match latency" />
                      <Metric value="1,200" label="riders simulated" />
                      <Metric value="1st / 48" label="teams" />
                    </m.div>
                  )}
                </AnimatePresence>

                {draft.tags.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {draft.tags.map((t) => (
                      <Chip key={t}>{t}</Chip>
                    ))}
                  </div>
                )}

                {/* evidence links — fabricated, showcase only */}
                <AnimatePresence>
                  {isExample && step >= 5 && (
                    <m.div
                      initial={{ opacity: 0, height: 0, marginTop: 0 }}
                      animate={{ opacity: 1, height: "auto", marginTop: 8 }}
                      transition={{ duration: 0.35, ease: EASE }}
                      className="flex flex-wrap gap-1.5 overflow-hidden"
                    >
                      <span className="inline-flex items-center gap-1.5 rounded border border-border px-2 py-1 font-mono text-[10px] text-foreground-secondary">
                        Repo{" "}
                        <span className="text-foreground/40">
                          github.com/zb/ridematch
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded border border-border px-2 py-1 font-mono text-[10px] text-foreground-secondary">
                        Demo{" "}
                        <span className="text-foreground/40">
                          devpost.com/ridematch
                        </span>
                      </span>
                    </m.div>
                  )}
                </AnimatePresence>
              </div>
            </m.div>
          )}
        </AnimatePresence>

        {/* milestone — fabricated, showcase only */}
        <AnimatePresence>
          {isExample && step >= 7 && (
            <m.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: EASE }}
              className="mt-4"
            >
              <div className="mb-2 font-mono text-[9px] uppercase tracking-[0.16em] text-foreground/40">
                Work
              </div>
              <div>
                <div className="text-[12px] font-semibold text-foreground">
                  1st place — Mobility track
                </div>
                <div className="font-mono text-[10px] text-foreground-secondary">
                  HackBuffalo ’26 · May 2026
                </div>
              </div>
            </m.div>
          )}
        </AnimatePresence>

        {/* auto-updated footer */}
        <AnimatePresence>
          {step >= 7 && (
            <m.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, ease: EASE }}
              className="mt-4 flex items-center gap-1.5 border-t border-border pt-3 font-mono text-[10px] text-foreground-secondary"
            >
              {isExample
                ? "Auto-updated from your tools · just now"
                : "Updated from your copilot · just now"}
            </m.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export function LandingWorkDemo({ playable }: { playable?: boolean } = {}) {
  const reduce = useReducedMotion();
  const { step, draft, play, stopLoop } = useBuild(!!reduce);
  const [interactive, setInteractive] = useState(
    playable ?? HERO_PLAYABLE_DEFAULT,
  );
  const [value, setValue] = useState("");
  // True when the current run came from the visitor's OWN typing — only then
  // does the text seed /join. The fictional example chips never seed: a
  // made-up project must never reach a real record.
  const [seeded, setSeeded] = useState(false);
  const built = !draft.isExample;
  const done = built && step >= YOUR_FINAL;

  // Runtime override for manual A/B comparison: ?hero=passive | ?hero=playable
  useEffect(() => {
    const flag = new URLSearchParams(window.location.search).get("hero");
    if (flag === "passive") {
      setInteractive(false);
    } else if (flag === "playable") {
      setInteractive(true);
    }
  }, []);

  // Loop the showcase as ambient motion until the visitor takes over.
  useEffect(() => {
    play(EXAMPLE_DRAFT, { loop: true });
  }, [play]);

  const submit = useCallback(
    (raw: string, opts: { seed?: boolean } = {}) => {
      const text = raw.trim();
      if (!text) {
        return;
      }
      // A chip's text re-submitted through the form is still fiction —
      // exact matches of the prefilled examples never seed.
      const seedable = !!opts.seed && !EXAMPLES.includes(text);
      if (seedable) {
        seedJoinPaste(text);
      }
      setSeeded(seedable);
      stopLoop();
      play(parseShip(text), { loop: false });
    },
    [play, stopLoop],
  );

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit(value, { seed: true });
  };

  const replayExample = useCallback(() => {
    setValue("");
    play(EXAMPLE_DRAFT, { loop: true });
  }, [play]);

  const caption = !built
    ? draft.isExample && step >= 10
      ? "Ship it to the next drop. You’re on the map."
      : draft.isExample && step >= 1
        ? "Your copilot writes it. You don’t touch a form."
        : "Your work page builds itself from where you already work."
    : done
      ? "That’s your work, live on the page — built from one sentence."
      : "Building your page…";

  return (
    <div className="w-full">
      <div className="grid overflow-hidden rounded-xl border border-border-hover bg-card shadow-2xl shadow-black/60 ring-1 ring-white/10 sm:grid-cols-2 sm:h-[460px]">
        <div className="h-[300px] border-b border-border sm:h-auto sm:border-b-0 sm:border-r">
          <Terminal step={step} draft={draft} />
        </div>
        <div className="h-[420px] sm:h-auto">
          <WorkPanel step={step} draft={draft} reduce={!!reduce} />
        </div>
      </div>

      {/* caption */}
      <div className="mt-4 h-5">
        <AnimatePresence mode="wait">
          <m.p
            key={caption}
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.4, ease: EASE }}
            className="text-center text-[13px] text-foreground-secondary"
          >
            {caption}
          </m.p>
        </AnimatePresence>
      </div>

      {/* playable input — only when the interactive flag is on */}
      {interactive && (
        <>
          <form
            onSubmit={onSubmit}
            className="mt-4 flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 transition-colors focus-within:border-ring/50 focus-within:ring-2 focus-within:ring-ring/30"
          >
            <span className="font-mono text-[13px] text-success">&gt;</span>
            <input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onFocus={stopLoop}
              placeholder="Paste a repo, live URL, doc, or describe what shipped…"
              aria-label="What did you ship this week?"
              className="min-w-0 flex-1 bg-transparent font-mono text-[13px] text-foreground placeholder:text-foreground/40 focus:outline-none"
            />
            <button
              type="submit"
              className="shrink-0 rounded-md bg-foreground px-3 py-1.5 text-[12.5px] font-medium text-background transition-colors hover:bg-foreground/90"
            >
              Preview record →
            </button>
          </form>

          {/* one-tap examples */}
          <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-2">
            <span className="text-[11px] text-foreground/40">Try:</span>
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => {
                  setValue(ex);
                  submit(ex);
                }}
                className="rounded-full border border-border px-2.5 py-1 text-[11.5px] text-foreground-secondary transition-colors hover:border-border-hover hover:text-foreground"
              >
                {ex.length > 38 ? `${ex.slice(0, 38)}…` : ex}
              </button>
            ))}
          </div>

          {/* honest preview note + the real next step */}
          <AnimatePresence>
            {done && (
              <m.div
                initial={reduce ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: EASE }}
                className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5"
              >
                <Link
                  href="/join"
                  className="text-[13.5px] font-medium text-foreground underline underline-offset-4 hover:text-foreground/80"
                >
                  {seeded
                    ? "Keep this → claim your handle"
                    : "Make it real → claim your handle"}
                </Link>
                <button
                  type="button"
                  onClick={replayExample}
                  className="text-[12.5px] text-foreground-secondary underline-offset-4 hover:text-foreground hover:underline"
                >
                  ↺ watch the example
                </button>
                <span className="text-[11.5px] text-foreground/40">
                  {seeded
                    ? "Nothing’s saved yet — your paste comes with you."
                    : "This is a preview — nothing’s saved yet."}
                </span>
              </m.div>
            )}
          </AnimatePresence>
        </>
      )}
    </div>
  );
}
