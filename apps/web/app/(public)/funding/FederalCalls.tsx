"use client";

import { parseAsString, useQueryState } from "nuqs";
import { Suspense } from "react";

import { OutboundLink } from "@/components/common/OutboundLink";
import {
  DetailRow,
  DetailRows,
  DetailSection,
  DetailWord,
} from "@/components/patterns/Detail";
import { FUNDING_SOURCES } from "@/funding/federal/contracts";
import { matchesWords } from "@/funding/federal/model";

const SHOWN = 5;

export interface FederalCallRow {
  readonly id: string;
  readonly title: string;
  readonly url: string;
  /** "Closes Apr 5, 2027", or null when the call gives no deadline. */
  readonly closes: string | null;
  /** Who runs it, its number and what its programs already paid here. */
  readonly detail: string;
}

/** The first few open calls for builders, narrowed by the page's search. */
export function FederalCalls({ calls }: { calls: readonly FederalCallRow[] }) {
  return (
    <Suspense fallback={<CallList calls={calls} query="" />}>
      <SearchedCalls calls={calls} />
    </Suspense>
  );
}

function SearchedCalls({ calls }: { calls: readonly FederalCallRow[] }) {
  const [query] = useQueryState("q", parseAsString.withDefault(""));
  return <CallList calls={calls} query={query.trim()} />;
}

function CallList({
  calls,
  query,
}: {
  calls: readonly FederalCallRow[];
  query: string;
}) {
  const found = calls.filter((call) =>
    matchesWords(`${call.title} ${call.detail}`, query),
  );
  return (
    <DetailSection
      id="federal-calls"
      title="Open calls for builders, in programs WNY already wins"
      count={found.length}
    >
      {found.length > 0 ? (
        <DetailRows>
          {found.slice(0, SHOWN).map((call) => (
            <DetailRow
              key={call.id}
              title={
                <OutboundLink url={call.url} goPath={null}>
                  {call.title}
                </OutboundLink>
              }
              meta={
                call.closes ? (
                  <span>{call.closes}</span>
                ) : (
                  <DetailWord tone="quiet">No deadline given</DetailWord>
                )
              }
            >
              <p className="text-meta text-ink-2">{call.detail}</p>
            </DetailRow>
          ))}
        </DetailRows>
      ) : (
        <p className="text-meta text-ink-2">
          {query
            ? `None of these calls matches “${query}”.`
            : "No open call for builders names a program that paid WNY in this window."}
        </p>
      )}
      <p className="text-meta text-ink-2">
        {found.length > SHOWN
          ? `The ${SHOWN} that close soonest, small business calls first. `
          : null}
        <OutboundLink url={FUNDING_SOURCES.grantsGov.url} goPath={null}>
          See every open call on Grants.gov
        </OutboundLink>
      </p>
    </DetailSection>
  );
}
