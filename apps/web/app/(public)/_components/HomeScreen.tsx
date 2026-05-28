"use client";

import { m, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";

import {
  Button,
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardMeta,
  CardTitle,
  Input,
} from "@/components/ui-next";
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

// Inline paste-to-start: the hero IS the funnel. Text carries into /join.
function HeroStarter() {
  const router = useRouter();
  const [draft, setDraft] = useState("");

  const start = () => {
    const trimmed = draft.trim();
    try {
      if (trimmed) {
        window.sessionStorage.setItem("bp:join-draft", trimmed);
      }
    } catch {
      // sessionStorage blocked; /join still opens, just not prefilled.
    }
    router.push("/join");
  };

  return (
    <div className="flex flex-col gap-3">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          start();
        }}
        className="flex w-full max-w-[560px] flex-col gap-2.5 sm:flex-row sm:items-center"
      >
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Paste a repo, link, or what you shipped"
          aria-label="Paste a repo, link, or describe what you shipped"
          className="h-12 flex-1 text-[15px]"
        />
        <Button
          type="submit"
          size="lg"
          rightIcon={<ArrowRight />}
          className="sm:shrink-0"
        >
          Start
        </Button>
      </form>
      <p className="font-mono text-[11px] text-foreground-tertiary">
        No repo or login needed · 3 minutes
      </p>
    </div>
  );
}

