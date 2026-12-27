import { classesOn, type ClassToday } from "../classes/catalog";
import { defineKind, standing } from "../defineKind";
import { oldestCheck } from "../steps/sourceCheck";

export const classes = defineKind<ClassToday>({
  list: ({ today }) => classesOn(today),
  opening: (item) =>
    standing(
      {
        key: `class:${item.id}`,
        kind: "class",
        title: item.title,
        organization: item.organization,
        url: null,
        sourceUrl: item.what.source.url,
        facts: [
          item.when?.text,
          item.what.text,
          item.who?.text,
          item.cost?.text ?? "Its page doesn’t say what it costs",
        ].filter((fact) => fact !== undefined),
        closesOn: item.next,
        checkedAt: oldestCheck(item),
        status: item.status,
        contacts: item.contacts,
      },
      // A new schedule makes it new again, not each date of this one.
      item.starts.at(-1) ?? item.until ?? "",
    ),
  fit: ({ products }, { goal }) =>
    !products || (goal.product && products.includes(goal.product)) ? [] : null,
});
