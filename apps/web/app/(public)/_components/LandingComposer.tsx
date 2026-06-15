"use client";

import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import { useTransitionRouter } from "next-view-transitions";
import {
  type KeyboardEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { CatchItem, CatchList, TrustMarker } from "@/components/motion";
import { Button } from "@/components/ui-next";
import {
  ArrowRight,
  ArrowUp,
  Check,
  FileText,
  Github,
  Link2,
  MessageSquare,
  X,
} from "@/icons";
import { VT_RECORD, vtStyle } from "@/lib/continuity";
import { seedJoinInputs } from "@/lib/joinSeed";
import { cn } from "@/lib/utils";

/**
 * The landing composer. One centered surface that stacks the sources of what a
 * visitor built — a repo, a link, a file, or a sentence — then hands the raw
 * stack to /join (via sessionStorage) where it's parsed and synthesized. No
 * network here; the record is built where the product delivers it.
 *
 * Shape: describe-first textarea + in-box Repo / Link / File tools + a circular
 * send that commits the staged input into a project row, with suggestion pills
 * below and a single Continue primary. All of it on the design system — neutral
 * ink, the rationed blue/success focus, hairline borders, theme-aware tokens
 * (DESIGN.md). The composer carries VT_RECORD so it morphs into /join.
 */

type Mode = "repo" | "link" | "file";
type Attachment = { id: string; mode: Mode; label: string; raw: string };
type Project = {
  id: string;
  name: string;
  desc: string;
  icon: Mode;
  raws: string[];
};

const ICON: Record<Mode, typeof Github> = {
  repo: Github,
  link: Link2,
  file: FileText,
};

const SUGGESTIONS: { mode: Mode | "describe"; label: string }[] = [
  { mode: "repo", label: "Paste a GitHub repo" },
  { mode: "link", label: "Link a live demo" },
  { mode: "file", label: "Upload a resume or paper" },
  { mode: "describe", label: "Describe a research project" },
];

interface LandingComposerProps {
  /**
   * Fires once each time the surface recognizes a real artifact the visitor
   * gave it — a resolved source or a committed project. The host settles
   * TheField one honest beat (the "you've been seen" acknowledgment). Never
   * fires on its own; only on a real user-provided artifact, so the field's
   * blue settle always traces to a real input.
   */
  onRecognize?: () => void;
}

/**
 * CatchButton — the composer's signature control (elevation 2026-06-15).
 *
 * The send is the heartbeat of the "witness" interaction, so it carries the
 * craft: a circular object milled from the `BentoTile` material (inset top
 * highlight + layered base shadow) that depresses on press. Each commit
 * (`caughtKey` bump) morphs the glyph arrow → check and blooms ONE blue ring
 * that confirms, then settles — never a loop. Disabled is an honest mute, not
 * a grey rectangle. Richer spring physics across every control are deferred to
 * a dedicated motion pass (Bet 4 / design-motion-principles).
 */
function CatchButton({
  enabled,
  caughtKey,
  onClick,
}: {
  enabled: boolean;
  caughtKey: number;
  onClick: () => void;
}) {
  const reduce = useReducedMotion() ?? false;
  const [confirming, setConfirming] = useState(false);

  // Each catch flips the glyph to a check for a beat, then settles back. Driven
  // by the real commit counter, so the confirm only ever fires on a real add.
  useEffect(() => {
    if (caughtKey <= 0) {
      return;
    }
    setConfirming(true);
    const t = setTimeout(() => setConfirming(false), 750);
    return () => clearTimeout(t);
  }, [caughtKey]);

  return (
    <button
      type="button"
      disabled={!enabled}
      onClick={onClick}
      aria-label="Add to your stack"
      className={cn(
        "focus-blue relative grid size-9 shrink-0 place-items-center rounded-full",
        "transition-[transform,background-color,box-shadow,color] duration-200 ease-out",
        enabled
          ? // The object register: catches light on top, lifts on hover,
            // depresses on press (inset shadow) — a real control, not a swatch.
            "bg-foreground text-background shadow-[inset_0_1px_0_0_rgba(255,255,255,0.22),0_1px_2px_rgba(0,0,0,0.22),0_5px_12px_-3px_rgba(0,0,0,0.4)] hover:-translate-y-px active:translate-y-0 active:shadow-[inset_0_1px_3px_rgba(0,0,0,0.4)] motion-reduce:hover:translate-y-0"
          : "cursor-not-allowed bg-muted text-foreground-tertiary",
      )}
    >
      {/* One blue ring per catch — confirms, then settles. Suppressed under
          reduced motion. Keyed by the commit so it replays on each add. */}
      <AnimatePresence>
        {confirming && !reduce && (
          <m.span
            key={caughtKey}
            aria-hidden
            initial={{ opacity: 0.55, scale: 0.72 }}
            animate={{ opacity: 0, scale: 1.85 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.55, ease: "easeOut" }}
            className="pointer-events-none absolute inset-0 rounded-full"
            style={{ boxShadow: "0 0 0 2px #4C86F4" }}
          />
        )}
      </AnimatePresence>

      {/* Glyph morphs arrow → check on catch, then back. */}
      <AnimatePresence mode="wait" initial={false}>
        <m.span
          key={confirming ? "check" : "arrow"}
          initial={reduce ? false : { opacity: 0, scale: 0.7, y: 3 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={reduce ? undefined : { opacity: 0, scale: 0.7, y: -3 }}
          transition={{ duration: 0.16, ease: "easeOut" }}
          className="grid place-items-center"
        >
          {confirming ? (
            <Check className="size-4" strokeWidth={2.5} aria-hidden="true" />
          ) : (
            <ArrowUp className="size-4" strokeWidth={2} aria-hidden="true" />
          )}
        </m.span>
      </AnimatePresence>
    </button>
  );
}

export function LandingComposer({ onRecognize }: LandingComposerProps = {}) {
  const router = useTransitionRouter();

  const [text, setText] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [urlMode, setUrlMode] = useState<Exclude<Mode, "file"> | null>(null);
  const [urlValue, setUrlValue] = useState("");
  const [handingOff, setHandingOff] = useState(false);
  // Bumps once per real commit; drives the CatchButton's confirm beat.
  const [catchKey, setCatchKey] = useState(0);

  const taRef = useRef<HTMLTextAreaElement>(null);
  const urlRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const idRef = useRef(0);
  const nextId = () => `chip-${(idRef.current += 1)}`;

  const canSend = text.trim().length > 0 || attachments.length > 0;
  const canContinue = projects.length > 0 || canSend;

  const nameFromUrl = (v: string, mode: Mode) => {
    const t = v.trim().replace(/\/+$/, "");
    if (mode === "repo") {
      return (
        t.replace(/^https?:\/\//, "").replace(/^(github|gitlab)\.com\//i, "") ||
        t
      );
    }
    try {
      return new URL(
        t.startsWith("http") ? t : `https://${t}`,
      ).hostname.replace(/^www\./, "");
    } catch {
      return t;
    }
  };

  const openUrl = (mode: Exclude<Mode, "file">) => {
    setUrlMode((cur) => (cur === mode ? null : mode));
    setUrlValue("");
  };

  // Focus the URL field once it mounts (avoids a browser global in an event handler).
  useEffect(() => {
    if (urlMode) {
      urlRef.current?.focus();
    }
  }, [urlMode]);

  const addUrl = () => {
    const v = urlValue.trim();
    if (!v || !urlMode) {
      return;
    }
    setAttachments((cur) => [
      ...cur,
      { id: nextId(), mode: urlMode, label: nameFromUrl(v, urlMode), raw: v },
    ]);
    setUrlValue("");
    setUrlMode(null);
    onRecognize?.(); // a real source resolved — settle the field once
    taRef.current?.focus();
  };

  const addFile = (f: File | undefined) => {
    if (!f) {
      return;
    }
    const kb = Math.max(1, Math.round(f.size / 1024));
    const raw = kb > 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`;
    setAttachments((cur) => [
      ...cur,
      { id: nextId(), mode: "file", label: f.name, raw },
    ]);
    onRecognize?.(); // a real file resolved — settle the field once
  };

  const removeAttachment = (id: string) =>
    setAttachments((cur) => cur.filter((a) => a.id !== id));
  const removeProject = (id: string) =>
    setProjects((cur) => cur.filter((p) => p.id !== id));

  // Send commits the staged text + attachments into a project row.
  const send = useCallback(() => {
    if (!canSend) {
      return;
    }
    const t = text.trim();
    const lead = attachments[0];
    // Title: the lead source's name, or the first line of the description in
    // full — the row's CSS truncation handles overflow, so no mid-word JS cut.
    const name = lead
      ? lead.label
      : (t.split("\n")[0]?.trim() ?? "") || "Untitled project";
    // Secondary line only when there's real secondary content (a lead's typed
    // context or its attachments). A pure description has none — render nothing,
    // never the filler word "Described".
    const desc = lead
      ? t || `Attached: ${attachments.map((a) => a.label).join(", ")}`
      : "";
    const icon: Mode = lead ? lead.mode : "file";
    const raws = [...(t ? [t] : []), ...attachments.map((a) => a.raw)];
    setProjects((cur) => [...cur, { id: nextId(), name, desc, icon, raws }]);
    setText("");
    setAttachments([]);
    setCatchKey((k) => k + 1); // confirm beat on the catch button
    // A described project (no attachment) is itself a recognized artifact —
    // settle the field. With attachments, recognition already fired on attach.
    if (!lead) {
      onRecognize?.();
    }
    taRef.current?.focus();
  }, [canSend, text, attachments, onRecognize]);

  const onTextKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      send();
    }
  };

  const onSuggest = (mode: Mode | "describe") => {
    if (mode === "repo" || mode === "link") {
      openUrl(mode);
    } else if (mode === "file") {
      fileRef.current?.click();
    } else {
      taRef.current?.focus();
    }
  };

  // Continue hands the raw stack (committed projects + any staged input) to
  // /join via sessionStorage — the product-critical wiring.
  const onContinue = useCallback(() => {
    if (handingOff) {
      return;
    }
    const raws = [
      ...projects.flatMap((p) => p.raws),
      ...(text.trim() ? [text.trim()] : []),
      ...attachments.map((a) => a.raw),
    ];
    if (raws.length === 0) {
      return;
    }
    setHandingOff(true);
    seedJoinInputs(raws);
    router.push("/join");
  }, [handingOff, projects, text, attachments, router]);

  return (
    <div className="mx-auto w-full max-w-[640px]">
      {/* Composer — on-system chrome. Lifts on focus; carries VT_RECORD into /join. */}
      <div
        style={vtStyle(VT_RECORD)}
        className={cn(
          // The object register (matches BentoTile `panel`): a lifted card, not
          // a flat hairline box — generous radius, soft layered shadow, a
          // near-invisible border so it still reads on dark canvas. This is the
          // craft the mission names as the moat, on the first thing you touch.
          "relative w-full rounded-[1.25rem] bg-card text-left",
          "border border-black/[0.05] dark:border-white/[0.06]",
          // The object register, milled from the SAME material as BentoTile
          // `panel`: an inset top highlight so the surface catches light on
          // dark (the piece the composer was missing — its prior drop-shadow
          // alone went invisible on near-black) over a deep layered base.
          "shadow-[inset_0_1px_0_0_rgba(255,255,255,0.07),0_1px_2px_rgba(0,0,0,0.05),0_14px_38px_-16px_rgba(0,0,0,0.55)]",
          "transition-[transform,box-shadow] duration-200 ease-out",
          // Focus rises the object into the `raised` register — a real
          // elevation response, no saturated halo (the catch carries the blue).
          "focus-within:-translate-y-0.5 focus-within:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.10),0_2px_4px_rgba(0,0,0,0.06),0_22px_54px_-18px_rgba(0,0,0,0.6)] motion-reduce:transform-none",
        )}
      >
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 px-4 pt-3.5">
            {attachments.map((a) => {
              const Icon = ICON[a.mode];
              return (
                <span
                  key={a.id}
                  className="inline-flex max-w-[300px] items-center gap-1.5 rounded-full border border-border bg-card py-1 pl-2.5 pr-1.5 text-[12.5px] font-medium text-foreground"
                >
                  <Icon
                    className="size-3.5 shrink-0 text-foreground-secondary"
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                  <span className="truncate">{a.label}</span>
                  <button
                    type="button"
                    onClick={() => removeAttachment(a.id)}
                    aria-label={`Remove ${a.label}`}
                    className="focus-blue ml-0.5 grid size-5 shrink-0 place-items-center rounded-full text-foreground-tertiary transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <X className="size-3" strokeWidth={2} aria-hidden="true" />
                  </button>
                </span>
              );
            })}
          </div>
        )}

        <textarea
          ref={taRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onTextKey}
          placeholder="Describe what you built — what it does, who it's for, why it's proof…"
          rows={2}
          aria-label="Describe what you built, or attach a repo, link, or file"
          className="w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[0.9375rem] text-foreground outline-hidden placeholder:text-foreground-secondary/55"
        />

        {urlMode && (
          <div className="mx-3 mb-1 flex items-center gap-2 rounded-input border border-border-strong bg-card pl-3 pr-1.5">
            {urlMode === "repo" ? (
              <Github
                className="size-4 shrink-0 text-foreground-tertiary"
                strokeWidth={1.8}
                aria-hidden="true"
              />
            ) : (
              <Link2
                className="size-4 shrink-0 text-foreground-tertiary"
                strokeWidth={1.8}
                aria-hidden="true"
              />
            )}
            <input
              ref={urlRef}
              value={urlValue}
              onChange={(e) => setUrlValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addUrl();
                }
                if (e.key === "Escape") {
                  setUrlMode(null);
                }
              }}
              placeholder={
                urlMode === "repo"
                  ? "github.com/you/project"
                  : "https://yourproject.com"
              }
              autoComplete="off"
              spellCheck={false}
              style={{ outline: "none" }}
              className="flex-1 bg-transparent py-2.5 text-sm text-foreground placeholder:text-foreground-secondary/55"
            />
            <Button type="button" variant="primary" size="sm" onClick={addUrl}>
              Attach
            </Button>
          </div>
        )}

        {/* Action row sits on a recessed foot — a hairline lip + a faint inset
            at the top edge reads as a distinct deck the controls rest on,
            rather than chips floating on the text plane. */}
        <div className="mt-1.5 flex items-center justify-between gap-3 rounded-b-[1.25rem] border-t border-black/[0.04] px-3 pb-3 pt-2.5 shadow-[inset_0_1px_2px_-1px_rgba(0,0,0,0.12)] dark:border-white/[0.05]">
          <div className="flex min-w-0 items-center gap-1">
            <button
              type="button"
              onClick={() => openUrl("repo")}
              aria-pressed={urlMode === "repo"}
              className={cn(
                "focus-blue inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[12.5px] font-medium transition-colors",
                urlMode === "repo"
                  ? "bg-muted text-foreground"
                  : "text-foreground-tertiary hover:bg-muted/50 hover:text-foreground",
              )}
            >
              <Github
                className="size-3.5 shrink-0"
                strokeWidth={1.8}
                aria-hidden="true"
              />
              Repo
            </button>
            <button
              type="button"
              onClick={() => openUrl("link")}
              aria-pressed={urlMode === "link"}
              className={cn(
                "focus-blue inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[12.5px] font-medium transition-colors",
                urlMode === "link"
                  ? "bg-muted text-foreground"
                  : "text-foreground-tertiary hover:bg-muted/50 hover:text-foreground",
              )}
            >
              <Link2
                className="size-3.5 shrink-0"
                strokeWidth={1.8}
                aria-hidden="true"
              />
              Link
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="focus-blue inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[12.5px] font-medium text-foreground-tertiary transition-colors hover:bg-muted/50 hover:text-foreground"
            >
              <FileText
                className="size-3.5 shrink-0"
                strokeWidth={1.8}
                aria-hidden="true"
              />
              File
            </button>
            <input
              ref={fileRef}
              type="file"
              hidden
              accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.key,.ppt,.pptx"
              onChange={(e) => {
                addFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <span className="text-[11.5px] text-foreground-tertiary">
              Private
            </span>
            <CatchButton
              enabled={canSend}
              caughtKey={catchKey}
              onClick={send}
            />
          </div>
        </div>
      </div>

      {/* Suggestion pills */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        {SUGGESTIONS.map(({ mode, label }) => {
          const Icon = mode === "describe" ? MessageSquare : ICON[mode];
          return (
            <button
              key={label}
              type="button"
              onClick={() => onSuggest(mode)}
              // Quieted to ghost hints (elevation subtraction): they're helper
              // affordances, not peers of the composer — so the composer reads
              // as the single primary. They lift only on hover.
              className="focus-blue inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-medium text-foreground-tertiary transition-colors hover:bg-muted/60 hover:text-foreground-secondary"
            >
              <Icon
                className="size-3.5 shrink-0"
                strokeWidth={1.8}
                aria-hidden="true"
              />
              {label}
            </button>
          );
        })}
      </div>

      {/* Your projects */}
      {projects.length > 0 && (
        <div className="mt-8">
          <p className="mb-2.5 px-1 text-[13px] font-semibold text-foreground-secondary">
            Your projects ·{" "}
            <span className="tabular-nums">{projects.length}</span>
          </p>
          <CatchList className="flex flex-col gap-2">
            {projects.map((p) => {
              const Icon = ICON[p.icon];
              return (
                <CatchItem
                  key={p.id}
                  className="flex items-center gap-3.5 rounded-2xl border border-black/[0.05] bg-card px-4 py-3.5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.07),0_1px_2px_rgba(0,0,0,0.05),0_14px_38px_-16px_rgba(0,0,0,0.55)] dark:border-white/[0.06]"
                >
                  {/* The source glyph is a crafted mark chip — the same object
                      vocabulary the published record tile uses, so what you
                      catch here visibly IS the thing you'll publish. The witness
                      gesture (TrustMarker) confirms blue on the glyph, then
                      settles neutral — "recognized, now at rest". */}
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-foreground-secondary shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]">
                    <TrustMarker>
                      <Icon
                        className="size-4"
                        strokeWidth={1.8}
                        aria-hidden="true"
                      />
                    </TrustMarker>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-medium text-foreground">
                      {p.name}
                    </span>
                    {p.desc ? (
                      <span className="block truncate text-[12.5px] text-foreground-tertiary">
                        {p.desc}
                      </span>
                    ) : null}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeProject(p.id)}
                    aria-label={`Remove ${p.name}`}
                    className="focus-blue grid size-7 shrink-0 place-items-center rounded-full text-foreground-tertiary transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <X
                      className="size-3.5"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  </button>
                </CatchItem>
              );
            })}
          </CatchList>
        </div>
      )}

      {/* Trust + Continue */}
      <div className="mt-5 flex flex-col items-center gap-3">
        <Button
          type="button"
          size="lg"
          variant={canContinue ? "primary" : "secondary"}
          rightIcon={<ArrowRight />}
          isLoading={handingOff}
          disabled={!canContinue}
          onClick={onContinue}
        >
          {projects.length > 1
            ? `Continue with ${projects.length} projects`
            : "Continue"}
        </Button>
        <p className="max-w-[48ch] text-center text-[13px] leading-[1.55] text-foreground-secondary">
          No account needed to begin, and nothing is public until you publish
          it. Works for anything you build — code, hardware, research, design,
          civic.
        </p>
      </div>
    </div>
  );
}
