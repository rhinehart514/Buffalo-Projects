"use client";

import type { ReactNode } from "react";

/**
 * /design — RecordHero, the authenticated hub's record-as-object header.
 *
 * Leads `/app` with the builder's record as ONE object: identity (who) above an
 * at-a-glance counter strip (how much). The VT_RECORD continuity `style` (owned
 * by the caller) morphs this identity into the public record frame across the
 * read/tend boundary. Presentational only — no clock read, no fetch — so it
 * renders here with honest sample data.
 */

import { Button, RecordHero, type RecordHeroStat } from "@/components/ui-next";

function DemoLabel({ children }: { children: ReactNode }) {
  return <p className="eyebrow-strong">{children}</p>;
}

const STATS: RecordHeroStat[] = [
  { value: 4, label: "Projects" },
  { value: 28, label: "Updates" },
  { value: "2d", label: "Last shipped" },
];

const HERO_ACTIONS = (
  <>
    <Button variant="ghost" size="sm">
      Settings
    </Button>
    <Button variant="secondary" size="sm">
      Your public page
    </Button>
  </>
);

export function RecordHeroDemos() {
  return (
    <div className="space-y-10">
      <p className="max-w-[68ch] text-[13px] leading-relaxed text-foreground-secondary">
        The hub header treats the record as one object — identity over an
        at-a-glance counter strip — so even a one-project record fills the frame
        with substance instead of a lone band over dead space. Two states below:
        a populated record and the graduate-from-empty single-project case.
      </p>

      <div className="space-y-3">
        <DemoLabel>populated · identity + counter strip + actions</DemoLabel>
        <RecordHero
          name="Jacob Rhinehart"
          track="builder"
          location="Buffalo"
          oneLiner="Building the default builder layer for Western New York."
          stats={STATS}
          actions={HERO_ACTIONS}
        />
      </div>

      <div className="space-y-3">
        <DemoLabel>
          graduating from empty · one project, still substantial
        </DemoLabel>
        <RecordHero
          name="Alan Soto"
          track="builder"
          location="Buffalo"
          stats={[
            { value: 1, label: "Projects" },
            { value: 3, label: "Updates" },
            { value: "5d", label: "Last shipped" },
          ]}
          actions={HERO_ACTIONS}
        />
      </div>
    </div>
  );
}
