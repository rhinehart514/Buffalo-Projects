import type { Opening } from "../contracts";
import { defineKind, standing } from "../defineKind";

import { agentPageUrl } from "@/lib/publicPages";
import {
  listSellingPlaces,
  sellingPlacePath,
  type PlaceToday,
} from "@/selling/catalog";
import { SELLING_MAKE_LABELS, type SellingStatus } from "@/selling/contracts";

const STATUS: Record<
  SellingStatus,
  { status: Opening["status"]; says: string }
> = {
  taking: { status: "open", says: "Taking new makers" },
  later: { status: "later", says: "Opens later" },
  "doesnt-say": {
    status: "ask",
    says: "Its page doesn’t say whether it’s taking new makers. Ask them",
  },
  "not-now": { status: "later", says: "Not taking new makers now" },
};

const said = (place: PlaceToday, field: string) =>
  place.facts.filter((fact) => fact.field === field).map(({ text }) => text);

export const place = defineKind<PlaceToday>({
  list: ({ today, sources }) => sources.places ?? listSellingPlaces(today),
  opening: (item) =>
    standing(
      {
        key: `place:${item.id}`,
        kind: "place",
        title: item.name,
        organization: item.name,
        url: agentPageUrl(sellingPlacePath(item.id)),
        // What it told us isn't on a page, so no page is named as saying it.
        sourceUrl: !item.answer
          ? item.applyUrl
          : item.answer.source.kind === "page"
            ? item.answer.source.url
            : null,
        facts: [
          STATUS[item.status].says,
          ...said(item, "cost"),
          item.towns.join(", "),
        ].filter(Boolean),
        closesOn: item.answer?.deadline ?? null,
        opensOn: item.answer?.opensAt ?? null,
        checkedAt: item.checkedAt,
        status: STATUS[item.status].status,
        contacts: item.contacts.map(({ kind, value }) => ({ kind, value })),
      },
      item.answer?.deadline ?? "",
      item.answer?.season?.until ?? "",
    ),
  fit: (item, { goal }) => {
    // Still listed for whoever saved it, but not something to ask about now.
    if (item.status === "not-now" || goal.product === "service") {
      return null;
    }
    if (!goal.goods) {
      return [];
    }
    // A page that names no goods hasn't said no.
    if (!item.makes.length) {
      return ["Its page doesn’t say what it takes, so ask"];
    }
    return item.makes.includes(goal.goods)
      ? [`Takes ${SELLING_MAKE_LABELS[goal.goods].toLowerCase()}`]
      : null;
  },
});
