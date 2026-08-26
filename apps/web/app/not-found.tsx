import { ArrowRight, FileQuestion, Home } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { BuffaloProjectsMark } from "@/components/public/BuffaloProjectsMark";
import { Button } from "@/components/ui/Button";
import { Surface } from "@/components/ui/Surface";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Page not found | Buffalo Projects",
};

const nextSteps = [
  {
    title: "Register interest",
    detail: "Hear when the planned Open Cohort has a real schedule.",
    href: "/open-cohort",
  },
  {
    title: "Find work across Buffalo",
    detail: "Browse source-attributed Buffalo and WNY openings.",
    href: "/jobs",
  },
  {
    title: "See what is happening",
    detail: "Browse independently hosted events around Western New York.",
    href: "/events",
  },
] as const;

function HelpfulRoutes() {
  return (
    <Surface
      variant="panel"
      radius="lg"
      padding="lg"
      className="overflow-hidden"
    >
      <div className="border-b border-border pb-5">
        <p className="text-[13px] font-medium text-foreground-secondary">
          Useful paths
        </p>
        <h2 className="mt-2 text-[24px] font-semibold leading-tight text-foreground">
          Choose a useful next path.
        </h2>
        <p className="mt-3 text-[14px] leading-6 text-foreground-secondary">
          Use one of these paths to get back into the current product surface.
        </p>
      </div>

      <div className="mt-5 grid gap-3">
        {nextSteps.map((step) => (
          <Link
            key={step.href}
            href={step.href}
            className="bp-hover-surface group rounded-control border border-border bg-background/55 px-4 py-3 hover:border-border-hover hover:bg-muted/35"
          >
            <span className="flex items-center justify-between gap-4">
              <span>
                <span className="block text-[14px] font-medium text-foreground">
                  {step.title}
                </span>
                <span className="mt-1 block text-[12.5px] leading-5 text-foreground-secondary">
                  {step.detail}
                </span>
              </span>
              <ArrowRight
                aria-hidden
                size={15}
                className="shrink-0 text-foreground-secondary transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-foreground"
              />
            </span>
          </Link>
        ))}
      </div>

      <p className="mt-5 text-[12.5px] leading-5 text-foreground-tertiary">
        Jobs and events belong to their credited sources. Registering interest
        is not an application or a confirmed seat.
      </p>
    </Surface>
  );
}

export default function NotFound() {
  return (
    <main
      role="main"
      className="bp-system relative flex min-h-screen items-center bg-background px-5 py-14 text-foreground sm:px-8"
    >
      <div className="relative z-10 mx-auto grid w-full max-w-[1040px] gap-8 lg:grid-cols-[0.9fr_1fr] lg:items-center lg:gap-14">
        <section>
          <Link
            href="/"
            data-brand-link
            className="focus-blue mb-7 inline-flex min-h-11 items-center gap-2 rounded-control text-sm font-semibold text-foreground"
          >
            <BuffaloProjectsMark className="size-7" />
            <span>Buffalo Projects</span>
          </Link>
          <div className="mb-6 flex size-11 items-center justify-center rounded-button border border-border bg-card text-foreground-secondary">
            <FileQuestion aria-hidden size={20} strokeWidth={1.75} />
          </div>
          <p className="text-[13px] font-medium text-foreground-secondary">
            404: page not found
          </p>
          <h1 className="mt-4 max-w-[12ch] text-[42px] font-semibold leading-[1.02] tracking-normal text-foreground [text-wrap:balance] sm:text-[58px]">
            This link does not go anywhere.
          </h1>
          <p className="mt-5 max-w-[56ch] text-[15px] leading-6 text-foreground-secondary [text-wrap:pretty] sm:text-[16px]">
            Buffalo Projects helps people see what exists and move unfinished
            work forward. Return to the current invitation or choose a public
            utility below.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" leftIcon={<Home size={18} />}>
              <Link href="/">Back to landing</Link>
            </Button>
            <Button
              asChild
              variant="secondary"
              size="lg"
              rightIcon={<ArrowRight size={18} />}
            >
              <Link href="/jobs">Browse Buffalo jobs</Link>
            </Button>
          </div>

          <Link
            href="/events"
            className="bp-hover-link mt-5 inline-flex min-h-10 items-center gap-2 text-[13.5px] font-medium text-foreground-secondary hover:text-foreground hover:underline"
          >
            <ArrowRight aria-hidden size={15} strokeWidth={1.75} />
            Browse Buffalo events
          </Link>
        </section>

        <HelpfulRoutes />
      </div>
    </main>
  );
}
