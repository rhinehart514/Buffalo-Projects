"use client";

import { m } from "framer-motion";

import { blurIn, butterTransition } from "@/lib/animations";

export function OpportunitiesTeaser({ tags }: { tags: string[] }) {
  const displayTags =
    tags.length > 0 ? tags.slice(0, 3) : ["React", "Next.js", "AI"];

  return (
    <m.div
      variants={blurIn}
      initial="initial"
      animate="animate"
      transition={butterTransition}
      className="rounded-xl border border-primary/20 bg-gradient-to-br from-primary/[0.04] to-primary/[0.01] p-8 text-center"
    >
      <h2 className="text-lg font-bold text-foreground mb-2">
        We match opportunities to your project page tags
      </h2>
      <div className="flex items-center justify-center gap-2 mt-4">
        <span className="text-xs text-muted-foreground">Your tags</span>
        <div className="flex gap-1.5">
          {displayTags.map((tag) => (
            <span
              key={tag}
              className="rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-[10px] font-medium text-primary"
            >
              {tag}
            </span>
          ))}
        </div>
        <span className="text-xs text-muted-foreground">&rarr;</span>
        <span className="text-xs text-foreground font-medium">
          3 internships, 2 jobs, 1 grant
        </span>
      </div>
    </m.div>
  );
}
