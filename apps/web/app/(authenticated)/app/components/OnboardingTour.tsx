"use client";

/**
 * First-run onboarding tour.
 *
 * A calm, click-through carousel that shows new builders what the workspace
 * will do for them — future-tense value props, kept honest (shipped surfaces
 * read as real; unshipped ones are plainly marked as not-yet-live).
 *
 * Trigger: auto-opens once when the signed-in user's Firestore profile says
 * `onboardingCompleted === false` (set at signup). Gating on a strict `false`
 * — rather than any falsy value — keeps it quiet during the brief window after
 * sign-in where the profile hasn't merged yet, so returning users never see a
 * flash.
 *
 * Persistence is two-layered: a synchronous localStorage marker gates the
 * current session the instant the user dismisses (prevents a re-open race
 * while the network write is in flight), and `authService.updateUserProfile`
 * makes completion durable across devices. We write via the service directly
 * — not the auth store — because the store's `updateProfile` flips the global
 * `loading` flag, which the authenticated layout renders as a full-screen
 * spinner (apps/web/app/(authenticated)/layout.tsx). Writing straight to
 * Firestore keeps the dismiss flicker-free.
 */

import * as Dialog from "@radix-ui/react-dialog";
import { m } from "framer-motion";
import { ArrowRight, Github, PenLine, Plug, Waypoints, X } from "lucide-react";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";

import { Button } from "@/components/ui-next";
import { cn } from "@/lib/utils";
import { authService } from "@/services/firebaseAuth";
import { useAuthStore } from "@/stores/authStore";

const SEEN_KEY = "bp:onboarding-tour:v1";

type TourStep = {
  id: string;
  eyebrow: string;
  title: string;
  body: string;
  icon: ReactNode;
  /** Soft, optional action that takes the builder to the real surface. */
  cta?: { label: string; href: string };
  /** Small honest footnote (e.g. a sibling capability not yet shipped). */
  note?: string;
  /** Marks the whole card as a not-yet-shipped, forward-looking teaser. */
  soon?: boolean;
};

/**
 * Copy is deliberately future-tense: it describes what the workspace *will*
 * do once the builder connects a source, not what it has already done for
 * them. Cards 1–3 are shipped capabilities; card 4 is explicitly flagged as
 * not-yet-live so the surface never claims value it doesn't yet deliver.
 */
const STEPS: TourStep[] = [
  {
    id: "log",
    eyebrow: "Your work log",
    title: "Everything you ship will live in one place",
    body: "Jot down what shipped or changed and it lands in a running log — a timeline of proof that builds as you go.",
    icon: <PenLine aria-hidden className="size-6" />,
  },
  {
    id: "github",
    eyebrow: "GitHub",
    title: "Your commits will log themselves",
    body: "Connect a repo and the work you already push — commits and releases — will show up in your log automatically.",
    icon: <Github aria-hidden className="size-6" />,
    cta: { label: "Connect GitHub", href: "/app/settings#sources" },
  },
  {
    id: "mcp",
    eyebrow: "AI tools",
    title: "Your AI tools will log work for you",
    body: "Plug Buffalo Projects into Claude and other MCP-aware tools, and the work they do gets captured through the connection.",
    icon: <Plug aria-hidden className="size-6" />,
    note: "The buffalo-projects CLI logs from your terminal with the same key.",
    cta: { label: "Get your MCP key", href: "/app/settings#sources" },
  },
  {
    id: "network",
    eyebrow: "What's next",
    title: "Your projects will connect to people and opportunities",
    body: "Soon, the work you log will plug into a network — surfacing the people behind projects and the opportunities they open. We're building it now.",
    icon: <Waypoints aria-hidden className="size-6" />,
    soon: true,
  },
];