export function HomeScreen(_props: HomeScreenProps) {
  const { user, loading, initialized } = useAuthStore();
  const isAuthenticated = initialized && !loading && !!user;
  const startHref = isAuthenticated ? "/app" : "/join";
  const startLabel = isAuthenticated ? "Open workspace" : "Make yours";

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
          className="mx-auto flex min-h-[88vh] max-w-[1100px] flex-col justify-center px-6 pt-20 md:px-10 md:pt-24"
        >
          <m.p
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE_EXPO, delay: 0.05 }}
            className="eyebrow mb-6"
          >
            Buffalo, NY&nbsp; ·&nbsp; For college builders who ship
          </m.p>

          <h1 className="text-[64px] font-semibold leading-[0.95] tracking-normal text-foreground sm:text-[96px] md:text-[128px] lg:text-[152px]">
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
                <span key={word} className="relative inline-block align-bottom">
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
            className="mt-8 max-w-[42ch] text-[17px] leading-[1.5] text-foreground-secondary md:text-[19px]"
          >
            Your work, for college builders shipping in Buffalo. One link, kept
            current by your tools.
          </m.p>

          <m.div
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: EASE_EXPO, delay: 0.62 }}
            className="mt-10"
          >
            {isAuthenticated ? (
              <div className="flex flex-wrap items-center gap-4">
                <Button asChild size="lg" rightIcon={<ArrowRight />}>
                  <Link href="/app">Open workspace</Link>
                </Button>
                <Link
                  href="/example"
                  className="text-[14px] font-medium text-foreground-secondary underline-offset-4 transition-colors hover:text-foreground hover:underline"
                >
                  See an example →
                </Link>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <HeroStarter />
                <Link
                  href="/example"
                  className="text-[13.5px] font-medium text-foreground-secondary underline-offset-4 transition-colors hover:text-foreground hover:underline"
                >
                  Or see an example →
                </Link>
              </div>
            )}
          </m.div>

          <m.p
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: EASE_EXPO, delay: 0.8 }}
            className="eyebrow mt-16"
          >
            Projects&nbsp; ·&nbsp; Vouches&nbsp; ·&nbsp; Outcomes&nbsp; ·&nbsp;
            Agent-readable
          </m.p>
        </m.div>
      </section>

      {/* ───────────────────  TWO WAYS IN  ─────────────────── */}
      <section className="border-t border-border">
        <Reveal className="mx-auto max-w-[1100px] px-6 py-20 md:px-10 md:py-24">
          <p className="eyebrow">Two ways in</p>
          <h2 className="mt-5 max-w-[28ch] text-[28px] font-semibold leading-[1.05] tracking-normal text-foreground sm:text-[34px]">
            Students publish. Mentors vouch.
          </h2>

          <div className="mt-10 grid gap-3 md:grid-cols-2">
            {/* Student door — type-led, headline as anchor */}
            <Link href="/join" className="group block no-underline">
              <Card
                variant="interactive"
                padding="xl"
                className="flex h-full flex-col transition-transform duration-300 ease-out group-hover:-translate-y-1"
              >
                <CardHeader>
                  <CardMeta>Student</CardMeta>
                  <CardTitle as="h3" className="text-[26px] leading-[1.08]">
                    Publish what you shipped.
                  </CardTitle>
                  <CardDescription className="max-w-[28ch] text-[13.5px]">
                    One link to send. Kept current by your tools.
                  </CardDescription>
                </CardHeader>
                <CardFooter className="mt-auto">
                  <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-foreground transition-all group-hover:gap-2.5">
                    Make yours <ArrowRight className="size-3.5" />
                  </span>
                </CardFooter>
              </Card>
            </Link>

            {/* Mentor door — discovery-led with vouching as secondary action */}
            <Link href="/mentors" className="group block no-underline">
              <Card
                variant="interactive"
                padding="xl"
                className="flex h-full flex-col transition-transform duration-300 ease-out group-hover:-translate-y-1"
              >
                <CardHeader>
                  <CardMeta>Mentor / Recruiter</CardMeta>
                  <CardTitle as="h3" className="text-[26px] leading-[1.08]">
                    Find Buffalo builders worth backing.
                  </CardTitle>
                  <CardDescription className="max-w-[28ch] text-[13.5px]">
                    See what students actually shipped — not what they claim.
                  </CardDescription>
                </CardHeader>
                <CardFooter className="mt-auto">
                  <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-foreground transition-all group-hover:gap-2.5">
                    See how mentors plug in <ArrowRight className="size-3.5" />
                  </span>
                </CardFooter>
              </Card>
            </Link>
          </div>
        </Reveal>
      </section>

      {/* ───────────────────  WHEN SOMEONE COMES LOOKING  ─────────────────── */}
      <section className="border-t border-border">
        <Reveal className="mx-auto max-w-[1100px] px-6 py-24 md:px-10 md:py-28">
          <div className="grid gap-12 md:grid-cols-[0.45fr_1fr] md:gap-20">
            <div>
              <p className="eyebrow">When someone comes looking</p>
              <h2 className="mt-5 text-[28px] font-semibold leading-[1.05] tracking-normal text-foreground sm:text-[36px]">
                After the demo day. After the launch. After it caught.
              </h2>
              <p className="mt-5 max-w-[36ch] text-[14px] leading-[1.55] text-foreground-secondary">
                One link. Built to be read by the next person who matters — or
                by their assistant.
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
      <section className="border-t border-border">
        <Reveal className="mx-auto max-w-[1100px] px-6 py-24 md:px-10 md:py-28">
          <div className="grid gap-12 md:grid-cols-[0.55fr_1fr] md:items-start md:gap-16">
            <div>
              <p className="eyebrow">Your work logs itself</p>
              <h2 className="mt-5 text-[28px] font-semibold leading-[1.08] tracking-normal text-foreground sm:text-[36px]">
                Your terminal updates your profile.
              </h2>
              <p className="mt-5 max-w-[36ch] text-[14px] leading-[1.6] text-foreground-secondary">
                No manual logging. Hook MCP up to Claude or Cursor and your AI
                co-pilot writes shipped work into your profile as you build. Run{" "}
                <span className="font-mono text-foreground">buffalo push</span>{" "}
                from the terminal. Connect GitHub once and your commits show up
                as milestones automatically.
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
                  CLI + MCP guide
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
              <p className="eyebrow">For AI hiring agents</p>
              <h2 className="mt-5 text-[28px] font-semibold leading-[1.08] tracking-normal text-foreground sm:text-[36px]">
                Built to be read by your assistant.
              </h2>
              <p className="mt-5 max-w-[36ch] text-[14px] leading-[1.6] text-foreground-secondary">
                LinkedIn locks down its API. Resumes are PDF noise. We make it
                easy for AI hiring tools to read your profile and know what
                you&rsquo;ve actually shipped.
              </p>
            </div>
            <div className="flex flex-col gap-6 text-[14.5px] leading-[1.6] text-foreground-secondary">
              <dl className="divide-y divide-border">
                {AGENT_PRIMITIVES.map((item) => (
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
                  href="/agents"
                  className="text-[13.5px] font-medium text-foreground underline underline-offset-4 hover:text-foreground/80"
                >
                  Agent integration guide
                </Link>
                <Link
                  href="/developers"
                  className="text-[13.5px] font-medium text-foreground-secondary underline-offset-4 hover:text-foreground hover:underline"
                >
                  API + MCP + CLI
                </Link>
                <Link
                  href="/llms.txt"
                  className="font-mono text-[13px] text-foreground-secondary underline-offset-4 hover:text-foreground hover:underline"
                >
                  /llms.txt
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
          <div className="mt-12 flex flex-wrap gap-3">
            <Button asChild size="lg" rightIcon={<ArrowRight />}>
              <Link href={startHref}>{startLabel}</Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link href="/in/buffalo">See Buffalo builders</Link>
            </Button>
          </div>
        </Reveal>
      </section>
    </div>
  );
}

const ANATOMY = [
  { label: "Projects", body: "What you built. Stage, stack, live demo." },
  { label: "Vouches", body: "On-the-record, from people who saw the work." },
  { label: "Outcomes", body: "Numbers that actually moved." },
  { label: "Access", body: "Send a link. Or let agents find it." },
];

const AGENT_PRIMITIVES = [
  {
    label: "MCP",
    body: "An MCP server at /api/mcp. Wire Buffalo into Claude, Cursor, or any agent host.",
  },
  {
    label: "JSON twin",
    body: "Every page links a JSON alternate. Structured, stable, agent-friendly.",
  },
  {
    label: "project.md",
    body: "Canonical markdown shape per project. Versioned, lintable, machine-parseable.",
  },
  {
    label: "CLI",
    body: "buffalo init · lint · push. Author proof from the terminal, ship to your handle.",
  },
];

const BUILDER_AUTOMATION = [
  {
    label: "buffalo CLI",
    body: "buffalo init · lint · push. Author proof from the terminal, sync to your handle.",
  },
  {
    label: "Claude / Cursor",
    body: "MCP lets your AI co-pilot write milestones into your profile as you build. /api/mcp.",
  },
  {
    label: "GitHub",
    body: "Connect once. Commits and releases auto-aggregate as milestones. Idempotent, no duplicates.",
  },
];
