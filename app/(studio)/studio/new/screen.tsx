"use client";

import { useMemo, useState } from "react";

import { PagePlaceholder } from "@/components/common/PagePlaceholder";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export function StudioNewScreen() {
  const [oneLiner, setOneLiner] = useState("");
  const [ask, setAsk] = useState("");
  const [featuredEvidence, setFeaturedEvidence] = useState(false);

  const publishGate = useMemo(() => {
    return [
      {
        label: "Write a one-line summary anyone can repeat",
        met: oneLiner.trim().length > 0,
      },
      {
        label: "Add a 30-second demo or screenshot (Featured)",
        met: featuredEvidence,
      },
      {
        label: "Add one clear Ask (who/what you need)",
        met: ask.trim().length > 0,
      },
    ];
  }, [ask, featuredEvidence, oneLiner]);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-16 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
            Instant Canvas
          </p>
          <h1 className="font-display text-3xl text-foreground sm:text-4xl">
            New project
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
            Capture problem → solution → audience, featured evidence, and asks.
            Meet the publish gate to unlock public pages and mentor discovery.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm">
            Snapshot
          </Button>
          <Button size="sm" disabled={!publishGate.every((item) => item.met)}>
            Publish
          </Button>
        </div>
      </header>

      <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
              One-liner
            </label>
            <Input
              value={oneLiner}
              onChange={(event) => setOneLiner(event.target.value)}
              placeholder="Describe your project in one sentence everyone can repeat."
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
              Problem
            </label>
            <Textarea placeholder="What pain are you solving? Share proof or quotes." />
          </div>
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
              Solution
            </label>
            <Textarea placeholder="How are you solving it? Add unique mechanics or tools." />
          </div>
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
              Audience
            </label>
            <Textarea placeholder="Who experiences the problem most? Add proof points and context." />
          </div>
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
              Ask
            </label>
            <Input
              value={ask}
              onChange={(event) => setAsk(event.target.value)}
              placeholder="Example: Intro to Buffalo manufacturing mentor"
            />
          </div>
          <div className="rounded-3xl border border-dashed border-white/15 p-6 text-sm text-muted-foreground">
            <div className="flex items-center justify-between">
              <span>Featured evidence</span>
              <Button
                size="sm"
                variant={featuredEvidence ? "default" : "outline"}
                onClick={() => setFeaturedEvidence((value) => !value)}
                className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
              >
                {featuredEvidence ? "Added" : "Add evidence"}
              </Button>
            </div>
            <p className="mt-3 text-xs leading-6">
              Paste a Loom, upload images, or link a live demo. At least one featured artifact is required before publishing.
            </p>
          </div>
        </div>

        <aside className="space-y-6 text-sm text-muted-foreground">
          <section className="rounded-2xl border border-white/5 bg-white/[0.03] p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground/70">
                Publish gate
              </p>
              <Badge variant="secondary">
                {publishGate.every((item) => item.met) ? "Ready" : "Draft"}
              </Badge>
            </div>
            <ul className="mt-4 space-y-2">
              {publishGate.map((item) => (
                <li
                  key={item.label}
                  className="flex items-center gap-3 text-sm leading-6 text-foreground"
                >
                  <span
                    className={`size-2.5 rounded-full ${
                      item.met ? "bg-emerald-400/90" : "bg-white/15"
                    }`}
                  />
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </section>
          <PagePlaceholder
            title="Snapshots coming soon"
            description="Create timestamped snapshots to compare canvas changes and share review-ready views with mentors or professors."
          />
        </aside>
      </section>
    </div>
  );
}
