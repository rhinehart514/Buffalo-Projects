"use client";

import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
// import { ScrollReveal, ScrollRevealList, ScrollRevealItem } from "@/components/motion/ScrollReveal";

/**
 * Buffalo Projects Homepage
 * Results-first: Show what people are building
 */
export default function HomePage() {
  return (
    <div className="relative bg-background overflow-hidden">

      {/* ═══════════════════════════════════════════════════════════════
          HERO: Minimal intro, immediate results
          ═══════════════════════════════════════════════════════════════ */}
      <section className="relative py-16 sm:py-20 lg:py-24 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="text-center mb-12">
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight mb-4">
              Buffalo Projects
            </h1>
            <p className="text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto mb-8">
              See what Buffalo is building. Add yours in 30 seconds.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button size="lg" asChild>
                <Link href="/signup">Add Your Project</Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/projects">Browse All</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          PROJECTS GRID: Show actual work being done
          ═══════════════════════════════════════════════════════════════ */}
      <section className="relative py-16 px-4 sm:px-6 lg:px-8 border-t border-border/50">
        <div className="mx-auto max-w-7xl">
          {/* Project cards would go here - fetched from /projects API */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Placeholder for now - will fetch real projects */}
            <Card className="p-6 border border-border/50 bg-card/50 backdrop-blur-sm hover:border-border transition-colors">
              <div className="space-y-3">
                <div className="flex items-start justify-between">
                  <div className="h-2 w-16 bg-border/50 rounded" />
                  <div className="text-xs text-muted-foreground">Building</div>
                </div>
                <div className="h-4 w-3/4 bg-border/50 rounded" />
                <div className="space-y-2">
                  <div className="h-3 w-full bg-border/30 rounded" />
                  <div className="h-3 w-5/6 bg-border/30 rounded" />
                </div>
                <div className="flex gap-2 pt-2">
                  <div className="h-5 w-12 bg-border/30 rounded-full" />
                  <div className="h-5 w-16 bg-border/30 rounded-full" />
                </div>
              </div>
            </Card>

            {/* Repeat placeholder cards */}
            {[1, 2, 3, 4, 5].map((i) => (
              <Card key={i} className="p-6 border border-border/50 bg-card/50 backdrop-blur-sm hover:border-border transition-colors">
                <div className="space-y-3">
                  <div className="flex items-start justify-between">
                    <div className="h-2 w-16 bg-border/50 rounded" />
                    <div className="text-xs text-muted-foreground">
                      {i % 3 === 0 ? 'Idea' : i % 2 === 0 ? 'Testing' : 'Building'}
                    </div>
                  </div>
                  <div className="h-4 w-3/4 bg-border/50 rounded" />
                  <div className="space-y-2">
                    <div className="h-3 w-full bg-border/30 rounded" />
                    <div className="h-3 w-5/6 bg-border/30 rounded" />
                  </div>
                  <div className="flex gap-2 pt-2">
                    <div className="h-5 w-12 bg-border/30 rounded-full" />
                    <div className="h-5 w-16 bg-border/30 rounded-full" />
                  </div>
                </div>
              </Card>
            ))}
          </div>

          {/* View all link */}
          <div className="mt-12 text-center">
            <Button variant="outline" size="lg" asChild>
              <Link href="/projects">
                View All Projects →
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          FOOTER CTA: Simple call to action
          ═══════════════════════════════════════════════════════════════ */}
      <section className="relative py-24 px-4 sm:px-6 lg:px-8 bg-[#0A0A0A]/50 border-t border-border/50">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-2xl sm:text-3xl font-semibold mb-6">
            Built something? Show Buffalo.
          </p>
          <p className="text-base text-muted-foreground mb-8">
            Add your project in 30 seconds. Free, always.
          </p>
          <Button size="lg" asChild>
            <Link href="/signup">Add Your Project</Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
