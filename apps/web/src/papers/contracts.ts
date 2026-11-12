import { z } from "zod";

/**
 * The papers a buyer, agency or programme asks for before it can deal with a
 * person. Held once on the Record and named wherever one is missing. This says
 * a person holds a paper and until when; it never carries the number on it.
 *
 * Client-safe: the wire shape for `/api/builder/papers`.
 */

export const paperKindSchema = z.enum([
  "vendorId",
  "taxForm",
  "insurance",
  "countyVendorList",
  "certification",
]);
export type PaperKind = z.infer<typeof paperKindSchema>;

/** The words for each paper: its name, how it reads mid-sentence, and what it is. */
export const PAPER_WORDS: Record<
  PaperKind,
  { readonly name: string; readonly inline: string; readonly what: string }
> = {
  vendorId: {
    name: "State vendor ID",
    inline: "a state vendor ID",
    what: "Issued by New York State through the agency you first sell to.",
  },
  taxForm: {
    name: "Tax form",
    inline: "a tax form",
    what: "New York's Substitute Form W-9, or a W-9 for other buyers.",
  },
  insurance: {
    name: "Insurance certificate",
    inline: "an insurance certificate",
    what: "Proof of liability cover, from your insurer.",
  },
  countyVendorList: {
    name: "Erie County vendor list",
    inline: "a place on Erie County’s vendor list",
    what: "Your name on the list the County picks quotes from.",
  },
  certification: {
    name: "MWBE or SDVOB certification",
    inline: "state certification",
    what: "New York's minority-, woman- or service-disabled-veteran-owned business certification.",
  },
};

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const paperSchema = z.object({
  kind: paperKindSchema,
  /** When the person said they hold it. */
  saidAt: z.string().datetime(),
  /** The last day it is good for, when it runs out (an insurance certificate). */
  goodUntil: day.optional(),
});
export type Paper = z.infer<typeof paperSchema>;

export const papersInputSchema = z.object({
  held: z
    .array(z.object({ kind: paperKindSchema, goodUntil: day.optional() }))
    .max(paperKindSchema.options.length)
    .refine((list) => new Set(list.map((p) => p.kind)).size === list.length, {
      message: "Each paper appears once.",
    }),
});
export type PapersInput = z.infer<typeof papersInputSchema>;

export const papersSchema = z.object({ papers: z.array(paperSchema) });
export type Papers = z.infer<typeof papersSchema>;

export const NO_PAPERS: Papers = { papers: [] };

/** A paper counts while it has not run out. */
export function holds(paper: Paper, todayIso: string): boolean {
  return paper.goodUntil === undefined || paper.goodUntil >= todayIso;
}

/** The kinds a person holds today. */
export function heldKinds(papers: Papers, todayIso: string): Set<PaperKind> {
  return new Set(
    papers.papers.filter((p) => holds(p, todayIso)).map((p) => p.kind),
  );
}

/** What a person can do with one paper: stop holding it, or hold it (until a day, if it runs out). */
export type HeldChange = false | { readonly goodUntil?: string | undefined };

/** The papers a person holds once one changes. The others keep their place. */
export function withPaper(
  papers: Papers,
  kind: PaperKind,
  change: HeldChange,
): PapersInput["held"] {
  const kept = papers.papers.map(({ kind: held, goodUntil }) => ({
    kind: held,
    goodUntil,
  }));
  if (change === false) {
    return kept.filter((paper) => paper.kind !== kind);
  }
  const next = { kind, goodUntil: change.goodUntil };
  return kept.some((paper) => paper.kind === kind)
    ? kept.map((paper) => (paper.kind === kind ? next : paper))
    : [...kept, next];
}

/**
 * Replace what a person holds. A paper they already held keeps the day they
 * first said so, unless its end date changed.
 */
export function replaceHeld(
  before: Papers,
  held: PapersInput["held"],
  nowIso: string,
): Papers {
  const was = new Map(before.papers.map((paper) => [paper.kind, paper]));
  return {
    papers: held.map((item) => {
      const previous = was.get(item.kind);
      return {
        kind: item.kind,
        goodUntil: item.goodUntil,
        saidAt:
          previous && previous.goodUntil === item.goodUntil
            ? previous.saidAt
            : nowIso,
      };
    }),
  };
}
