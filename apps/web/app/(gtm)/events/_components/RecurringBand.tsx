"use client";

import { m, type Variants } from "framer-motion";

import { ClaimButton } from "./ClaimCapture";

import { ECOSYSTEM_GROUP_BY_ID, type Room } from "@/data/buffalo-events";
import { EASE } from "@/lib/animations";

const listVariants: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.02 } },
};
const itemVariants: Variants = {
  hidden: { opacity: 0, y: 6 },
  show: { opacity: 1, y: 0, transition: { duration: 0.26, ease: EASE.out } },
};

export function RecurringBand({ recurring }: { recurring: Room[] }) {
  return (
    <section className="mt-5">
      <div className="mb-2 flex items-center gap-2.5">
        <h2 className="text-[12px] font-semibold uppercase tracking-wide text-foreground">
          Recurring / active rooms
        </h2>
        <span className="text-[11px] tabular-nums text-foreground-tertiary">
          {recurring.length}
        </span>
        <span className="hidden truncate text-[12px] text-foreground-tertiary lg:inline">
          · Ongoing rooms and rooms whose next date isn&apos;t pinned yet.
        </span>
      </div>
      <m.div
        variants={listVariants}
        initial="hidden"
        animate="show"
        className="overflow-hidden rounded-card border border-white/10 bg-white/[0.025] backdrop-blur-md"
      >
        {recurring.map((room) => {
          const group = ECOSYSTEM_GROUP_BY_ID[room.ecosystemGroup];
          return (
            <m.div
              key={room.id}
              variants={itemVariants}
              className="flex items-center gap-2.5 border-b border-white/[0.06] px-3 py-2.5 transition-colors last:border-b-0 hover:bg-white/[0.03]"
            >
              <span
                aria-hidden
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: group.hue }}
                title={group.label}
              />
              <span className="min-w-0 flex-1 truncate text-[13px] text-foreground">
                {room.name}
              </span>
              <span
                className="hidden shrink-0 truncate text-[12px] text-foreground-tertiary md:block md:max-w-[260px]"
                title={room.dateOrCadence}
              >
                {room.dateOrCadence}
              </span>
              <ClaimButton
                target={{
                  kind: "room",
                  eventId: room.id,
                  eventName: room.name,
                }}
                label="Claim"
                size="xs"
              />
            </m.div>
          );
        })}
      </m.div>
    </section>
  );
}
