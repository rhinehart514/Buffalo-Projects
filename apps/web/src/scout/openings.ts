import { companyFactsOf, type RecordProject } from "@buffalo/schema";

import type { ScoutKind, ScoutLook, ScoutOpening } from "./contracts";

import type { PublishedEvent } from "@/events/schema";
import { searchEvents } from "@/events/search";
import { fundingProgramPath, listOpenFunding } from "@/funding/catalog";
import type { FundingProgram } from "@/funding/contracts";
import {
  FUNDING_FIT_LABELS,
  type FundingAnswers,
  fundingFit,
} from "@/funding/fit";
import { fundingAnswersOf } from "@/funding/projectPacket";
import { isEmployerNameOptedOut } from "@/jobs/employerOptOuts";
import { eventPath } from "@/lib/pagePaths";
import { agentPageUrl } from "@/lib/publicPages";
import {
  AWARD_WORDS,
  findPurchases,
  type Purchase,
  PURCHASES_READ_ON,
  purchaseSourceUrl,
} from "@/publicRecords/purchases";
import {
  listSellingPlaces,
  sellingPlacePath,
  type PlaceToday,
} from "@/selling/catalog";
import { SELLING_MAKE_LABELS } from "@/selling/contracts";
import { markOf } from "@/week/news";

/**
 * What fits a project's scout today. Every fact is one its source states; a
 * match is a stated rule, a stated kind of goods or the person's own words
 * found on a listing, never a guess about whether they would get in. Pure, so
 * tests hold it.
 */

/** An opening, with what tells this opening of it from the last one. */
export interface Standing extends ScoutOpening {
  /** Changes when it opens again: a new deadline, season or year. */
  readonly mark: string;
}

export interface ScoutSources {
  readonly events: readonly PublishedEvent[];
  /** The live lists unless a test names its own. */
  readonly programs?: readonly FundingProgram[] | undefined;
  readonly places?: readonly PlaceToday[] | undefined;
  readonly purchases?: readonly Purchase[] | undefined;
}

const MARK = 8;

const opening = (value: ScoutOpening, ...edition: string[]): Standing => ({
  ...value,
  mark: markOf(MARK, value.key, ...edition),
});

const dollars = (amount: number) => `$${amount.toLocaleString("en-US")}`;

/** Only for some lines of work, when they haven't said which is theirs. */
const oneField = ({ rules }: FundingProgram, { sector }: FundingAnswers) =>
  !sector && rules.some(({ kind }) => kind === "sector");

function money(
  project: Pick<RecordProject, "brief">,
  today: string,
  { programs }: ScoutSources,
): Standing[] {
  const answers = fundingAnswersOf(companyFactsOf(project.brief).facts, today);
  // Soonest deadline first, as the list keeps them.
  const open = listOpenFunding(today, programs);
  return [
    ...open.filter((program) => !oneField(program, answers)),
    ...open.filter((program) => oneField(program, answers)),
  ].flatMap((program) => {
    const fit = fundingFit(program, answers);
    if (program.status === "upcoming" || fit.state === "not-for-you") {
      return [];
    }
    return [
      opening(
        {
          key: `money:${program.id}`,
          kind: "money",
          title: program.name,
          organization: program.organizer.name,
          url: agentPageUrl(fundingProgramPath(program.id)),
          sourceUrl: program.sourceUrl,
          facts: [
            ...program.facts.flatMap(({ field, text }) =>
              field === "award" ? [text] : [],
            ),
            fit.state === "unknown"
              ? `Check first: ${fit.checks
                  .filter(({ state }) => state === "unknown")
                  .map(({ line }) => line)
                  .join(" ")}`
              : FUNDING_FIT_LABELS[fit.state],
          ],
          closesOn: program.deadline,
          checkedAt: program.checkedAt,
        },
        program.deadline ?? "",
      ),
    ];
  });
}

function places(
  { goods }: ScoutLook,
  today: string,
  { places: listed = listSellingPlaces(today) }: ScoutSources,
): Standing[] {
  return listed
    .filter(
      (place) =>
        place.status === "taking" && (!goods || place.makes.includes(goods)),
    )
    .map((place) =>
      opening(
        {
          key: `place:${place.id}`,
          kind: "place",
          title: place.name,
          organization: place.name,
          url: agentPageUrl(sellingPlacePath(place.id)),
          sourceUrl:
            place.answer?.source.kind === "page"
              ? place.answer.source.url
              : null,
          facts: [
            "Taking new makers",
            ...(goods
              ? [`Takes ${SELLING_MAKE_LABELS[goods].toLowerCase()}`]
              : []),
            place.towns.join(", "),
          ].filter(Boolean),
          closesOn: place.answer?.deadline ?? null,
          checkedAt: place.checkedAt,
        },
        place.answer?.deadline ?? "",
        place.answer?.season?.until ?? "",
      ),
    );
}

function eventsFor(
  { eventWords }: ScoutLook,
  today: string,
  { events }: ScoutSources,
): Standing[] {
  // One event several phrases find, or listed once a date, is one opening.
  const found = new Map<string, { at: string; standing: Standing }>();
  for (const text of eventWords) {
    const { matches } = searchEvents(events, {
      text,
      from: today,
      to: null,
      host: null,
      type: null,
      offset: 0,
      limit: Infinity,
    });
    for (const { event, nextDate } of matches) {
      const same = markOf(16, event.seriesId, event.name.trim().toLowerCase());
      const held = found.get(same);
      if (held && held.at <= nextDate) {
        continue;
      }
      found.set(same, {
        at: nextDate,
        standing: opening(
          {
            key: `event:${same}`,
            kind: "event",
            title: event.name,
            organization: event.host,
            url: agentPageUrl(eventPath(event.id)),
            sourceUrl: event.sourceUrl,
            facts: [
              event.dateOrCadence,
              event.venue,
              `Matches “${text}”`,
            ].filter(Boolean),
            closesOn: nextDate,
            checkedAt: event.checkedAt,
          },
          nextDate.slice(0, 4),
        ),
      });
    }
  }
  return [...found.values()]
    .sort((a, b) => a.at.localeCompare(b.at))
    .map(({ standing }) => standing);
}

function buyers(
  { buyerWords }: ScoutLook,
  _today: string,
  { purchases }: ScoutSources,
): Standing[] {
  return findPurchases(buyerWords, purchases)
    .filter(({ buyer }) => !isEmployerNameOptedOut(buyer))
    .map((purchase) =>
      opening(
        {
          key: `buyer:${markOf(16, purchase.buyer, purchase.what.toLowerCase())}`,
          kind: "buyer",
          title: purchase.what,
          organization: purchase.buyer,
          url: null,
          sourceUrl: purchaseSourceUrl(purchase),
          facts: [
            `Spent ${dollars(purchase.amountUsd)} in fiscal ${purchase.year}`,
            AWARD_WORDS[purchase.award],
            "A past purchase, not an open request",
          ],
          closesOn: null,
          checkedAt: PURCHASES_READ_ON,
        },
        String(purchase.year),
      ),
    );
}

/** Everything that fits today, a kind at a time in the order asked for. */
export function standingOpenings(
  project: Pick<RecordProject, "brief">,
  look: ScoutLook,
  today: string,
  sources: ScoutSources,
): Standing[] {
  const read: Record<ScoutKind, () => Standing[]> = {
    money: () => money(project, today, sources),
    place: () => places(look, today, sources),
    event: () => eventsFor(look, today, sources),
    buyer: () => buyers(look, today, sources),
  };
  return [...new Set(look.kinds)].flatMap((kind) => read[kind]());
}
