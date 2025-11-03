"use client";

import { PlusCircle, Star } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardTitle,
} from "@/components/ui/Card";

const myProjects = [
  {
    id: "permitbridge",
    title: "PermitBridge",
    oneLiner: "Unified municipal permit workflow for Buffalo builders.",
    stage: "WIP",
    updatedAt: "2h ago",
    asks: ["Pilot partner intro"],
    hasFeaturedEvidence: true,
  },
  {
    id: "heatwatch",
    title: "HeatWatch",
    oneLiner: "Smart sensors to prevent furnace failures for seniors.",
    stage: "Idea",
    updatedAt: "Yesterday",
    asks: ["Mentor for hardware sourcing"],
    hasFeaturedEvidence: false,
  },
];

export function StudioShelfScreen() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-16 sm:px-6 lg:px-8">
      <header className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
              Studio
            </p>
            <h1 className="font-display text-3xl text-foreground sm:text-4xl">
              Personal Shelf
            </h1>
          </div>
          <Button asChild size="sm" className="gap-2 rounded-full px-4">
            <Link href="/studio/new">
              <PlusCircle className="size-4" />
              New project
            </Link>
          </Button>
        </div>
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
          Project canvas, snapshots, and exports live here. Publish in under ten
          minutes and share safe public pages instantly.
        </p>
      </header>

      <section className="grid gap-4 md:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <h2 className="text-xs uppercase tracking-[0.24em] text-muted-foreground/60">
            Projects
          </h2>
          <div className="grid gap-4">
            {myProjects.map((project) => (
              <Card
                key={project.id}
                variant="interactive"
                className="p-0 transition hover:border-primary/50"
              >
                <Link
                  href={`/project/${project.id}`}
                  className="flex flex-col gap-4 p-6"
                >
                  <div className="flex items-center justify-between text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
                    <span>{project.stage}</span>
                    <span>{project.updatedAt}</span>
                  </div>
                  <CardTitle className="text-xl text-foreground">
                    {project.title}
                  </CardTitle>
                  <CardDescription className="text-sm leading-6 text-muted-foreground">
                    {project.oneLiner}
                  </CardDescription>
                  <CardContent className="flex items-center gap-3 p-0">
                    <Badge variant="secondary">
                      Ask • {project.asks.join(", ")}
                    </Badge>
                    {project.hasFeaturedEvidence ? (
                      <Badge variant="secondary" className="gap-1">
                        <Star className="size-3.5" />
                        Featured evidence
                      </Badge>
                    ) : (
                      <Badge variant="outline">Add featured evidence</Badge>
                    )}
                  </CardContent>
                </Link>
              </Card>
            ))}
          </div>
        </div>

        <aside className="space-y-6 text-sm text-muted-foreground">
          <section className="rounded-2xl border border-white/5 bg-white/[0.03] p-5">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground/70">
              Publish Gate
            </p>
            <div className="mt-4 space-y-3 text-sm text-foreground">
              <div className="flex items-center justify-between">
                <span>PermitBridge</span>
                <Badge variant="secondary">Ready</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span>HeatWatch</span>
                <Badge variant="outline">Needs demo</Badge>
              </div>
            </div>
          </section>
          <section className="rounded-2xl border border-white/5 bg-white/[0.03] p-5">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground/70">
              Suggested actions
            </p>
            <ul className="mt-3 space-y-2 text-sm leading-6 text-foreground/80">
              <li>Add 30-second demo for HeatWatch to unlock Publish.</li>
              <li>Snapshot PermitBridge before sharing with mentors.</li>
            </ul>
          </section>
        </aside>
      </section>
    </div>
  );
}
