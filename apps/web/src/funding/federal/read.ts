import {
  FUNDING_SOURCES,
  type FundingSnapshot,
  type SourceRead,
} from "./contracts";
import {
  fundingWindow,
  readOpenSmallBusinessCalls,
  readWnyBuyers,
  readWnyPrograms,
  readWnySmallBusinessAwards,
  type FundingFetch,
} from "./fetchers";
import { joinCalls } from "./model";

import { isEmployerNameOptedOut } from "@/jobs/employerOptOuts";

/** How many of the largest awards to keep per kind. */
const AWARD_LIMIT = 40;

async function settle<T>(
  load: () => Promise<T>,
): Promise<{ ok: true; value: T } | { ok: false; problem: string }> {
  try {
    return { ok: true, value: await load() };
  } catch (first) {
    try {
      return { ok: true, value: await load() };
    } catch {
      return {
        ok: false,
        problem:
          first instanceof Error ? first.message : "The source did not answer",
      };
    }
  }
}

/**
 * One read of both sources. A source that fails leaves its part empty and
 * says so in `sources`; the other still publishes. Nothing is carried over
 * from an earlier read, so an empty part never passes for "none".
 */
export async function loadFundingSnapshot(
  fetcher: FundingFetch,
  now: Date = new Date(),
): Promise<FundingSnapshot> {
  const window = fundingWindow(now);
  const [programs, buyers, grants, contracts, calls] = await Promise.all([
    settle(() => readWnyPrograms(fetcher, window)),
    settle(() => readWnyBuyers(fetcher, window)),
    settle(() =>
      readWnySmallBusinessAwards(fetcher, window, "grant", AWARD_LIMIT),
    ),
    settle(() =>
      readWnySmallBusinessAwards(fetcher, window, "contract", AWARD_LIMIT),
    ),
    settle(() => readOpenSmallBusinessCalls(fetcher)),
  ]);

  const usaspendingFailures = [programs, buyers, grants, contracts].flatMap(
    (part) => (part.ok ? [] : [part.problem]),
  );
  const sources: SourceRead[] = [
    {
      id: "usaspending",
      name: FUNDING_SOURCES.usaspending.name,
      url: FUNDING_SOURCES.usaspending.url,
      ok: usaspendingFailures.length === 0,
      problem: usaspendingFailures[0] ?? null,
    },
    {
      id: "grantsGov",
      name: FUNDING_SOURCES.grantsGov.name,
      url: FUNDING_SOURCES.grantsGov.url,
      ok: calls.ok,
      problem: calls.ok ? null : calls.problem,
    },
  ];
  const programValue = programs.ok
    ? programs.value
    : { all: [], smallBusiness: [] };
  const programNames = new Map(
    programValue.all.map((program) => [program.code, program.name]),
  );
  const awards = [
    ...(grants.ok ? grants.value : []),
    ...(contracts.ok ? contracts.value : []),
  ]
    .filter((award) => !isEmployerNameOptedOut(award.recipient))
    .map((award) =>
      award.program && !award.program.name
        ? {
            ...award,
            program: {
              code: award.program.code,
              name: programNames.get(award.program.code) ?? "",
            },
          }
        : award,
    );

  return {
    checkedAt: now.toISOString(),
    window,
    sources,
    calls: calls.ok ? joinCalls(calls.value, programValue) : [],
    grantPrograms: [...programValue.all].sort(
      (a, b) => b.amountUsd - a.amountUsd,
    ),
    smallBusinessGrantPrograms: [...programValue.smallBusiness].sort(
      (a, b) => b.amountUsd - a.amountUsd,
    ),
    buyers: buyers.ok ? buyers.value.agencies : [],
    industries: buyers.ok ? buyers.value.industries : [],
    awards,
  };
}
