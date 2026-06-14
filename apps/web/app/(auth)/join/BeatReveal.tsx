"use client";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Beat 4 — THE REVEAL. A band, not a card. Eyebrow → through-line (DISPLAY.2xl)
// → up to 3 hairline-divided stats at TRUE VALUE (numberFlip, NEVER count up)
// → a 2px blue underline drawn once → Share + Keep going.
//
// REGISTER SCALES BY REMOVING MOTION: established (register ≥ 0.6) drops to
// DISPLAY.lg, plain fadeIn, a static rule — the delight is accuracy, not
// animation, and seniority gets understatement.
//
// HONESTY VALVE: when synthesis is thin (`needsQuestion`), the hero becomes ONE
// sharp question + an Input — never a fabricated persona. The builder's answer
// is carried forward (it sharpens, it does not invent).
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { m } from "framer-motion";
import { useState } from "react";

import { Button, Input } from "@/components/ui-next";
import { ArrowUpRight } from "@/icons";
import { EASE } from "@/lib/animations";
import { cn } from "@/lib/utils";
import type { SynthesisIdentity } from "@/types/synthesis";

function shareUrl(identity: SynthesisIdentity, name: string, handle: string) {
  const params = new URLSearchParams();
  params.set("throughLine", identity.throughLine);
  params.set("stats", JSON.stringify(identity.stats.slice(0, 3)));
  params.set("register", String(identity.register));
  if (name.trim()) {
    params.set("name", name.trim());
  }
  if (handle.trim()) {
    params.set("handle", handle.trim());
  }
  return `/api/og/synthesis?${params.toString()}`;
}

export function BeatReveal({
  identity,
  name,
  handle,
  reducedMotion,
  questionAnswer,
  onAnswerChange,
  onContinue,
}: {
  identity: SynthesisIdentity;
  name: string;
  handle: string;
  reducedMotion: boolean;
  questionAnswer: string;
  onAnswerChange: (next: string) => void;
  onContinue: () => void;
}) {
  const [shareOpen, setShareOpen] = useState(false);
  const established = identity.register >= 0.6;
  // Remove motion for the established register.
  const animate = !reducedMotion && !established;

  // The honesty valve: thin synthesis → ask, never invent.
  if (identity.needsQuestion) {
    return (
      <div className="flex max-w-[40rem] flex-col gap-7">
        <p className="eyebrow">One quick thing</p>
        <h2 className="text-[clamp(1.75rem,4vw,2.5rem)] font-bold leading-[1.1] tracking-tight text-foreground">
          {identity.question ??
            "What's the one thing you most want this record to show?"}
        </h2>
        <Input
          value={questionAnswer}
          onChange={(e) => onAnswerChange(e.target.value)}
          placeholder="One sentence is plenty…"
          className="text-[15px]"
          autoFocus={!reducedMotion}
        />
        <div>
          <Button
            type="button"
            variant="primary"
            size="lg"
            disabled={!questionAnswer.trim()}
            onClick={onContinue}
          >
            Keep going
          </Button>
        </div>
      </div>
    );
  }

  const stats = identity.stats.slice(0, 3);

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-5">
        <p className="eyebrow">Your through-line</p>

        <m.h2
          initial={
            animate ? { opacity: 0, filter: "blur(8px)" } : { opacity: 1 }
          }
          animate={{ opacity: 1, filter: "blur(0px)" }}
          transition={{ duration: 0.7, ease: EASE.gentle }}
          className={cn(
            "font-bold tracking-tight text-foreground",
            established
              ? "text-[clamp(2rem,4.5vw,2.5rem)] leading-tight"
              : "text-[clamp(2.25rem,6vw,3.75rem)] leading-[1.05]",
          )}
        >
          {identity.throughLine}
          {/* The one rationed blue: a 2px underline drawn once under the line. */}
          <m.span
            aria-hidden="true"
            initial={animate ? { scaleX: 0 } : { scaleX: 1 }}
            animate={{ scaleX: 1 }}
            transition={{
              duration: 0.5,
              delay: animate ? 0.6 : 0,
              ease: EASE.out,
            }}
            className="mt-2 block h-[2px] w-[3.5rem] origin-left bg-success"
          />
        </m.h2>
      </div>

      {stats.length > 0 && (
        <div className="flex flex-wrap items-stretch divide-x divide-border">
          {stats.map((stat, index) => (
            <m.div
              key={`${stat.label}-${index}`}
              initial={animate ? { y: 12, opacity: 0 } : { opacity: 1 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{
                duration: 0.35,
                delay: animate ? 0.4 + index * 0.12 : 0,
                ease: EASE.out,
              }}
              className="flex flex-col gap-1 px-6 first:pl-0"
            >
              <span className="text-[2.25rem] font-bold leading-none tracking-tight text-foreground">
                {stat.value}
              </span>
              <span className="text-[12.5px] text-foreground-secondary">
                {stat.label}
              </span>
            </m.div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="primary" size="lg" onClick={onContinue}>
          Keep going
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="lg"
          rightIcon={<ArrowUpRight className="size-4" strokeWidth={1.8} />}
          onClick={() => setShareOpen((v) => !v)}
        >
          Share this
        </Button>
      </div>

      {shareOpen && (
        <m.div
          initial={reducedMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: EASE.out }}
          className="flex flex-col gap-3 rounded-card border border-border bg-card/40 p-4"
        >
          <p className="text-[13px] text-foreground-secondary">
            A card you can post — built from what you actually shipped.
          </p>
          <img
            src={shareUrl(identity, name, handle)}
            alt="Your share card"
            className="w-full max-w-[20rem] rounded-card border border-border"
            width={1080}
            height={1350}
          />
          <a
            href={shareUrl(identity, name, handle)}
            target="_blank"
            rel="noreferrer"
            className="text-[13px] font-medium text-success hover:underline"
          >
            Open the full image &rarr;
          </a>
        </m.div>
      )}
    </div>
  );
}
