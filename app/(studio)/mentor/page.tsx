import type { Metadata } from "next";

import { PagePlaceholder } from "@/components/common/PagePlaceholder";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Mentor Mode • Buffalo Projects",
  description:
    "Qualified mentors triage Buffalo projects by stage, asks, proof signals, and freshness.",
};

export default function MentorModePage() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-16 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
            Mentor Mode
          </p>
          <h1 className="font-display text-3xl text-foreground sm:text-4xl">
            Triage qualified projects
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
            Filter by stage, ask, proof, and freshness. Shortlist teams, leave
            60-second notes, and offer intros in one flow.
          </p>
        </div>
        <Button className="rounded-full px-5">Save filter</Button>
      </header>
      <PagePlaceholder
        title="Mentor feed shipping next"
        description="We’re wiring the ranking function, shortlist state, and intro offer flow for Mentor Mode. Once complete, mentors can triage the latest Buffalo projects in minutes."
      />
    </div>
  );
}
