"use client";

import { useEffect, useState } from "react";

const BUILDER = {
  name: "Jacob Rhinehart",
  handle: "jacobrhinehart",
  location: "Buffalo, NY",
  tagline:
    "Building Buffalo Projects — the record layer for Buffalo's builders.",
};

interface Entry {
  date: string;
  project: string;
  text: string;
  source: "GitHub" | "MCP" | "CLI" | "Manual";
  ref?: string;
}

const ENTRIES: Entry[] = [
  {
    date: "Jun 25 · 2026",
    project: "Buffalo Projects",
    text: "Shipped the cohort front door — applicants now see their matched state and the weekly speaker lineup on landing, not a blank dashboard.",
    source: "GitHub",
    ref: "40617697",
  },
  {
    date: "Jun 24 · 2026",
    project: "Buffalo Projects",
    text: "Locked the ubiquitous language pass — renamed three jargon components to their plain-English equivalents across the domain layer.",
    source: "GitHub",
    ref: "6d7af2a2",
  },
  {
    date: "Jun 19 · 2026",
    project: "Buffalo Projects",
    text: "Completed the cohort-first doc reconciliation: the ontology and framing now match the product, not the prior record-centric model.",
    source: "GitHub",
    ref: "48ecf4ea",
  },
  {
    date: "Jun 12 · 2026",
    project: "Buffalo Projects MCP",
    text: "Released idempotent milestone aggregation — agents can now write work entries without creating duplicates across sessions.",
    source: "MCP",
  },
  {
    date: "Jun 3 · 2026",
    project: "Buffalo Projects MCP",
    text: "Published the npm package. Builders connect once; their terminal, GitHub, and AI tools all write to the same record automatically.",
    source: "MCP",
  },
];

const CHAR_DELAY = 18;
const ENTRY_PAUSE = 800;

function Cursor({ visible }: { visible: boolean }) {
  return (
    <span
      aria-hidden
      className="ml-[2px] inline-block h-[1.1em] w-[2px] translate-y-[1px] bg-white align-middle"
      style={{ opacity: visible ? 1 : 0, transition: "opacity 80ms" }}
    />
  );
}

function EntryMeta({ date, project }: { date: string; project: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="font-[family-name:var(--font-geist-mono)] text-[11px] tracking-wide text-white/25">
        {date}
      </span>
      <span className="text-white/10">·</span>
      <span className="font-[family-name:var(--font-geist-mono)] text-[11px] tracking-wide text-white/25">
        {project}
      </span>
    </div>
  );
}

function EntrySource({ source, ref: refId }: { source: string; ref?: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="font-[family-name:var(--font-geist-mono)] text-[10px] uppercase tracking-[0.1em] text-white/15">
        {source}
      </span>
      {refId && (
        <>
          <span className="text-white/10">·</span>
          <span className="font-[family-name:var(--font-geist-mono)] text-[10px] text-white/15">
            {refId}
          </span>
        </>
      )}
    </div>
  );
}

