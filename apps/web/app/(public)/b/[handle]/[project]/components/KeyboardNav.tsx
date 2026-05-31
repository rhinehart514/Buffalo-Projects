"use client";

/**
 * KeyboardNav — hacker-news / Linear-style keyboard shortcuts.
 *
 * Shortcuts (only when no text field is focused and no modifier key is
 * held):
 *
 *   j / ArrowDown   → next section
 *   k / ArrowUp     → previous section
 *   g h             → jump to top (builder back link / page top)
 *   ?               → toggle the shortcut help overlay
 *
 * Renders nothing by default; an overlay shows when `?` is pressed.
 */

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";

import type { RailSection } from "./SectionRail";

import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Surface,
} from "@/components/ui-next";
import { Command as CommandIcon, X } from "@/icons";

interface KeyboardNavProps {
  sections: RailSection[];
  topHref?: string | null;
}

const HELP: { keys: string; label: string }[] = [
  { keys: "J · ↓", label: "Next section" },
  { keys: "K · ↑", label: "Previous section" },
  { keys: "G H", label: "Back to builder" },
  { keys: "?", label: "Show / hide this help" },
];

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) {
    return false;
  }
  const tag = el.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    el.isContentEditable ||
    el.getAttribute("role") === "textbox"
  );
}

function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (!el) {
    return;
  }
  el.scrollIntoView({ behavior: "smooth", block: "start" });
  window.history.replaceState(null, "", `#${id}`);
}

export function KeyboardNav({ sections, topHref }: KeyboardNavProps) {
  const [helpOpen, setHelpOpen] = useState(false);
  const [gPressed, setGPressed] = useState(false);

  const currentIndex = useCallback(() => {
    // Pick the section closest to the top of the viewport (above 200px line).
    let best = 0;
    let bestDist = Number.POSITIVE_INFINITY;
    for (let i = 0; i < sections.length; i++) {
      const section = sections[i];
      if (!section) {
        continue;
      }
      const el = document.getElementById(section.id);
      if (!el) {
        continue;
      }
      const dist = Math.abs(el.getBoundingClientRect().top - 100);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    }
    return best;
  }, [sections]);

  const moveSection = useCallback(
    (delta: number) => {
      if (sections.length === 0) {
        return;
      }
      const next = Math.min(
        Math.max(currentIndex() + delta, 0),
        sections.length - 1,
      );
      const target = sections[next];
      if (target) {
        scrollToId(target.id);
      }
    },
    [sections, currentIndex],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) {
        return;
      }
      if (isTypingTarget(e.target)) {
        return;
      }

      // Two-key `g h` sequence
      if (e.key === "g" && !gPressed) {
        setGPressed(true);
        setTimeout(() => setGPressed(false), 700);
        return;
      }
      if (e.key === "h" && gPressed) {
        e.preventDefault();
        setGPressed(false);
        if (topHref) {
          window.location.assign(topHref);
        } else {
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
        return;
      }

      if (e.key === "?" || (e.shiftKey && e.key === "/")) {
        e.preventDefault();
        setHelpOpen((v) => !v);
        return;
      }
      if (e.key === "Escape" && helpOpen) {
        setHelpOpen(false);
        return;
      }
      if (e.key === "j" || e.key === "ArrowDown") {
        e.preventDefault();
        moveSection(1);
        return;
      }
      if (e.key === "k" || e.key === "ArrowUp") {
        e.preventDefault();
        moveSection(-1);
        return;
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [gPressed, helpOpen, moveSection, topHref]);

  if (!helpOpen) {
    return null;
  }

  const helpPortalTarget =
    typeof document !== "undefined" ? document.body : null;

  if (!helpPortalTarget) {
    return null;
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-background/80 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="keyboard-shortcuts-title"
      aria-describedby="keyboard-shortcuts-description"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          setHelpOpen(false);
        }
      }}
    >
      <Card
        variant="raised"
        radius="lg"
        padding="md"
        className="mx-4 mb-16 max-h-[calc(100dvh-4rem)] w-full max-w-sm overflow-auto sm:mb-0"
      >
        <CardHeader className="mb-4 flex-row items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-2">
            <CommandIcon
              aria-hidden
              className="mt-0.5 size-4 shrink-0 text-foreground-secondary"
            />
            <div className="min-w-0">
              <CardTitle id="keyboard-shortcuts-title" className="text-sm">
                Keyboard shortcuts
              </CardTitle>
              <CardDescription
                id="keyboard-shortcuts-description"
                className="mt-1 text-[12px]"
              >
                Jump through work record sections without leaving the page.
              </CardDescription>
            </div>
          </div>
          <Button
            type="button"
            onClick={() => setHelpOpen(false)}
            aria-label="Close help"
            variant="ghost"
            size="icon-sm"
            className="size-7 text-foreground-secondary hover:text-foreground"
          >
            <X className="size-3.5" aria-hidden />
          </Button>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <ul className="grid gap-2">
            {HELP.map((row) => (
              <Surface
                key={row.keys}
                as="li"
                variant="panel"
                radius="lg"
                padding="sm"
                className="flex items-center justify-between gap-4"
              >
                <span className="text-[13px] text-foreground">{row.label}</span>
                <kbd className="shrink-0 font-mono text-[11px] uppercase tracking-normal text-foreground-secondary">
                  {row.keys}
                </kbd>
              </Surface>
            ))}
          </ul>
          <p className="pt-2 text-[11px] leading-5 text-foreground-tertiary">
            Press <kbd className="font-mono">?</kbd> anywhere on the page to
            toggle this overlay.
          </p>
        </CardContent>
      </Card>
    </div>,
    helpPortalTarget,
  );
}
