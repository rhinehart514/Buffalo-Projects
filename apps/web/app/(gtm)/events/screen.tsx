"use client";

import { m, type Variants } from "framer-motion";
import { type ReactNode, useMemo, useState } from "react";

import { ClaimButton } from "./_components/ClaimCapture";
import { DeckRail, type RailDestination } from "./_components/DeckRail";
import { FamilyCard } from "./_components/FamilyCard";
import { MonthCalendar } from "./_components/MonthCalendar";
import { RecurringBand } from "./_components/RecurringBand";
import { cadenceBucket, type Family, todayIso } from "./_components/shared";
import { SpaceCanvas, SpaceHeader } from "./_components/SpaceCanvas";

import {
  BRAND_BLUE,
  ECOSYSTEM_GROUPS,
  type EcosystemGroupId,
  ROOMS,
  type Room,
} from "@/data/buffalo-events";
import { EASE } from "@/lib/animations";

const gridVariants: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.025 } },
};

const PURPOSE =
  "A seasonal map of the Buffalo rooms where builders ship — so projects don't disappear after the event ends. Buffalo Projects opens Monday, June 1.";

function MobileWordmark() {
  return (
    <div className="flex items-center justify-between gap-2 px-6 pt-4 md:hidden">
      <div className="flex items-center gap-1.5 text-[14px] font-semibold tracking-tight text-foreground">
        Buffalo Projects
        <span
          aria-hidden
          className="inline-block h-[5px] w-[5px] rounded-full"
          style={{ backgroundColor: BRAND_BLUE }}
        />
      </div>
      <span
        className="rounded-full border px-2 py-0.5 text-[9.5px] font-medium uppercase tracking-wide"
        style={{
          borderColor: `${BRAND_BLUE}59`,
          color: BRAND_BLUE,
          backgroundColor: `${BRAND_BLUE}1a`,
        }}
      >
        Seasonal · Spring 2026
      </span>
    </div>
  );
}

export function EventsScreen() {
  const [active, setActive] = useState<string>(ECOSYSTEM_GROUPS[0]!.id);

  const today = useMemo(() => todayIso(), []);

  // Build families: group instances by event family, pick the dominant
  // ecosystem group, sort instances newest-first, capture a primary sourceUrl.
  const allFamilies = useMemo<Family[]>(() => {
    const map = new Map<string, Room[]>();
    for (const room of ROOMS) {
      const list = map.get(room.eventFamily) ?? [];
      list.push(room);
      map.set(room.eventFamily, list);
    }
    const families: Family[] = [];
    for (const [family, instances] of map) {
      const counts = new Map<EcosystemGroupId, number>();
      for (const r of instances) {
        counts.set(r.ecosystemGroup, (counts.get(r.ecosystemGroup) ?? 0) + 1);
      }
      let dominant = instances[0]!.ecosystemGroup;
      let best = -1;
      for (const meta of ECOSYSTEM_GROUPS) {
        const c = counts.get(meta.id) ?? 0;
        if (c > best) {
          best = c;
          dominant = meta.id;
        }
      }
      const sorted = instances
        .slice()
        .sort((a, b) => (b.startDate ?? "").localeCompare(a.startDate ?? ""));
      const sourceUrl = sorted.find((r) => r.sourceUrl)?.sourceUrl ?? null;
      families.push({ family, dominant, instances: sorted, sourceUrl });
    }
    return families;
  }, []);

  const familiesByGroup = useMemo(() => {
    const map = new Map<EcosystemGroupId, Family[]>();
    for (const meta of ECOSYSTEM_GROUPS) {
      map.set(meta.id, []);
    }
    for (const f of allFamilies) {
      map.get(f.dominant)!.push(f);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.family.localeCompare(b.family));
    }
    return map;
  }, [allFamilies]);

  const { dated, recurring } = useMemo(() => {
    const d: Room[] = [];
    const r: Room[] = [];
    for (const room of ROOMS) {
      if (room.startDate && cadenceBucket(room, today) !== "recurring") {
        d.push(room);
      } else {
        r.push(room);
      }
    }
    r.sort((a, b) => a.name.localeCompare(b.name));
    return { dated: d, recurring: r };
  }, [today]);

  const groupDests = useMemo<RailDestination[]>(
    () =>
      ECOSYSTEM_GROUPS.map((meta) => ({
        id: meta.id,
        label: meta.label,
        hue: meta.hue,
        count: familiesByGroup.get(meta.id)!.length,
      })),
    [familiesByGroup],
  );

  const activeGroup = ECOSYSTEM_GROUPS.find((g) => g.id === active);

  let spaceContent: ReactNode;
  let spaceHue = BRAND_BLUE;
  let tinted = true;

  if (activeGroup) {
    spaceHue = activeGroup.hue;
    const families = familiesByGroup.get(activeGroup.id)!;
    spaceContent = (
      <>
        <SpaceHeader
          title={activeGroup.label}
          blurb={activeGroup.blurb}
          hue={activeGroup.hue}
        />
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-9 pt-1 md:px-9">
          {families.length > 0 ? (
            <m.div
              variants={gridVariants}
              initial="hidden"
              animate="show"
              className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3"
            >
              {families.map((f) => (
                <FamilyCard key={f.family} family={f} />
              ))}
            </m.div>
          ) : (
            <p className="text-[13.5px] text-foreground-secondary">
              No families mapped to this room yet.
            </p>
          )}
        </div>
      </>
    );
  } else if (active === "calendar") {
    spaceHue = BRAND_BLUE;
    spaceContent = (
      <>
        <SpaceHeader
          title="Calendar"
          blurb="Every room's dated events, one bounded month. Defaults to June 2026 — launch month."
          hue={BRAND_BLUE}
        />
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-9 pt-1 md:px-9">
          <MonthCalendar dated={dated} defaultYm="2026-06" />
          <RecurringBand recurring={recurring} />
        </div>
      </>
    );
  } else {
    // suggest
    tinted = false;
    spaceHue = BRAND_BLUE;
    spaceContent = (
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto px-6 py-9">
        <m.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: EASE.out }}
          className="w-full max-w-sm rounded-card border border-white/10 bg-white/[0.04] p-7 backdrop-blur-md"
        >
          <h1 className="text-[20px] font-semibold tracking-tight text-foreground">
            Claim a room — or suggest one
          </h1>
          <p className="mt-2 text-[13px] leading-relaxed text-foreground-secondary">
            Tell us which room is yours, or point us at one we&apos;re missing.
            Claiming tags you for follow-up only — it never attaches you to a
            project or page.
          </p>
          <div className="mt-5 flex flex-col gap-2.5">
            <ClaimButton
              target={{ kind: "suggest" }}
              label="Suggest an event"
              size="sm"
              className="w-full justify-center"
            />
            <ClaimButton
              target={{ kind: "notify" }}
              label="Notify me when more opens"
              size="sm"
              variant="ghost"
              className="w-full justify-center"
            />
          </div>
        </m.div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col-reverse md:flex-row">
      <DeckRail groupDests={groupDests} active={active} onSelect={setActive} />
      <div className="flex min-h-0 flex-1 flex-col">
        <MobileWordmark />
        {/* purpose statement — honest, seasonal framing on every space */}
        <p className="shrink-0 px-6 pt-3 text-[11.5px] leading-relaxed text-foreground-tertiary md:px-9 md:pt-3">
          {PURPOSE}
        </p>
        <SpaceCanvas spaceKey={active} hue={spaceHue} tinted={tinted}>
          {spaceContent}
        </SpaceCanvas>
      </div>
    </div>
  );
}
