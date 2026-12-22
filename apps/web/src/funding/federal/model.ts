import type {
  Award,
  Buyer,
  FundingSnapshot,
  OpenCall,
  Program,
} from "./contracts";
import type { RawOpenCall } from "./fetchers";

/**
 * The join this page exists for: an open federal call is worth a WNY
 * builder's attention first when its own Assistance Listings have already
 * paid WNY small businesses, then when they have paid anyone in WNY. Both
 * sides are the sources' own figures; nothing is scored beyond that order.
 */
export function joinCalls(
  calls: readonly RawOpenCall[],
  programs: { all: readonly Program[]; smallBusiness: readonly Program[] },
): OpenCall[] {
  const all = new Map(programs.all.map((program) => [program.code, program]));
  const small = new Map(
    programs.smallBusiness.map((program) => [program.code, program]),
  );
  return calls.map((call) => {
    const listings = [...new Set(call.assistanceListings)];
    const matched = listings.flatMap((code) => {
      const program = all.get(code);
      return program ? [program] : [];
    });
    return {
      id: call.id,
      number: call.number,
      title: call.title,
      agency: call.agency,
      status: call.status,
      openDate: call.openDate,
      closeDate: call.closeDate,
      assistanceListings: listings,
      url: `https://www.grants.gov/search-results-detail/${encodeURIComponent(call.id)}`,
      wny: {
        // The three largest name the record; the sums below use every match.
        programs: [...matched]
          .sort((a, b) => b.amountUsd - a.amountUsd)
          .slice(0, 3),
        smallBusinessUsd: listings.reduce(
          (sum, code) => sum + (small.get(code)?.amountUsd ?? 0),
          0,
        ),
        anyRecipientUsd: matched.reduce(
          (sum, program) => sum + program.amountUsd,
          0,
        ),
      },
    };
  });
}

export type CallTier = "small-business-wins" | "wny-wins" | "no-wny-record";

export function callTier(call: OpenCall): CallTier {
  if (call.wny.smallBusinessUsd > 0) {
    return "small-business-wins";
  }
  return call.wny.anyRecipientUsd > 0 ? "wny-wins" : "no-wny-record";
}

const TIER_ORDER: Record<CallTier, number> = {
  "small-business-wins": 0,
  "wny-wins": 1,
  "no-wny-record": 2,
};

/** A call written for small businesses says so in its own title. */
const SMALL_BUSINESS_TITLE =
  /\b(?:SBIR|STTR|small business(?:es)?|Small Business Innovation|Small Business Technology Transfer)\b/iu;

export function namesSmallBusiness(call: Pick<OpenCall, "title">): boolean {
  return SMALL_BUSINESS_TITLE.test(call.title);
}

/** Making and selling things, in a call's own title. */
const BUILDING_TITLE =
  /\b(?:technolog(?:y|ies)|manufacturing|robotics|software|semiconductors?|entrepreneurs?|startups?|commercialization)\b/iu;
/** A grant to a research lab names its NIH mechanism: "(R01 Clinical Trial Optional)". */
const LAB_GRANT_TITLE = /\b(?:[A-Z]{1,2}\d{1,2}|clinical trials?)\b/u;

/**
 * The calls a builder here would open, by title alone: the ones written for
 * small businesses (SBIR, STTR), then technology and manufacturing calls that
 * aren't lab grants, each with the soonest deadline first.
 */
export function callsForBuilders(calls: readonly OpenCall[]): OpenCall[] {
  return calls
    .filter(
      (call) =>
        namesSmallBusiness(call) ||
        (BUILDING_TITLE.test(call.title) && !LAB_GRANT_TITLE.test(call.title)),
    )
    .sort(
      (a, b) =>
        Number(namesSmallBusiness(b)) - Number(namesSmallBusiness(a)) ||
        (a.closeDate ?? "9999-12-31").localeCompare(
          b.closeDate ?? "9999-12-31",
        ),
    );
}

