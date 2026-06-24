"use client";

/**
 * MemberRoomSection — the cohort loop once the builder is IN a room.
 *
 * Shown when membership is matched/active. The record stays the daily home; this
 * is the second loop made concrete: the cohort the builder belongs to, when it
 * next meets and who's speaking, and the room itself (the people, resolved from
 * memberships through `identities`, with the builder marked "You").
 *
 * Honest by design: speaker, focus, and session only render when the operator
 * has actually set them — never a fabricated agenda or a placeholder speaker.
 * Blue (text-success) is rationed to the live next-session marker.
 */

import { CalendarDays } from "lucide-react";

import { AvatarChip, Badge, StatusGlyph } from "@/components/ui-next";
import type { CohortContext } from "@/services/cohortContextService";
import type { BuilderSummary } from "@/services/domainService";
import type { Cohort, CohortSession, Membership } from "@/types/domain";

const CADENCE_LABEL: Record<Cohort["cadence"], string> = {
  weekly: "Weekly",
  biweekly: "Every other week",
};

function formatSessionTime(date: Date): string {
  return date.toLocaleString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function NextSession({ session }: { session: CohortSession }) {
  const speaker = session.speaker;
  return (
    <div className="rounded-overlay border border-border bg-muted/30 p-4">
      <div className="flex items-center gap-2">
        <StatusGlyph status="live" size="sm" />
        <span className="text-[11px] font-medium uppercase tracking-wide text-foreground-tertiary">
          Next session
        </span>
      </div>
      <p className="mt-2 flex items-center gap-2 text-[14px] font-medium text-foreground">
        <CalendarDays
          aria-hidden
          size={15}
          className="shrink-0 text-foreground-tertiary"
        />
        {formatSessionTime(session.scheduledAt)}
      </p>
      {session.focus ? (
        <p className="mt-1.5 text-[13px] leading-6 text-foreground-secondary">
          {session.focus}
        </p>
      ) : null}
      {speaker ? (
        <div className="mt-3 border-t border-border pt-3">
          <p className="text-[13.5px] font-medium text-foreground">
            {speaker.name}
          </p>
          <p className="mt-0.5 text-[12.5px] leading-5 text-foreground-secondary">
            {speaker.didIt}
          </p>
        </div>
      ) : null}
    </div>
  );
}

export function MemberRoomSection({
  context,
  selfBuilderId,
}: {
  context: CohortContext;
  /** The signed-in builder's id, so they're marked "You" in the room. */
  selfBuilderId: string;
}) {
  const { cohort, members, nextSession, identities } = context;
  if (!cohort) {
    return null;
  }

  // Resolve each membership into a renderable person; drop any that can't
  // resolve a name (never render an anonymous chip). Self sorts first.
  const people = members
    .map((m: Membership) => ({
      membership: m,
      identity: identities[m.builderId] as BuilderSummary | undefined,
    }))
    .filter((p) => Boolean(p.identity?.name))
    .sort((a, b) => {
      if (a.membership.builderId === selfBuilderId) {
        return -1;
      }
      if (b.membership.builderId === selfBuilderId) {
        return 1;
      }
      return 0;
    });

  return (
    <section aria-label="Your cohort" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow">Your cohort · the room you build with</p>
          <h2 className="mt-1.5 text-[18px] font-semibold leading-tight text-foreground">
            {cohort.name}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary" appearance="light">
            {CADENCE_LABEL[cohort.cadence]}
          </Badge>
          <Badge variant="secondary" appearance="light">
            {people.length} {people.length === 1 ? "builder" : "builders"}
          </Badge>
        </div>
      </div>

      <div className="rounded-card border border-border bg-card p-5">
        {nextSession ? (
          <NextSession session={nextSession} />
        ) : (
          <div className="flex items-start gap-3">
            <span className="mt-0.5 shrink-0">
              <StatusGlyph status="queued" size="md" />
            </span>
            <div className="min-w-0">
              <p className="text-[14px] font-medium text-foreground">
                The next session is being scheduled
              </p>
              <p className="mt-1 text-[13px] leading-6 text-foreground-secondary">
                When your facilitator sets the time and speaker, it shows up
                here.
              </p>
            </div>
          </div>
        )}

        <div className="mt-5 border-t border-border pt-4">
          <p className="text-[11px] font-medium uppercase tracking-wide text-foreground-tertiary">
            The room
          </p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {people.map(({ membership, identity }) => {
              const isSelf = membership.builderId === selfBuilderId;
              const name = identity?.name ?? "Builder";
              return (
                <li key={membership.id}>
                  <AvatarChip
                    name={isSelf ? `${name} (You)` : name}
                    {...(identity?.avatarUrl
                      ? { avatarUrl: identity.avatarUrl }
                      : {})}
                    {...(isSelf ? { selected: true } : {})}
                  />
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
