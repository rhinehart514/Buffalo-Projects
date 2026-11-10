// The parts of Home that are drawn rather than listed: the headline figures,
// the ladder of what a person can sell into, and the shared calendar of
// everything between them and anyone else. Pure.

import type { HomeWallModel } from "./contracts";

import type { Figure } from "@/components/composition/Figures";
import type { Rung } from "@/components/composition/Reach";
import type { Track, TrackDay } from "@/components/composition/Tracks";
import type { OpenDoor } from "@/doors/open";
import type { Exchange } from "@/exchanges/contracts";
import { isClosed, isOverdue, payDue, turn } from "@/exchanges/core";
import { PAPER_WORDS } from "@/papers/contracts";

const DAY_MS = 86_400_000;
/** Days shown either side of today on the calendar. */
export const TRACK_REACH_DAYS = 21;

const DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "America/New_York",
});

const READ = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

const dollars = (cents: number) =>
  (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });

export function composeReach(doors: readonly OpenDoor[]): Rung[] {
  return doors
    .flatMap(({ door, missing, old }) =>
      door.ceilingUsd === undefined || old
        ? []
        : [
            {
              id: door.id,
              who: door.who,
              figure: door.worth,
              amountUsd: door.ceilingUsd,
              ready: missing.length === 0,
              missing:
                missing.length > 0
                  ? `Needs ${missing.map((paper) => PAPER_WORDS[paper].inline).join(", ")}`
                  : undefined,
              source: `${door.source.name}, read ${READ.format(new Date(`${door.source.readOn}T12:00:00Z`))}`,
              href: door.source.url,
            },
          ],
    )
    .sort((a, b) => a.amountUsd - b.amountUsd);
}

const STATE: Record<ReturnType<typeof turn>, string> = {
  yours: "your move",
  theirs: "their move",
  nobody: "done",
};

export function composeTracks(
  exchanges: readonly Exchange[],
  nowMs: number,
): { tracks: Track[]; todayIndex: number; marks: string[] } {
  const span = TRACK_REACH_DAYS * 2 + 1;
  const index = (iso: string) =>
    TRACK_REACH_DAYS + Math.round((Date.parse(iso) - nowMs) / DAY_MS);
  const tracks = exchanges
    .filter((exchange) => !isClosed(exchange) || index(exchange.updatedAt) >= 0)
    .map((exchange): Track => {
      const days = Array<TrackDay>(span).fill("");
      for (const move of exchange.moves) {
        const at = index(move.at);
        if (at >= 0 && at < span) {
          days[at] = move.by === "you" ? "you" : "them";
        }
      }
      const due = payDue(exchange);
      if (due && exchange.moves.at(-1)?.did === "delivered") {
        const at = index(due);
        if (isOverdue(exchange, nowMs)) {
          for (let day = Math.max(0, at); day < TRACK_REACH_DAYS; day += 1) {
            days[day] = "late";
          }
        } else if (at < span) {
          days[at] = "due";
        }
      }
      return {
        id: exchange.id,
        who: exchange.with.name,
        subject: exchange.subject,
        days,
        figure: exchange.terms
          ? dollars(exchange.terms.amountCents)
          : undefined,
        state: STATE[turn(exchange, nowMs)],
      };
    });
  return {
    tracks,
    todayIndex: TRACK_REACH_DAYS,
    marks: [-TRACK_REACH_DAYS, 0, TRACK_REACH_DAYS].map((offset) =>
      offset === 0 ? "Today" : DAY.format(nowMs + offset * DAY_MS),
    ),
  };
}

/** The four numbers that sum Home up. */
export function composeFigures(input: {
  readonly doors: readonly OpenDoor[];
  readonly exchanges: readonly Exchange[];
  readonly papers: HomeWallModel["open"]["papers"];
  readonly holding: number;
  readonly broken: number;
  readonly nowMs: number;
}): Figure[] {
  const ready = input.doors.filter((item) => item.missing.length === 0).length;
  const unpaid = input.exchanges.filter(
    (exchange) => exchange.moves.at(-1)?.did === "delivered" && exchange.terms,
  );
  const owed = unpaid.reduce(
    (sum, exchange) => sum + (exchange.terms?.amountCents ?? 0),
    0,
  );
  const late = unpaid.filter((exchange) => isOverdue(exchange, input.nowMs));
  const nextDue = unpaid
    .map((exchange) => payDue(exchange))
    .filter((due): due is string => due !== null)
    .sort()[0];
  const waiting = input.exchanges.filter(
    (exchange) => turn(exchange, input.nowMs) === "theirs",
  ).length;
  const held = input.papers.filter((paper) => paper.held).length;
  return [
    {
      caption: "Open to you",
      value: String(input.doors.length),
      sub:
        input.doors.length === 0
          ? "Say what you’re after"
          : `${ready} ready now`,
    },
    {
      caption: "Owed to you",
      value: dollars(owed),
      sub:
        late.length > 0
          ? `${late.length} late`
          : nextDue
            ? `Due ${DAY.format(new Date(nextDue))}`
            : "Nothing delivered and unpaid",
    },
    {
      caption: "Waiting on them",
      value: String(waiting),
      sub: waiting === 0 ? "Nothing out" : undefined,
    },
    input.papers.length > 0
      ? {
          caption: "Papers held",
          value: `${held} of ${input.papers.length}`,
          sub: held === input.papers.length ? "Nothing missing" : undefined,
        }
      : {
          caption: "Facts that hold",
          value: String(input.holding),
          sub: input.broken > 0 ? `${input.broken} broke` : undefined,
        },
  ];
}
