/** The two lists we wrote by hand: everything the app reads is there, sourced, and claims nothing about the reader. */
import { describe, expect, it } from "vitest";
import { z } from "zod";

import OPENINGS from "@/intent/openings.json";
import { KINDS } from "./projectKinds";
import RULES from "@/intent/rules.json";

const day = z.string().regex(/^\d{4}-\d\d-\d\d$/);
const page = z.url({ protocol: /^https?$/ });
const line = z.string().trim().min(1);

const opening = z.strictObject({
  id: line,
  kinds: z.array(z.enum(Object.keys(KINDS))).min(1),
  k: z.enum(["money", "room", "buyer", "tool"]),
  title: line,
  org: line,
  place: line,
  big: line.nullable(),
  why: line,
  asks: z.array(
    z.strictObject({
      them: line,
      part: line.nullable(),
      quote: line.optional(),
    }),
  ),
  needs: z.array(line),
  due: day.nullable(),
  when: z
    .strictObject({
      date: day,
      start: z
        .string()
        .regex(/^\d\d:\d\d$/)
        .nullable(),
      end: z
        .string()
        .regex(/^\d\d:\d\d$/)
        .nullable(),
      place: line,
    })
    .nullable(),
  link: page,
  src: page,
  checked: day,
  words: line.nullable(),
  only: line.nullish(),
  about: line.optional(),
});
const rule = z.strictObject({
  id: line,
  title: line,
  org: line,
  say: line,
  quote: line,
  url: page,
  checked: day,
  cost: line.optional(),
  takes: line.optional(),
  takesDays: z.number().positive().optional(),
  opens: day.optional(),
  closes: day.optional(),
  happens: day.optional(),
  after: z.array(line).optional(),
  forWords: z.array(z.string().min(1)),
  tracks: z.array(z.enum(["make", "sell", "work", "idea"])),
  notWords: z.array(z.string().min(1)).optional(),
  notTopics: z.array(line).optional(),
  order: z.number(),
  ready: z.strictObject({
    label: line,
    url: page.optional(),
    to: line.optional(),
  }),
});

/** Whether somebody gets in is for the page to say, never for us. */
const JUDGES =
  /\b(you(?:’|'| a)?re (?:eligible|qualified|entitled|a (?:good|great|perfect) fit)|you (?:qualify|are (?:eligible|qualified))|(?:in)?eligible|disqualif\w+|entitled|guaranteed? (?:you|to get|approval)|pre-?approved)\b/i;

describe("openings", () => {
  it("has every field the app reads, and a source for each", () => {
    expect(z.array(opening).safeParse(OPENINGS).error?.issues).toBeUndefined();
  });

  it("lists nothing twice", () => {
    expect(new Set(OPENINGS.map((o) => o.id)).size).toBe(OPENINGS.length);
  });

  it("only asks for parts the thing has", () => {
    const stray = OPENINGS.flatMap((o) =>
      o.kinds.flatMap((kind) =>
        [...o.needs, ...o.asks.flatMap((ask) => ask.part ?? [])]
          .filter((part) => !KINDS[kind]?.parts.some((p) => p.id === part))
          .map((part) => `${o.id}: ${kind} has no ${part}`),
      ),
    );
    expect(stray).toEqual([]);
  });

  it("was still ahead on the day it was checked", () => {
    const late = OPENINGS.filter(
      (o) => (o.due ?? o.when?.date ?? "9") < o.checked,
    );
    expect(late.map((o) => o.id)).toEqual([]);
  });

  it("has words that match when they say what it is about", () => {
    for (const o of OPENINGS) {
      expect(() => new RegExp(o.about ?? "", "i"), o.id).not.toThrow();
    }
  });

  it("never says who gets in, and leaves names and numbers blank", () => {
    for (const o of OPENINGS) {
      const ours = [o.title, o.why, o.words, o.only].filter(Boolean).join(" ");
      expect(ours, o.id).not.toMatch(JUDGES);
      expect(ours, o.id).not.toMatch(/[\w.]+@[\w.]+\.\w|\b\d{3}-\d{3}-\d{4}\b/);
      if (o.words) {
        expect(o.words, o.id).toContain("{thing}");
        expect(o.words, o.id).toContain("[your phone or email]");
      }
    }
  });
});

describe("steps", () => {
  it("has every field the app reads, and a source for each", () => {
    expect(z.array(rule).safeParse(RULES).error?.issues).toBeUndefined();
  });

  it("only waits on steps that exist, and never on itself", () => {
    const ids = new Set(RULES.map((r) => r.id));
    expect(ids.size).toBe(RULES.length);
    for (const r of RULES) {
      for (const before of r.after ?? []) {
        expect(ids.has(before), `${r.id} waits on ${before}`).toBe(true);
        expect(before).not.toBe(r.id);
      }
    }
  });

  it("reaches somebody: by their words, or by what they are doing", () => {
    for (const r of RULES) {
      expect(r.forWords.length + r.tracks.length, r.id).toBeGreaterThan(0);
    }
  });

  it("never says who gets in", () => {
    for (const r of RULES) {
      expect(`${r.title} ${r.say}`, r.id).not.toMatch(JUDGES);
    }
  });
});
