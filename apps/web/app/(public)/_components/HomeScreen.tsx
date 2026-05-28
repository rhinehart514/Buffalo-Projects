"use client";

import { m } from "framer-motion";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

import {
  Button,
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardMeta,
  CardTitle,
} from "@/components/ui-next";
import { ANIMATIONS } from "@/lib/animations";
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

export function HomeScreen(_props: HomeScreenProps) {
  const { user, loading, initialized } = useAuthStore();
  const isAuthenticated = initialized && !loading && !!user;
  const startHref = isAuthenticated ? "/app" : "/join";
  const startLabel = isAuthenticated ? "Open workspace" : "Make yours";

  return (
    <div className="bg-background text-foreground">
      {/* ─────────────────────────  HERO  ───────────────────────── */}
      <section>
        <div className="mx-auto flex min-h-[82vh] max-w-[1100px] flex-col justify-center px-6 pt-20 md:px-10 md:pt-24">
          <p className="eyebrow mb-6">
            Buffalo, NY&nbsp; ·&nbsp; For college builders who ship
          </p>
          <m.h1
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={ANIMATIONS.transition.butter}
            className="text-[64px] font-semibold leading-[0.95] tracking-normal text-foreground sm:text-[96px] md:text-[128px] lg:text-[152px]"
          >
            Show your work.
          </m.h1>

          <p className="mt-8 max-w-[40ch] text-[17px] leading-[1.5] text-foreground-secondary md:text-[19px]">
            Your work, for college builders shipping in Buffalo. One link, kept
            current by your tools.
          </p>

          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Button asChild size="lg" rightIcon={<ArrowRight />}>
              <Link href={startHref}>{startLabel}</Link>
            </Button>
            <Link
              href="/example"
              className="text-[14px] font-medium text-foreground-secondary underline-offset-4 transition-colors hover:text-foreground hover:underline"
            >
              See an example →
            </Link>
          </div>
          <p className="mt-3 font-mono text-[11px] text-foreground-tertiary">
            Your work page · Buffalo college builders · 3 minutes
          </p>

          <p className="eyebrow mt-16">
            Projects&nbsp; ·&nbsp; Vouches&nbsp; ·&nbsp; Outcomes&nbsp; ·&nbsp;
            Agent-readable
          </p>
        </div>
      </section>

      {/* ───────────────────  THREE DOORS  ─────────────────── */}
      <section className="border-t border-border">
        <div className="mx-auto max-w-[1100px] px-6 py-20 md:px-10 md:py-24">
          <p className="eyebrow">Three doors, one network</p>
          <h2 className="mt-5 max-w-[28ch] text-[28px] font-semibold leading-[1.05] tracking-normal text-foreground sm:text-[34px]">
            Students publish. Mentors vouch. Orgs find.
          </h2>

          <div className="mt-10 grid gap-3 md:grid-cols-3">
            {/* Student door — type-led, headline as anchor */}
            <Link href="/join" className="group block no-underline">
              <Card
                variant="interactive"
                padding="xl"
                className="flex h-full flex-col"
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
                className="flex h-full flex-col"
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

            {/* Org door — live query preview */}
            <Link href="/discover" className="group block no-underline">
              <Card
                variant="interactive"
                padding="xl"
                className="flex h-full flex-col"
              >
                <CardHeader>
                  <CardMeta>Org / Reviewer</CardMeta>
                  <p className="mt-1 font-mono text-[12.5px] leading-[1.5] text-foreground">
                    students at UB who shipped a Stripe integration this
                    semester
                  </p>
                  <CardDescription className="mt-3 max-w-[34ch] text-[13px]">
                    Describe who you&rsquo;re looking for, in plain English.
                  </CardDescription>
                </CardHeader>
                <CardFooter className="mt-auto">
                  <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-foreground transition-all group-hover:gap-2.5">
                    Open Discover <ArrowRight className="size-3.5" />
                  </span>
                </CardFooter>
              </Card>
            </Link>
          </div>
        </div>
      </section>

      {/* ───────────────────  WHEN SOMEONE COMES LOOKING  ─────────────────── */}
      <section className="border-t border-border">
        <div className="mx-auto max-w-[1100px] px-6 py-24 md:px-10 md:py-28">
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
        </div>
      </section>

      {/* ───────────────────  ORGS — Discover  ─────────────────── */}
      <section className="border-t border-border bg-muted/45">
        <div className="mx-auto flex min-h-[60vh] max-w-[1100px] flex-col justify-center px-6 py-28 md:px-10 md:py-32">
          <p className="eyebrow">Need a builder?</p>
          <h2 className="mt-6 max-w-[16ch] text-[44px] font-semibold leading-[1.02] tracking-normal text-foreground sm:text-[60px] md:text-[72px]">
            Search by what they shipped.
          </h2>
          <p className="mt-6 max-w-[44ch] text-[16px] leading-[1.55] text-foreground-secondary md:text-[18px]">
            Describe who you&rsquo;re looking for, in plain English. Anchored to
            Buffalo&rsquo;s schools and the local ecosystem — new, and filling
            as students publish.
          </p>

          <ul className="mt-10 grid max-w-[640px] gap-2.5 text-[14px] text-foreground-secondary md:text-[15px]">
            {EXAMPLE_QUERIES.map((q) => (
              <li key={q}>
                <Card
                  variant="panel"
                  padding="sm"
                  radius="md"
                  className="font-mono text-foreground-secondary"
                >
                  {q}
                </Card>
              </li>
            ))}
          </ul>

          <div className="mt-10 flex flex-col items-start gap-4">
            <Button asChild size="lg" rightIcon={<ArrowRight />}>
              <Link href="/discover">Open Discover</Link>
            </Button>
            <Link
              href="/mentors"
              className="text-[13.5px] font-medium text-foreground-secondary underline-offset-4 transition-colors hover:text-foreground hover:underline"
            >
              Recruiter or mentor? Vouch for someone you watched ship →
            </Link>
          </div>
        </div>
      </section>

      {/* ───────────────────  BUILDER AUTOMATION  ─────────────────── */}
      <section className="border-t border-border">
        <div className="mx-auto max-w-[1100px] px-6 py-24 md:px-10 md:py-28">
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
        </div>
      </section>

      {/* ───────────────────  AGENTS — the moat  ─────────────────── */}
      <section className="border-t border-border bg-background">
        <div className="mx-auto max-w-[1100px] px-6 py-24 md:px-10 md:py-28">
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
        </div>
      </section>

      {/* ───────────────────  CLOSER  (Buffalo, NY anchor)  ─────────────────── */}
      <section className="border-t border-border">
        <div className="mx-auto max-w-[1100px] px-6 py-28 md:px-10 md:py-36">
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
        </div>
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

const EXAMPLE_QUERIES = [
  "students at UB who shipped a Stripe integration this semester",
  "designers in Buffalo with vouches from a hiring manager",
  "anyone with a deployed RAG demo and a faculty vouch",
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
