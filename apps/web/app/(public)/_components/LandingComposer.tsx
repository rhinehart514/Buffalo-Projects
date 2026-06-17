"use client";

import { Image as ImageIcon } from "lucide-react";
import { useTransitionRouter } from "next-view-transitions";
import {
  type KeyboardEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { ArrowRight, FileText, Link2, MessageSquare, X } from "@/icons";
import { VT_RECORD, vtStyle } from "@/lib/continuity";
import { seedJoinInputs } from "@/lib/joinSeed";
import { cn } from "@/lib/utils";

/**
 * The landing composer — the hero's single move. It matches the reference: a
 * glass card prompting "Paste a link or describe the project", four mode
 * buttons (Link / File / Screenshot / Describe), and one "Create project"
 * primary. Glass is legitimate here: floating chrome over the dusk scene (the
 * Material register), not a content surface.
 *
 * No network and no fabrication: the composer only STAGES what the visitor
 * gives it, then hands the raw stack to /join via sessionStorage (seedJoinInputs)
 * where the record is actually parsed and synthesized. It carries VT_RECORD so
 * the surface morphs into /join instead of hard-cutting.
 */

type Mode = "link" | "file" | "screenshot" | "describe";

const MODES: { mode: Mode; label: string; icon: typeof Link2 }[] = [
  { mode: "link", label: "Link", icon: Link2 },
  { mode: "file", label: "File", icon: FileText },
  { mode: "screenshot", label: "Screenshot", icon: ImageIcon },
  { mode: "describe", label: "Describe", icon: MessageSquare },
];

const PLACEHOLDER: Record<Mode, string> = {
  link: "Paste a GitHub repo or a live URL…",
  file: "Add a note about the file you're attaching…",
  screenshot: "Add a note about the screenshot…",
  describe: "Describe what you built — what it does, who it's for…",
  // default (no mode chosen) lives in the JSX below
};

export function LandingComposer() {
  const router = useTransitionRouter();

  const [text, setText] = useState("");
  const [mode, setMode] = useState<Mode | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [handingOff, setHandingOff] = useState(false);

  const taRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const shotRef = useRef<HTMLInputElement>(null);

  // Focus the prompt when a typing mode is chosen.
  useEffect(() => {
    if (mode === "link" || mode === "describe") {
      taRef.current?.focus();
    }
  }, [mode]);

  const onMode = (m: Mode) => {
    if (m === "file") {
      setMode("file");
      fileRef.current?.click();
      return;
    }
    if (m === "screenshot") {
      setMode("screenshot");
      shotRef.current?.click();
      return;
    }
    setMode((cur) => (cur === m ? null : m));
  };

  const onFile = (f: File | undefined) => {
    if (!f) {
      return;
    }
    setFileName(f.name);
    taRef.current?.focus();
  };

  // Create hands the staged stack to /join (the product-critical wiring). The
  // landing never builds the record itself — it opens the door.
  const onCreate = useCallback(() => {
    if (handingOff) {
      return;
    }
    const raws = [
      ...(text.trim() ? [text.trim()] : []),
      ...(fileName ? [fileName] : []),
    ];
    setHandingOff(true);
    if (raws.length > 0) {
      seedJoinInputs(raws);
    }
    router.push("/join");
  }, [handingOff, text, fileName, router]);

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      onCreate();
    }
  };

  return (
    <div
      style={vtStyle(VT_RECORD)}
      className="w-full max-w-[520px] rounded-[1.4rem] border border-white/12 bg-white/[0.055] p-3.5 text-left shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_30px_80px_-30px_rgba(0,0,0,0.85)] backdrop-blur-2xl"
    >
      {/* staged file chip */}
      {fileName && (
        <div className="mb-2 flex">
          <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.06] py-1 pl-2.5 pr-1.5 text-[12.5px] font-medium text-white/85">
            <FileText
              className="size-3.5 shrink-0 text-white/55"
              strokeWidth={1.8}
              aria-hidden="true"
            />
            <span className="truncate">{fileName}</span>
            <button
              type="button"
              onClick={() => setFileName(null)}
              aria-label={`Remove ${fileName}`}
              className="ml-0.5 grid size-5 shrink-0 place-items-center rounded-full text-white/50 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="size-3" strokeWidth={2} aria-hidden="true" />
            </button>
          </span>
        </div>
      )}

      {/* prompt */}
      <textarea
        ref={taRef}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKey}
        placeholder={
          mode ? PLACEHOLDER[mode] : "Paste a link or describe the project"
        }
        rows={2}
        aria-label="Paste a link or describe the project"
        className="block w-full resize-none bg-transparent px-2 pt-2 pb-3 text-[15px] leading-relaxed text-white outline-hidden placeholder:text-white/45"
      />

      {/* mode buttons */}
      <div className="grid grid-cols-4 gap-2">
        {MODES.map(({ mode: m, label, icon: Icon }) => {
          const active = mode === m;
          return (
            <button
              key={m}
              type="button"
              onClick={() => onMode(m)}
              aria-pressed={active}
              className={cn(
                "focus-blue inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border text-[12.5px] font-medium transition-colors",
                active
                  ? "border-[#2F73F0]/40 bg-[#2F73F0]/15 text-white"
                  : "border-white/10 bg-white/[0.04] text-white/70 hover:bg-white/[0.08] hover:text-white",
              )}
            >
              <Icon className="size-3.5 shrink-0" aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </div>

      {/* hidden file inputs */}
      <input
        ref={fileRef}
        type="file"
        hidden
        accept=".pdf,.doc,.docx,.md,.txt,.key,.ppt,.pptx"
        onChange={(e) => {
          onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={shotRef}
        type="file"
        hidden
        accept="image/*"
        onChange={(e) => {
          onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {/* create */}
      <button
        type="button"
        onClick={onCreate}
        disabled={handingOff}
        className="focus-blue group mt-2.5 flex h-12 w-full items-center justify-between rounded-xl border border-white/15 bg-white/[0.1] pl-4 pr-3.5 text-[15px] font-semibold text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.14)] transition-colors hover:bg-white/[0.16] disabled:opacity-70"
      >
        <span>{handingOff ? "Opening…" : "Create project"}</span>
        <ArrowRight
          className="size-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
          strokeWidth={2}
          aria-hidden="true"
        />
      </button>
    </div>
  );
}
