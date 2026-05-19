"use client";

import { m } from "framer-motion";
import { ArrowUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";

import { HexagonPattern, ProofPagePreview } from "@/components/ui-next";
import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";

export interface BuilderShowcaseData {
  name: string;
  handle: string;
  featuredHref?: string;
  oneLiner?: string;
  avatarUrl?: string;
  languages?: Record<string, number>;
  projects: { name: string; meta: string }[];
  vouches: { text: string; author: string }[];
}

interface HomeScreenProps {
  showcase?: BuilderShowcaseData;
  variant?: "landing" | "compressed";
}

const PROMPT_SUGGESTIONS = [
  {
    label: "My React component library",
    seed: "A React component library I built for internal use",
  },
  {
    label: "CLI tool I shipped",
    seed: "A command-line tool I built to automate my workflow",
  },
  {
    label: "Weekend project",
    seed: "A weekend project I built to learn a new technology",
  },
  {
    label: "Open source contribution",
    seed: "An open source project I contributed to",
  },
];

export function HomeScreen(_props: HomeScreenProps) {
  const { user, loading, initialized } = useAuthStore();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [value, setValue] = useState("");
  const [focused, setFocused] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const isAuthenticated = mounted && initialized && !loading && !!user;
  const primaryHref = isAuthenticated ? "/app/projects/new" : "/signup";

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      router.prefetch("/app/projects/new");
    }
  }, [isAuthenticated, router]);

  const submit = useCallback(() => {
    const params = new URLSearchParams();
    const trimmed = value.trim();
    if (!isAuthenticated) {
      params.set("intent", "project-page");
    }
    if (trimmed) {
      params.set("seed", trimmed);
    }
    const query = params.toString();
    router.push(`${primaryHref}${query ? `?${query}` : ""}`);
  }, [isAuthenticated, primaryHref, router, value]);

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  };

  const handlePromptClick = (seed: string) => {
    setValue(seed);
    textareaRef.current?.focus();
  };

  return (
    <section className="relative flex min-h-[calc(100svh-3.5rem)] flex-col items-center justify-center overflow-hidden bg-background px-5 py-16 text-foreground sm:px-8">
      <HexagonPattern
        hexagons={[
          [2, 2],
          [5, 3],
          [8, 2],
          [3, 5],
          [7, 6],
          [10, 4],
        ]}
        className="skew-y-6"
      />

      <div className="relative z-10 flex w-full max-w-5xl flex-col items-center gap-16 lg:flex-row lg:items-start lg:gap-12">
        {/* Left: Hero + Composer */}
        <div className="w-full max-w-[580px] flex-1">
          {/* Hero */}
          <m.header
            className="mb-10 text-center lg:text-left"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={ANIMATIONS.transition.butter}
          >
            <h1 className="text-[2.75rem] font-semibold leading-[1.05] tracking-[-0.03em] text-foreground sm:text-[3.5rem] lg:text-[3.75rem]">
              What did you ship?
            </h1>
            <p className="mx-auto mt-5 max-w-[440px] text-[17px] leading-[1.5] tracking-[-0.011em] text-foreground-secondary lg:mx-0">
              Turn repos, demos, and work artifacts into proof pages people can
              actually inspect.
            </p>
          </m.header>

          {/* Composer */}
          <m.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...ANIMATIONS.transition.butter, delay: 0.1 }}
            className={cn(
              "relative rounded-2xl border backdrop-blur-surface transition-all duration-300",
              focused
                ? "border-[rgba(255,255,255,0.15)] bg-[rgba(255,255,255,0.03)] shadow-[0_0_0_1px_rgba(255,255,255,0.05),0_20px_50px_-12px_rgba(0,0,0,0.5)]"
                : "border-[rgba(255,255,255,0.08)] bg-[rgba(255,255,255,0.02)] shadow-[0_20px_50px_-12px_rgba(0,0,0,0.4)]",
            )}
          >
            {/* Top edge highlight */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/[0.07] to-transparent" />

            <textarea
              aria-label="Describe what you shipped"
              ref={textareaRef}
              value={value}
              rows={4}
              placeholder="Paste a GitHub repo, demo link, or describe what you built..."
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onChange={(event) => setValue(event.target.value)}
              onKeyDown={onKeyDown}
              className="block w-full resize-none bg-transparent px-5 py-5 text-[16px] leading-[1.5] tracking-[-0.011em] text-foreground outline-none placeholder:text-[rgba(255,255,255,0.35)] focus-visible:!outline-none"
            />
            <div className="flex items-center justify-end px-4 pb-4">
              <m.button
                type="button"
                onClick={submit}
                className={cn(
                  "flex h-10 w-10 items-center justify-center rounded-full",
                  value.trim()
                    ? "bg-white text-[#0A0D14] shadow-[0_2px_8px_rgba(255,255,255,0.15)]"
                    : "bg-[rgba(255,255,255,0.06)] text-[rgba(255,255,255,0.4)]",
                )}
                whileHover={
                  value.trim()
                    ? {
                        scale: 1.05,
                        boxShadow: "0 4px 16px rgba(255,255,255,0.25)",
                      }
                    : {}
                }
                whileTap={{ scale: 0.95 }}
                transition={ANIMATIONS.spring.snappy}
              >
                <ArrowUp size={18} strokeWidth={2.5} />
              </m.button>
            </div>
          </m.div>

          {/* Prompt suggestions */}
          <m.div
            className="mt-4 flex flex-wrap justify-center gap-2 lg:justify-start"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ ...ANIMATIONS.transition.butter, delay: 0.2 }}
          >
            {PROMPT_SUGGESTIONS.map((prompt, index) => (
              <m.button
                key={prompt.label}
                type="button"
                onClick={() => handlePromptClick(prompt.seed)}
                className="rounded-full border border-glass-border bg-glass-fill px-3 py-1.5 text-sm text-foreground-secondary transition-colors hover:border-glass-border-hover hover:text-foreground"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  ...ANIMATIONS.transition.butter,
                  delay: 0.25 + index * 0.05,
                }}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                {prompt.label}
              </m.button>
            ))}
          </m.div>
        </div>

        {/* Right: Proof page preview (outcome clarity) */}
        <m.div
          className="w-full max-w-[380px] flex-shrink-0"
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ ...ANIMATIONS.transition.butter, delay: 0.3 }}
        >
          <p className="mb-3 text-center text-xs font-medium uppercase tracking-wider text-foreground-tertiary lg:text-left">
            What you get
          </p>
          <ProofPagePreview />
        </m.div>
      </div>
    </section>
  );
}
