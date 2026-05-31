"use client";

import { m, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRef, type ReactNode } from "react";

import { LandingWorkDemo } from "./LandingWorkDemo";
import { PushCountdown } from "./PushCountdown";

import { Button } from "@/components/ui-next";
import { useAuthStore } from "@/stores/authStore";

interface BuilderShowcaseData {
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

// Confident exponential ease-out. No bounce, no elastic.
const EASE_EXPO = [0.16, 1, 0.3, 1] as const;

const HEADLINE_WORDS = ["Show", "your", "work."];

// Section enters once on scroll: fade + rise, decisive easing.
function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const reduce = useReducedMotion();
  return (
    <m.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.7, ease: EASE_EXPO, delay }}
    >
      {children}
    </m.div>
  );
}

export function HomeScreen(_props: HomeScreenProps) {
  const { user, loading, initialized } = useAuthStore();
  const isAuthenticated = initialized && !loading && !!user;
  const startHref = isAuthenticated ? "/app" : "/join";
  const startLabel = isAuthenticated ? "Open workspace" : "Show your work";

  const reduce = useReducedMotion();
  const heroRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const heroY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -70]);
  const heroOpacity = useTransform(
    scrollYProgress,
    [0, 0.85],
    [1, reduce ? 1 : 0.5],
  );

  return (
    <div className="bg-background text-foreground">
      {/* ─────────────────────────  HERO  ───────────────────────── */}
      <section ref={heroRef} className="relative">
        <m.div
          style={{ y: heroY, opacity: heroOpacity }}
          className="mx-auto grid min-h-[88vh] max-w-[1180px] grid-cols-1 items-center gap-y-12 px-6 pb-16 pt-24 md:px-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-x-12"
        >
          <div>
            <m.p
              initial={reduce ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: EASE_EXPO, delay: 0.05 }}
              className="eyebrow mb-6"
            >
              Buffalo, NY&nbsp; ·&nbsp; The start of something big
            </m.p>

            <h1 className="text-[56px] font-semibold leading-[0.95] tracking-normal text-foreground sm:text-[72px] lg:text-[80px]">
              {HEADLINE_WORDS.map((word, i) => {
                const isLast = i === HEADLINE_WORDS.length - 1;
                const inner = (
                  <span className="block overflow-hidden pb-[0.12em]">
                    <m.span
                      initial={reduce ? false : { y: "110%" }}
                      animate={{ y: "0%" }}
                      transition={{
                        duration: 0.8,
                        ease: EASE_EXPO,
                        delay: 0.15 + i * 0.11,
                      }}
                      className="inline-block"
                    >
                      {word}
                    </m.span>
                  </span>
                );
                return isLast ? (
                  <span
                    key={word}
                    className="relative inline-block align-bottom"
                  >
                    {inner}
                    <m.span
                      aria-hidden
                      className="absolute inset-x-0 bottom-[0.1em] h-[0.055em] origin-left rounded-full bg-foreground"
                      initial={{
                        scaleX: reduce ? 1 : 0,
                        opacity: reduce ? 1 : 0,
                      }}
                      animate={{
                        scaleX: 1,
                        opacity: reduce ? 1 : [0, 1, 0.72, 1],
                      }}
                      transition={{
                        scaleX: {
                          delay: reduce ? 0 : 1.05,
                          duration: 0.7,
                          ease: EASE_EXPO,
                        },
                        opacity: reduce
                          ? { duration: 0 }
                          : {
                              delay: 1.05,
                              duration: 4,
                              times: [0, 0.2, 0.6, 1],
                              repeat: Infinity,
                              ease: "easeInOut",
                            },
                      }}
                    />
                  </span>
                ) : (
                  <span
                    key={word}
                    className="mr-[0.22em] inline-block align-bottom"
                  >
                    {inner}
                  </span>
                );
              })}
            </h1>

            <m.p
              initial={reduce ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: EASE_EXPO, delay: 0.5 }}
              className="mt-8 max-w-[44ch] text-[17px] leading-[1.5] text-foreground-secondary md:text-[19px]"
            >
              Your work, for college builders shipping in Buffalo. One link,
              kept current by your tools.
            </m.p>

            <m.div
              initial={reduce ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: EASE_EXPO, delay: 0.62 }}
              className="mt-10 flex flex-wrap items-center gap-x-5 gap-y-4"
            >
              <Button asChild size="lg" rightIcon={<ArrowRight />}>
                <Link href={startHref}>{startLabel}</Link>
              </Button>
              <Button asChild variant="link" size="lg">
                <a href="#how">How it works</a>
              </Button>
              <span className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-1.5 text-[12.5px] text-foreground-secondary">
                <span className="size-1.5 rounded-full bg-success" />
                Shipping weekly
              </span>
            </m.div>
          </div>

          {/* The film, on the page: copilot logs work, the page builds itself. */}
          <m.div
            initial={reduce ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: EASE_EXPO, delay: 0.7 }}
            className="w-full"
          >
            <LandingWorkDemo />
          </m.div>
        </m.div>
      </section>

      {/* ───────────────────  MISSION  ─────────────────── */}
      <section className="border-t border-border">
        <Reveal className="mx-auto max-w-[1100px] px-6 py-24 md:px-10 md:py-28">
          <p className="eyebrow">Why we&rsquo;re building this</p>
          <h2 className="mt-5 max-w-[18ch] text-[32px] font-semibold leading-[1.04] tracking-normal text-foreground sm:text-[46px]">
            Builders shouldn&rsquo;t have to wait to be found.
          </h2>
          <p className="mt-6 max-w-[52ch] text-[16px] leading-[1.6] text-foreground-secondary md:text-[18px]">
            The mentors, recruiters, and collaborators who change your
            trajectory sit behind résumé piles and locked inboxes. We flip it:
            your work reaches them directly, through tools you control.
            You&rsquo;re not waiting to get discovered — you&rsquo;re the one
            making the opportunity.
          </p>
        </Reveal>
      </section>

      {/* ───────────────────  WHEN SOMEONE COMES LOOKING  ─────────────────── */}
      <section className="border-t border-border">
        <Reveal className="mx-auto max-w-[1100px] px-6 py-24 md:px-10 md:py-28">
          <div className="grid gap-12 md:grid-cols-[0.45fr_1fr] md:gap-20">
            <div>
              <p className="eyebrow">When someone comes looking</p>
              <h2 className="mt-5 text-[28px] font-semibold leading-[1.05] tracking-normal text-foreground sm:text-[36px]">
                One link. Everything you&rsquo;ve actually shipped.
              </h2>
              <p className="mt-5 max-w-[36ch] text-[14px] leading-[1.55] text-foreground-secondary">
                Built to be read by the next person who matters — or the agent
                they send first.
              </p>
            </div>
            <dl className="divide-y divide-border">
              {ANATOMY.map((item) => (
                <div
                  key={item.label}
                  className="grid grid-cols-[88px_1fr] gap-6 py-5 first:pt-0 last:pb-0"
                >
                  <dt className="text-[13.5px] font-medium text-foreground">
                    {item.label}
                  </dt>
                  <dd className="text-[14px] leading-6 text-foreground-secondary">
                    {item.body}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </Reveal>
      </section>

      {/* ───────────────────  BUILDER AUTOMATION  ─────────────────── */}
      <section id="how" className="scroll-mt-24 border-t border-border">
        <Reveal className="mx-auto max-w-[1100px] px-6 py-24 md:px-10 md:py-28">
          <div className="grid gap-12 md:grid-cols-[0.55fr_1fr] md:items-start md:gap-16">
            <div>
              <p className="eyebrow">Your tools, your page</p>
              <h2 className="mt-5 text-[28px] font-semibold leading-[1.08] tracking-normal text-foreground sm:text-[36px]">
                Your co-pilot updates your page.
              </h2>
              <p className="mt-5 max-w-[36ch] text-[14px] leading-[1.6] text-foreground-secondary">
                Wire the Buffalo Projects MCP package into Claude or Cursor and
                your agent writes shipped work to your record as you build.
                Connect GitHub once — commits become milestones. The CLI uses
                the same work-entry schema from your terminal.
              </p>
            </div>
            <div className="flex flex-col gap-6 text-[14.5px] leading-[1.6] text-foreground-secondary">
              <dl className="divide-y divide-border">
                {BUILDER_AUTOMATION.map((item) => (
                  <div
                    key={item.label}
                    className="grid grid-cols-[120px_1fr] gap-6 py-4 first:pt-0 last:pb-0"
                  >
                    <dt className="eyebrow-mono">{item.label}</dt>
                    <dd>{item.body}</dd>
                  </div>
                ))}
              </dl>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2">
                <Link
                  href="/developers"
                  className="text-[13.5px] font-medium text-foreground underline underline-offset-4 hover:text-foreground/80"
                >
                  MCP + API guide
                </Link>
                <Link
                  href="/app/settings"
                  className="text-[13.5px] font-medium text-foreground-secondary underline-offset-4 hover:text-foreground hover:underline"
                >
                  Connect GitHub
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* ───────────────────  AGENTS — the moat  ─────────────────── */}
      <section className="border-t border-border bg-background">
        <Reveal className="mx-auto max-w-[1100px] px-6 py-24 md:px-10 md:py-28">
          <div className="grid gap-12 md:grid-cols-[0.55fr_1fr] md:items-start md:gap-16">
            <div>
              <p className="eyebrow">No middleman</p>
              <h2 className="mt-5 text-[28px] font-semibold leading-[1.08] tracking-normal text-foreground sm:text-[36px]">
                Your work talks to their agents — directly.
              </h2>
              <p className="mt-5 max-w-[38ch] text-[14px] leading-[1.6] text-foreground-secondary">
                The old way: your résumé waits in a pile, a platform rents you
                access to your own network, someone else decides if you&rsquo;re
                seen. The new way: your work is machine-readable —{" "}
                <span className="font-mono text-foreground">MCP</span>, a JSON
                twin,{" "}
                <span className="font-mono text-foreground">project.md</span> —
                so the agents doing the looking read it straight from the
                source. You represent yourself.
              </p>
            </div>
            <div className="flex flex-col gap-6 text-[14.5px] leading-[1.6] text-foreground-secondary">
              <div className="overflow-hidden rounded-lg border border-border bg-card/40 font-mono">
                <div className="flex items-center gap-2 border-b border-border bg-background/40 px-4 py-2.5">
                  <span className="eyebrow-mono">agent-readable</span>
                  <span className="flex-1" />
                  <Link
                    href="/llms.txt"
                    className="text-[12px] text-foreground-secondary underline-offset-2 hover:text-foreground hover:underline"
                  >
                    /llms.txt
                  </Link>
                </div>
                <dl>
                  {AGENT_SURFACE.map((item) => (
                    <div
                      key={item.label}
                      className="grid grid-cols-[112px_1fr] gap-4 border-b border-border px-4 py-3 last:border-0"
                    >
                      <dt className="text-[12.5px] text-foreground">
                        {item.label}
                      </dt>
                      <dd className="text-[12.5px] leading-relaxed text-foreground-secondary">
                        {item.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <Link
                  href="/agents"
                  className="text-[13.5px] font-medium text-foreground underline underline-offset-4 hover:text-foreground/80"
                >
                  Agent integration guide
                </Link>
                <Link
                  href="/developers"
                  className="text-[13.5px] font-medium text-foreground-secondary underline-offset-4 hover:text-foreground hover:underline"
                >
                  API + MCP
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* ───────────────────  CLOSER  (Buffalo, NY anchor)  ─────────────────── */}
      <section className="border-t border-border">
        <Reveal className="mx-auto max-w-[1100px] px-6 py-28 md:px-10 md:py-36">
          <p className="eyebrow">Buffalo, NY</p>
          <h2 className="mt-6 text-[40px] font-semibold leading-[1.05] tracking-normal text-foreground sm:text-[56px] md:text-[72px]">
            <span className="block">Built by college builders,</span>
            <span className="block">in Buffalo.</span>
          </h2>
          <p className="mt-6 max-w-[44ch] text-[16px] leading-[1.55] text-foreground-secondary md:text-[18px]">
            UB, Buff State, Canisius, and the rest. Software, research, food,
            design, civic.
          </p>
          <div className="mt-12 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Button asChild size="lg" rightIcon={<ArrowRight />}>
              <Link href={startHref}>{startLabel}</Link>
            </Button>
            <Button asChild variant="link" size="lg">
              <Link href="/developers">Read the developer guide</Link>
            </Button>
          </div>
        </Reveal>
      </section>

      {/* Floating cadence signal — pinned bottom-right across the landing. */}
      <PushCountdown />
    </div>
  );
}

const ANATOMY = [
  { label: "Projects", body: "What you built. Stage, stack, live demo." },
  { label: "Vouches", body: "On-the-record, from people who saw the work." },
  { label: "Outcomes", body: "Numbers that actually moved." },
  { label: "Access", body: "Send a link. Or let agents find it." },
];

const AGENT_SURFACE = [
  { label: "JSON twin", value: "/b/{handle}/json · public work packet" },
  { label: "MCP", value: "buffalo-projects-mcp · builder-authorized writes" },
  { label: "project.md", value: "owner sync · versioned · lintable" },
  { label: "CLI", value: "same API-key path as MCP" },
];

const BUILDER_AUTOMATION = [
  {
    label: "Claude / Cursor",
    body: "The buffalo-projects-mcp package lets your AI co-pilot write shipped work into your record with your builder token.",
  },
  {
    label: "GitHub",
    body: "Connect once. Commits and releases auto-aggregate as milestones. Idempotent, no duplicates.",
  },
  {
    label: "CLI",
    body: "Terminal logging and repo scanning use the same public schema and owner-authenticated write path.",
  },
];