/** Small-business wins first, then any WNY wins; within each, calls titled for small businesses, then the deadline that comes first, posted before forecast. */
export function rankCalls(calls: readonly OpenCall[]): OpenCall[] {
  return [...calls].sort((a, b) => {
    const tier = TIER_ORDER[callTier(a)] - TIER_ORDER[callTier(b)];
    if (tier !== 0) {
      return tier;
    }
    const titled =
      Number(namesSmallBusiness(b)) - Number(namesSmallBusiness(a));
    if (titled !== 0) {
      return titled;
    }
    if (a.status !== b.status) {
      return a.status === "posted" ? -1 : 1;
    }
    const closeA = a.closeDate ?? "9999-12-31";
    const closeB = b.closeDate ?? "9999-12-31";
    if (closeA !== closeB) {
      return closeA < closeB ? -1 : 1;
    }
    return b.wny.anyRecipientUsd - a.wny.anyRecipientUsd;
  });
}

/** A call whose stated deadline has passed is not open, whatever its status says. */
export function stillOpen(call: OpenCall, today: string): boolean {
  return call.closeDate === null || call.closeDate >= today;
}

export interface CallQuery {
  readonly query?: string | undefined;
  readonly agency?: string | undefined;
  readonly tier?: "small-business-wins" | "wny-wins" | "all" | undefined;
  readonly closingBy?: string | undefined;
  readonly status?: "posted" | "forecasted" | "all" | undefined;
}

function words(value: string): string[] {
  return value
    .toLowerCase()
    .split(/[^\p{L}\p{N}.]+/u)
    .filter((word) => word.length > 1);
}

export function matchesWords(
  haystack: string,
  query: string | undefined,
): boolean {
  if (!query?.trim()) {
    return true;
  }
  const text = haystack.toLowerCase();
  return words(query).every((word) => text.includes(word));
}

export function filterCalls(
  calls: readonly OpenCall[],
  query: CallQuery,
  today: string,
): OpenCall[] {
  const tier = query.tier ?? "all";
  const status = query.status ?? "all";
  return rankCalls(
    calls.filter((call) => {
      if (!stillOpen(call, today)) {
        return false;
      }
      if (status !== "all" && call.status !== status) {
        return false;
      }
      if (tier === "small-business-wins" && callTier(call) !== tier) {
        return false;
      }
      if (tier === "wny-wins" && callTier(call) === "no-wny-record") {
        return false;
      }
      if (
        query.closingBy &&
        (call.closeDate === null || call.closeDate > query.closingBy)
      ) {
        return false;
      }
      if (query.agency && !matchesWords(call.agency, query.agency)) {
        return false;
      }
      return matchesWords(
        [
          call.title,
          call.number,
          call.agency,
          ...call.assistanceListings,
          ...call.wny.programs.map((program) => program.name),
        ].join(" "),
        query.query,
      );
    }),
  );
}

export function filterBuyers(
  buyers: readonly Buyer[],
  query: string | undefined,
): Buyer[] {
  return buyers
    .filter((buyer) => matchesWords(`${buyer.name} ${buyer.code}`, query))
    .sort((a, b) => b.amountUsd - a.amountUsd);
}

export function filterAwards(
  awards: readonly Award[],
  query: { query?: string | undefined; kind?: "grant" | "contract" | "all" },
): Award[] {
  const kind = query.kind ?? "all";
  return awards
    .filter((award) => kind === "all" || award.kind === kind)
    .filter((award) =>
      matchesWords(
        [
          award.recipient,
          award.agency,
          award.subAgency ?? "",
          award.description,
          award.program?.name ?? "",
          award.program?.code ?? "",
          award.city ?? "",
        ].join(" "),
        query.query,
      ),
    )
    .sort((a, b) => b.amountUsd - a.amountUsd);
}

/** Counts a reader can trust: open calls only, against today. */
export function summarize(snapshot: FundingSnapshot, today: string) {
  const open = snapshot.calls.filter((call) => stillOpen(call, today));
  return {
    openCalls: open.length,
    smallBusinessWinCalls: open.filter(
      (call) => callTier(call) === "small-business-wins",
    ).length,
    wnyWinCalls: open.filter((call) => callTier(call) !== "no-wny-record")
      .length,
    grantsToWnyUsd: snapshot.grantPrograms.reduce(
      (sum, program) => sum + program.amountUsd,
      0,
    ),
    contractsToWnySmallBusinessUsd: snapshot.buyers.reduce(
      (sum, buyer) => sum + buyer.amountUsd,
      0,
    ),
  };
}