export function OnboardingTour() {
  const { user, initialized } = useAuthStore();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const completedRef = useRef(false);

  // Auto-open exactly once for a genuinely-new builder. Strict `=== false`
  // skips the post-sign-in window where the profile hasn't merged yet
  // (`onboardingCompleted` is briefly `undefined`) and never fires for
  // builders whose profile already says `true`.
  useEffect(() => {
    if (!initialized || open || completedRef.current) {
      return;
    }
    if (typeof window === "undefined") {
      return;
    }
    if (user?.onboardingCompleted !== false) {
      return;
    }
    if (window.localStorage.getItem(SEEN_KEY) === "1") {
      return;
    }
    setOpen(true);
  }, [initialized, user, open]);

  // Mark the tour finished. Idempotent: the local marker gates this session
  // immediately; the Firestore write makes it durable. A ref guards against a
  // duplicate write if dismiss is triggered twice.
  const complete = useCallback(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(SEEN_KEY, "1");
    }
    setOpen(false);
    if (completedRef.current) {
      return;
    }
    completedRef.current = true;
    void authService
      .updateUserProfile({ onboardingCompleted: true })
      .catch(() => undefined);
  }, []);

  const total = STEPS.length;

  const next = useCallback(() => {
    setStep((s) => {
      if (s >= total - 1) {
        complete();
        return s;
      }
      return s + 1;
    });
  }, [complete, total]);

  const back = useCallback(() => {
    setStep((s) => Math.max(0, s - 1));
  }, []);

  // Arrow-key navigation for the keyboard-first crowd.
  const onKeyDown = useCallback(
    (e: ReactKeyboardEvent) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        next();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        back();
      }
    },
    [next, back],
  );

  // `step` is always clamped in range; the guard satisfies
  // noUncheckedIndexedAccess and sits after every hook (rules of hooks).
  const isLast = step === total - 1;
  const current = STEPS[step];
  if (!current) {
    return null;
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(o) => {
        // Any close (Esc, backdrop, ✕) counts as "seen".
        if (!o) {
          complete();
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay asChild>
          <m.div
            className="fixed inset-0 z-50 bg-background/70"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
          />
        </Dialog.Overlay>
        <Dialog.Content
          asChild
          onKeyDown={onKeyDown}
          aria-describedby={`onboarding-body-${current.id}`}
        >
          <m.div
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className={cn(
              "fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2",
              "w-[calc(100vw-2rem)] max-w-md",
              "max-h-[calc(100dvh-2rem)] overflow-y-auto",
              "rounded-[1.25rem] border border-border bg-card p-8 shadow-lg",
              "focus:outline-none",
            )}
          >
            {/* Dismiss */}
            <Dialog.Close
              aria-label="Skip"
              className="focus-blue absolute right-4 top-4 inline-flex size-8 items-center justify-center rounded-full text-foreground-tertiary transition-colors hover:bg-muted hover:text-foreground"
            >
              <X aria-hidden className="size-4" />
            </Dialog.Close>

            {/* Animated card content — crossfades on step change */}
            <m.div
              key={current.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="flex flex-col items-center text-center"
            >
              <div className="mb-6 inline-flex size-12 items-center justify-center rounded-2xl bg-muted text-foreground">
                {current.icon}
              </div>

              <div className="mb-2 flex items-center gap-2">
                <span className="eyebrow">{current.eyebrow}</span>
                {current.soon ? (
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground-tertiary">
                    Coming soon
                  </span>
                ) : null}
              </div>

              <Dialog.Title className="text-balance text-[22px] font-semibold leading-tight tracking-tight text-foreground sm:text-[26px]">
                {current.title}
              </Dialog.Title>

              <Dialog.Description
                id={`onboarding-body-${current.id}`}
                className="mt-3 max-w-[22rem] text-pretty text-[15px] leading-7 text-foreground-secondary"
              >
                {current.body}
              </Dialog.Description>

              {current.note ? (
                <p className="mt-3 text-[13px] text-foreground-tertiary">
                  {current.note}
                </p>
              ) : null}

              {current.cta ? (
                <Button
                  asChild
                  variant="secondary"
                  size="sm"
                  className="mt-5"
                  rightIcon={<ArrowRight aria-hidden className="size-4" />}
                  onClick={complete}
                >
                  <Link href={current.cta.href}>{current.cta.label}</Link>
                </Button>
              ) : null}
            </m.div>

            {/* Pagination dots */}
            <div className="mt-8 flex items-center justify-center gap-1.5">
              {STEPS.map((s, i) => {
                const active = i === step;
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={`Go to step ${i + 1}: ${s.eyebrow}`}
                    aria-current={active ? "step" : undefined}
                    onClick={() => setStep(i)}
                    className={cn(
                      "focus-blue h-1.5 rounded-full transition-all duration-300",
                      active
                        ? "w-5 bg-success"
                        : "w-1.5 bg-border hover:bg-border-hover",
                    )}
                  />
                );
              })}
            </div>

            {/* Nav */}
            <div className="mt-6 flex items-center justify-between gap-3">
              <Button
                type="button"
                variant="ghost"
                size="md"
                onClick={back}
                className={cn(step === 0 && "pointer-events-none opacity-0")}
              >
                Back
              </Button>
              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={next}
                rightIcon={
                  isLast ? undefined : (
                    <ArrowRight aria-hidden className="size-4" />
                  )
                }
              >
                {isLast ? "Start logging" : "Next"}
              </Button>
            </div>
          </m.div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
