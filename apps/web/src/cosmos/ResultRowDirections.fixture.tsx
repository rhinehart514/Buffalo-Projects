"use client";

import { useState } from "react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { BookmarkSimple, CalendarDots, ExternalLink, MapPin } from "@/icons";

function Row({ density }: { density: "editorial" | "compact" | "selected" }) {
  const [saved, setSaved] = useState(false);
  const selected = density === "selected";

  return (
    <article
      className={
        selected
          ? "rounded-control bg-[var(--bp-signal-faint)] p-6 shadow-[inset_3px_0_0_var(--bp-signal-active)]"
          : density === "compact"
            ? "grid gap-4 border-b border-[var(--bp-border)] py-6 sm:grid-cols-[1fr_auto] sm:items-center"
            : "grid gap-6 py-6 sm:grid-cols-[1fr_auto] sm:items-end"
      }
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-2 text-xs text-[var(--bp-text-faint)]">
          <span>Official source</span>
          <span aria-hidden>·</span>
          <span>Observed today</span>
          {selected ? <Badge appearance="light">Selected</Badge> : null}
        </div>
        <h2
          className={`${density === "editorial" ? "mt-4 text-2xl" : "mt-2 text-lg"} font-semibold tracking-[-0.02em]`}
        >
          Product designer
        </h2>
        <p className="mt-2 text-sm text-[var(--bp-text-muted)]">ACV Auctions</p>
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-[var(--bp-text-muted)]">
          <span className="inline-flex items-center gap-2">
            <MapPin aria-hidden className="size-3.5" /> Buffalo · Hybrid
          </span>
          <span className="inline-flex items-center gap-2">
            <CalendarDots aria-hidden className="size-3.5" /> Posted September 2
          </span>
        </div>
        {density !== "compact" ? (
          <p className="mt-4 max-w-[62ch] text-sm leading-6 text-[var(--bp-text-muted)]">
            Design product workflows with engineering and operations. The
            employer owns the opening and application decision.
          </p>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button
          aria-label={saved ? "Remove from saved items" : "Save this opening"}
          aria-pressed={saved}
          variant="ghost"
          size="icon-sm"
          onClick={() => setSaved((current) => !current)}
          className={
            saved
              ? "bg-[var(--bp-signal-faint)] text-[var(--bp-signal-ink)]"
              : undefined
          }
        >
          <BookmarkSimple aria-hidden weight={saved ? "fill" : "regular"} />
        </Button>
        <Button size="sm">
          View source <ExternalLink aria-hidden />
        </Button>
      </div>
    </article>
  );
}

function Comparison() {
  return (
    <main className="mx-auto grid max-w-5xl gap-8 py-6">
      <header className="max-w-3xl">
        <p className="eyebrow-strong">Result-row directions</p>
        <h1 className="mt-4 text-4xl font-semibold leading-none tracking-[-0.04em] sm:text-5xl">
          Choose the reading density.
        </h1>
        <p className="mt-4 text-sm leading-6 text-[var(--bp-text-muted)]">
          The record stays source-owned in every direction. Only hierarchy,
          disclosure, and selection weight change.
        </p>
      </header>
      <section className="grid gap-6 rounded-control bg-[var(--bp-surface)] p-6 shadow-[var(--bp-shadow-floating)] sm:p-6">
        <p className="eyebrow-strong">A · Editorial</p>
        <Row density="editorial" />
      </section>
      <section className="grid gap-2 rounded-control bg-[var(--bp-surface)] p-6 shadow-[var(--bp-shadow-floating)] sm:p-6">
        <p className="eyebrow-strong mb-4">B · Compact register</p>
        <Row density="compact" />
        <Row density="compact" />
        <Row density="compact" />
      </section>
      <section className="grid gap-6 rounded-control bg-[var(--bp-surface)] p-6 shadow-[var(--bp-shadow-floating)] sm:p-6">
        <p className="eyebrow-strong">C · Selected object</p>
        <Row density="selected" />
      </section>
    </main>
  );
}

export default {
  "00 · Compare all": <Comparison />,
  "A · Editorial": (
    <main className="mx-auto max-w-4xl py-6">
      <Row density="editorial" />
    </main>
  ),
  "B · Compact register": (
    <main className="mx-auto max-w-4xl py-6">
      <Row density="compact" />
      <Row density="compact" />
    </main>
  ),
  "C · Selected object": (
    <main className="mx-auto max-w-4xl py-6">
      <Row density="selected" />
    </main>
  ),
};