export default function StreamingRecordPage() {
  const [headerReady, setHeaderReady] = useState(false);
  const [activeEntry, setActiveEntry] = useState(0);
  const [charCount, setCharCount] = useState(0);
  const [settledUpTo, setSettledUpTo] = useState(-1);
  const [done, setDone] = useState(false);
  const [cursorOn, setCursorOn] = useState(true);
  const [key, setKey] = useState(0); // replay key

  function replay() {
    setHeaderReady(false);
    setActiveEntry(0);
    setCharCount(0);
    setSettledUpTo(-1);
    setDone(false);
    setKey((k) => k + 1);
    setTimeout(() => setHeaderReady(true), 300);
  }

  // Header entrance
  useEffect(() => {
    const t = setTimeout(() => setHeaderReady(true), 400);
    return () => clearTimeout(t);
  }, [key]);

  // Cursor blink — independent of streaming state
  useEffect(() => {
    const id = setInterval(() => setCursorOn((v) => !v), 530);
    return () => clearInterval(id);
  }, []);

  // Stream characters
  useEffect(() => {
    if (!headerReady || done) {
      return;
    }
    const entry = ENTRIES[activeEntry];
    if (!entry) {
      return;
    }

    if (charCount < entry.text.length) {
      const id = setTimeout(() => setCharCount((c) => c + 1), CHAR_DELAY);
      return () => clearTimeout(id);
    }

    // Entry finished — pause, settle, advance
    const id = setTimeout(() => {
      setSettledUpTo(activeEntry);
      if (activeEntry + 1 < ENTRIES.length) {
        setActiveEntry((i) => i + 1);
        setCharCount(0);
      } else {
        setDone(true);
      }
    }, ENTRY_PAUSE);
    return () => clearTimeout(id);
  }, [headerReady, activeEntry, charCount, done, key]);

  return (
    <div className="min-h-screen bg-[#0b0b0b]">
      {/* Eyebrow — thin label row */}
      <div className="border-b border-white/[0.05] px-6 py-3.5">
        <p className="mx-auto max-w-[680px] font-[family-name:var(--font-geist-mono)] text-[10px] uppercase tracking-[0.12em] text-white/20">
          Design · Record streaming
        </p>
      </div>

      {/* Content column — prose-first, 680px */}
      <div className="mx-auto max-w-[680px] px-6 pb-40 pt-20">
        {/* Identity header */}
        <header
          style={{
            opacity: headerReady ? 1 : 0,
            transform: headerReady ? "none" : "translateY(6px)",
            transition: "opacity 600ms ease, transform 600ms ease",
          }}
        >
          <h1 className="text-[26px] font-semibold tracking-tight text-white">
            {BUILDER.name}
          </h1>
          <p className="mt-1.5 font-[family-name:var(--font-geist-mono)] text-[11px] tracking-wide text-white/25">
            {BUILDER.handle} · {BUILDER.location}
          </p>
          <p className="mt-5 text-[16px] leading-[1.75] text-white/55">
            {BUILDER.tagline}
          </p>
        </header>

        {/* Section divider */}
        <div
          className="mt-14 border-t border-white/[0.07]"
          style={{
            opacity: headerReady ? 1 : 0,
            transition: "opacity 600ms ease 300ms",
          }}
        />

        {/* Work entries */}
        <ol className="mt-14 flex flex-col gap-11">
          {ENTRIES.map((entry, i) => {
            const isActive = i === activeEntry && !done;
            const isSettled = i <= settledUpTo;
            const isVisible = isSettled || isActive;
            if (!isVisible) {
              return null;
            }

            const displayText = isSettled
              ? entry.text
              : entry.text.slice(0, charCount);

            return (
              <li key={`${key}-${i}`} className="flex flex-col gap-3">
                <EntryMeta date={entry.date} project={entry.project} />

                <p
                  className={`text-[17px] leading-[1.75] transition-colors duration-[600ms] ${
                    isSettled ? "text-white/[0.62]" : "text-white/[0.92]"
                  }`}
                >
                  {displayText}
                  {isActive && <Cursor visible={cursorOn} />}
                </p>

                {isSettled && (
                  <EntrySource source={entry.source} ref={entry.ref} />
                )}
              </li>
            );
          })}
        </ol>

        {/* Done state */}
        {done && (
          <div className="mt-14 flex items-center gap-4">
            <div className="flex items-center gap-2.5">
              <span className="font-[family-name:var(--font-geist-mono)] text-[10px] uppercase tracking-[0.1em] text-white/15">
                record up to date
              </span>
              <Cursor visible={cursorOn} />
            </div>
            <span className="text-white/10">·</span>
            <button
              type="button"
              onClick={replay}
              className="font-[family-name:var(--font-geist-mono)] text-[10px] uppercase tracking-[0.1em] text-white/20 underline-offset-2 transition-colors hover:text-white/40"
              style={{ textDecoration: "none" }}
              onMouseEnter={(e) =>
                (e.currentTarget.style.textDecoration = "underline")
              }
              onMouseLeave={(e) =>
                (e.currentTarget.style.textDecoration = "none")
              }
            >
              replay
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
