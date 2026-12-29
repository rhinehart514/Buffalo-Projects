import { z } from "zod";

import type { State, Thing } from "./model/engine";

import type { Product } from "@/openings/contracts";
import { type Plan, planSchema } from "@/plan/contracts";
import type { FirstSaleRequest } from "@/plan/request";

/** What the rules call the thing they sell; null when no rule here is about it. */
export function productOf(x: Thing): Product | null {
  const said = `${x.said} ${x.name}`.toLowerCase();
  switch (x.kin) {
    case "food":
      if (/sauce|salsa|pickle|ferment|kimchi|relish|chutney/u.test(said)) {
        return "sauce";
      }
      return /bread|bak(?:e|ing|ery)|cookie|cake|candy|fudge|brownie|muffin|granola|dry mix|spice|pastr|pie\b/u.test(
        said,
      )
        ? "home-food"
        : "other-food";
    case "craft":
      return "crafts";
    case "art":
      return "art";
    case "grow":
      return "farm";
    case "service":
      return "service";
    default:
      return null;
  }
}

/** The steps a part they already have settles. */
const SETTLES = new Map([
  [
    "food",
    [
      "licensed-shared-kitchen",
      "sauce-recipe-review",
      "food-processing-license",
      "food-handler-course",
      "home-processor-registration",
    ],
  ],
  ["tax", ["sales-tax-certificate"]],
]);
/** The part a step gives them once it comes through. */
export const givenBy = (key: string): string | null =>
  key === "step:food-processing-license" ||
  key === "step:home-processor-registration"
    ? "food"
    : key === "step:sales-tax-certificate"
      ? "tax"
      : null;

type Answers = NonNullable<FirstSaleRequest["answers"]>;

/** What they've sent and heard, as the plan reads it. */
export function answersOf(s: State, x: Thing): Answers {
  const mine = `${x.id}/`;
  const told = Object.entries(s.out).flatMap(([key, o]) => {
    const about = key.startsWith(mine) ? key.slice(mine.length) : "";
    return /^(?:step|place):/u.test(about) && o.st !== "given"
      ? [
          {
            key: about,
            title: o.title.slice(0, 200),
            organization: o.org.slice(0, 200),
            askedOn: o.at,
            said: o.st === "sent" ? null : o.st,
            answeredOn: o.st === "sent" ? null : (o.back ?? o.at),
          },
        ]
      : [];
  });
  const known = new Set(told.map(({ key }) => key));
  const had = x.have.flatMap((part) =>
    (SETTLES.get(part) ?? []).flatMap((id) =>
      known.has(`step:${id}`)
        ? []
        : [
            {
              key: `step:${id}`,
              title: id,
              organization: "",
              askedOn: x.made,
              said: "yes" as const,
              answeredOn: x.made,
            },
          ],
    ),
  );
  return [...told, ...had].slice(0, 100);
}

const planAnswerSchema = z.object({ plan: planSchema });

const read = new Map<string, Promise<Plan>>();

/** The way to a first sale, worked out again only when an answer changes. */
export function planOf(ask: FirstSaleRequest): Promise<Plan> {
  const body = JSON.stringify(ask);
  const held = read.get(body);
  if (held) {
    return held;
  }
  const fresh = fetch("/api/whole/plan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  }).then(async (response) => {
    if (!response.ok) {
      throw new Error("The plan didn’t load");
    }
    return planAnswerSchema.parse(await response.json()).plan;
  });
  read.set(body, fresh);
  fresh.catch(() => read.delete(body));
  return fresh;
}
