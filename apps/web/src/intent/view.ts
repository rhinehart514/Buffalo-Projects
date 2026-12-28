import { z } from "zod";

import type { Answer, Hit } from "./answer";
import type { Shelf } from "./match";

import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";

const foundSchema = z.object({
  kind: z
    .enum(["job", "event", "funding", "place", "step", "opening", "page"])
    .describe(
      "step: a permit, filing or course. opening: money, a room or a buyer read from its own page. page: somewhere to look it up",
    ),
  title: z.string(),
  by: z.string(),
  detail: z.string().describe("Only what the source says"),
  url: z.string(),
  source: z.string().nullable().describe("The owner's own page"),
  checked: z.string().nullable(),
  quote: z.string().nullable().describe("The source's own words"),
});
export const answerSchema = z.object({
  say: z.string(),
  exact: z
    .boolean()
    .describe("False: nothing matches, and `close` is only near it"),
  total: z.number(),
  found: z.array(foundSchema),
  close: z.array(foundSchema),
});
type Found = z.infer<typeof foundSchema>;

const here = (path: string) => new URL(path, PUBLIC_SITE_URL).toString();
const said = (...parts: (string | false | null | undefined)[]) =>
  parts.filter(Boolean).join(", ");

function view(hit: Hit, shelf: Shelf): Found {
  switch (hit.kind) {
    case "job": {
      const row = shelf.jobs[hit.i]!;
      return {
        kind: "job",
        title: row[0],
        by: row[1],
        detail: said(
          row[2],
          row[3] && `${row[3][0]} ${row[3][1]}`,
          row[9].length > 0 && `${row[9].join(" or ")} hours`,
          row[12] && `closes ${row[12]}`,
        ),
        url: here(row[16]),
        source: row[13] || null,
        checked: shelf.read,
        quote: row[15][0] ?? null,
      };
    }
    case "event": {
      const row = shelf.events[hit.i]!;
      return {
        kind: "event",
        title: row[0],
        by: row[1],
        detail: said(row[3], row[4], row[2]),
        url: here(row[7]),
        source: row[8] || null,
        checked: null,
        quote: null,
      };
    }
    case "program": {
      const row = shelf.funding[hit.i]!;
      return {
        kind: "funding",
        title: row.name,
        by: row.org,
        detail: said(row.kind, row.when),
        url: row.url,
        source: row.src,
        checked: row.checked,
        quote: null,
      };
    }
    case "place": {
      const row = shelf.places[hit.i]!;
      return {
        kind: "place",
        title: row.name,
        by: row.name,
        detail: said(row.kind, row.towns[0], row.say),
        url: row.url,
        source: row.apply || null,
        checked: row.checked,
        quote: row.facts[0]?.[2] ?? null,
      };
    }
    case "step":
      return {
        kind: "step",
        title: hit.step.title,
        by: hit.step.org,
        detail: hit.step.say,
        url: hit.step.url,
        source: hit.step.url,
        checked: hit.step.checked,
        quote: hit.step.quote,
      };
    case "opening":
      return {
        kind: "opening",
        title: hit.opening.title,
        by: hit.opening.org,
        detail: said(
          hit.opening.why.replace(/\.$/u, ""),
          hit.opening.only && `for ${hit.opening.only}`,
        ),
        url: hit.opening.link,
        source: hit.opening.src,
        checked: hit.opening.checked,
        quote: hit.opening.asks.find(({ quote }) => quote)?.quote ?? null,
      };
    case "page":
      return {
        kind: "page",
        title: hit.title,
        by: "Buffalo Projects",
        detail: hit.detail,
        url: hit.url,
        source: null,
        checked: null,
        quote: null,
      };
  }
}
/** An answer with each thing in it written out, for someone who can't see the lists. */
export function viewAnswer(
  { say, exact, total, found, close }: Answer,
  shelf: Shelf,
): z.infer<typeof answerSchema> {
  return {
    say,
    exact,
    total,
    found: found.map((hit) => view(hit, shelf)),
    close: close.map((hit) => view(hit, shelf)),
  };
}
