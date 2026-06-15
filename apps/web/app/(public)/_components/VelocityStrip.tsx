"use client";

import Link from "next/link";

import { PRODUCT_RECORD_HANDLE, type ProductPush } from "./productRecord";

/**
 * VelocityStrip — the landing's proof block. The last few public pushes,
 * read live from Buffalo Projects' own builder record, the same record
 * machinery every builder gets. Recursive dogfood: the auto-populating
 * record the page sells is the thing rendering this strip.
 *
 * HONEST BY CONSTRUCTION: data comes only from published milestones on the
 * real record (server-fetched in page.tsx). No record, or no published
 * pushes → renders nothing. It never invents a push, a date, or a cadence.
 */

const DATE_FMT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "America/New_York",
});

function formatShipped(iso: string): string | null {
  const t = new Date(iso);
  return Number.isNaN(t.getTime()) ? null : DATE_FMT.format(t);
}

export function VelocityStrip({ pushes }: { pushes: ProductPush[] }) {
  if (pushes.length === 0) {
    return null;
  }

  return (
    <section className="border-t border-border">
      <div className="mx-auto flex max-w-[1180px] flex-col gap-5 px-6 py-10 md:flex-row md:items-baseline md:gap-14 md:px-10">
        <div className="flex shrink-0 items-baseline justify-between gap-3 md:w-[180px] md:flex-col md:gap-2">
          <p className="eyebrow">Shipped in public</p>
          <Link
            href={`/b/${PRODUCT_RECORD_HANDLE}`}
            className="font-mono text-[11px] text-foreground-secondary underline-offset-2 hover:text-foreground hover:underline"
          >
            the record →
          </Link>
        </div>
        <ul className="flex-1 divide-y divide-border">
          {pushes.map((push) => {
            const shipped = formatShipped(push.shippedAtIso);
            return (
              <li
                key={`${push.shippedAtIso}-${push.title}`}
                className="flex items-baseline gap-5 py-2.5 first:pt-0 last:pb-0"
              >
                <span className="w-[92px] shrink-0 font-mono text-[11px] tabular-nums text-foreground/60">
                  {shipped}
                </span>
                <a
                  href={push.href}
                  className="text-[14px] font-medium text-foreground underline-offset-4 hover:underline"
                >
                  {push.title}
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
