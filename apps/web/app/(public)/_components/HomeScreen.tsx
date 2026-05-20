"use client";

import { m } from "framer-motion";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui-next";
import { ANIMATIONS } from "@/lib/animations";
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

export function HomeScreen(_props: HomeScreenProps) {
  const { user, loading, initialized } = useAuthStore();
  const isAuthenticated = initialized && !loading && !!user;
  const startHref = isAuthenticated ? "/app" : "/signup";
  const startLabel = isAuthenticated ? "Open workspace" : "Make yours";

  return (
    <div className="bg-background text-foreground">
      {/* ─────────────────────────  HERO  ───────────────────────── */}
      <section>
        <div className="mx-auto flex min-h-[82vh] max-w-[1100px] flex-col justify-center px-6 pt-20 md:px-10 md:pt-24">
          <m.h1
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={ANIMATIONS.transition.butter}
            className="text-[64px] font-semibold leading-[0.95] tracking-[-0.04em] text-foreground sm:text-[96px] md:text-[128px] lg:text-[152px]"
          >
            Show your work.
          </m.h1>

          <p className="mt-8 max-w-[40ch] text-[17px] leading-[1.5] text-foreground-secondary md:text-[19px]">
            Built to be found.
          </p>

          <div className="mt-10">
            <Button asChild size="lg" rightIcon={<ArrowRight />}>
              <Link href={startHref}>{startLabel}</Link>
            </Button>
          </div>

          <p className="mt-16 text-[11px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
            Projects&nbsp; ·&nbsp; Vouches&nbsp; ·&nbsp; Outcomes&nbsp;
            ·&nbsp; Access&nbsp; ·&nbsp; MCP
          </p>
        </div>
      </section>

      {/* ───────────────────  WHEN SOMEONE COMES LOOKING  ─────────────────── */}
      <section className="border-t border-glass-border">
        <div className="mx-auto max-w-[1100px] px-6 py-24 md:px-10 md:py-28">
          <div className="grid gap-12 md:grid-cols-[0.45fr_1fr] md:gap-20">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
                When someone comes looking
              </p>
              <h2 className="mt-5 text-[28px] font-semibold leading-[1.05] tracking-[-0.02em] text-foreground sm:text-[36px]">
                After the demo day. After the launch. After it caught.
              </h2>
              <p className="mt-5 max-w-[36ch] text-[14px] leading-[1.55] text-foreground-secondary">
                One link. Built to be read by the next person who matters.
              </p>
            </div>
            <dl className="divide-y divide-glass-border">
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

      {/* ───────────────────  SEARCH BY WHAT THEY SHIPPED  (org hero) ─────────────────── */}
      <section className="border-t border-glass-border bg-foreground/[0.015]">
        <div className="mx-auto flex min-h-[60vh] max-w-[1100px] flex-col justify-center px-6 py-28 md:px-10 md:py-32">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
            Need a builder?
          </p>
          <h2 className="mt-6 max-w-[16ch] text-[44px] font-semibold leading-[1.02] tracking-[-0.025em] text-foreground sm:text-[60px] md:text-[72px]">
            Search by what they shipped.
          </h2>
          <p className="mt-6 max-w-[44ch] text-[16px] leading-[1.55] text-foreground-secondary md:text-[18px]">
            Plain English in Discover. Or wire Buffalo Projects into Claude
            and Cursor so your agents find them for you.
          </p>

          <div className="mt-10 grid gap-6 md:grid-cols-[1fr_auto] md:items-end md:gap-12">
            <pre className="overflow-x-auto rounded-2xl border border-glass-border bg-background/60 p-5 font-mono text-[12.5px] leading-[1.65] text-foreground-secondary md:text-[13.5px]">
              <span className="text-foreground-tertiary">
                {"// ~/.claude/mcp.json"}
              </span>
              {"\n"}
              {"{\n"}
              {'  "mcpServers": {\n'}
              {'    "buffalo": {\n'}
              {'      "url": "https://buffaloprojects.com/api/mcp"\n'}
              {"    }\n"}
              {"  }\n"}
              {"}"}
            </pre>

            <div className="flex flex-col items-start gap-3">
              <Button asChild size="lg" rightIcon={<ArrowRight />}>
                <Link href="/discover">Open Discover</Link>
              </Button>
              <Link
                href="/discover/signup"
                className="text-[13.5px] font-medium text-foreground-secondary underline-offset-4 transition-colors hover:text-foreground hover:underline"
              >
                Request org access
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ───────────────────  CLOSER  (Buffalo, NY anchor)  ─────────────────── */}
      <section className="border-t border-glass-border">
        <div className="mx-auto max-w-[1100px] px-6 py-28 md:px-10 md:py-36">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
            Buffalo, NY
          </p>
          <h2 className="mt-6 text-[40px] font-semibold leading-[1.05] tracking-[-0.025em] text-foreground sm:text-[56px] md:text-[72px]">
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
