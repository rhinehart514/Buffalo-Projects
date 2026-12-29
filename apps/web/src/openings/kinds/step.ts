import type { Product } from "../contracts";
import { defineKind, standing } from "../defineKind";
import { STEP_RULES } from "../steps/catalog";
import type { MakingWay, StepRule } from "../steps/contracts";
import { oldestCheck } from "../steps/sourceCheck";

const WAY_LINES: Record<MakingWay, readonly string[]> = {
  any: [],
  home: ["If you make it at home"],
  kitchen: ["If you make it in a licensed kitchen"],
};

const covers = ({ products }: StepRule, product: Product | null) =>
  product !== null && products.includes(product);

/** What a rule asks for. One that bars something is no opening; the plan reads those. */
export const step = defineKind<StepRule>({
  list: () => STEP_RULES.filter(({ effect }) => effect === "do"),
  opening: (rule) =>
    standing({
      key: `step:${rule.id}`,
      kind: "step",
      title: rule.title,
      organization: rule.organization,
      url: null,
      sourceUrl: rule.what.source.url,
      facts: [rule.what, rule.who, rule.cost, rule.wait].flatMap(
        (said) => said?.text ?? [],
      ),
      closesOn: null,
      checkedAt: oldestCheck(rule),
      contacts: rule.contacts,
    }),
  fit: (rule, { goal }) =>
    covers(rule, goal.product) ? WAY_LINES[rule.way] : null,
});
