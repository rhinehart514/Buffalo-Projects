import type { PlacesIndexItem } from "./PlacesIndex";

import { sellingPlacePath } from "@/selling/catalog";
import { statusDate } from "@/selling/display";
import {
  sellingSearchFields,
  type SellingSearchOutput,
} from "@/selling/search";

type AnswerPlace = SellingSearchOutput["places"][number];

/** A row from the answer agents and apps get, not from the catalog. */
export function placeItem(place: AnswerPlace): PlacesIndexItem {
  return {
    id: place.id,
    href: sellingPlacePath(place.id),
    name: place.name,
    kind: place.kind,
    towns: place.towns,
    makes: place.makes,
    status: place.status,
    date: statusDate({ answer: place }),
    cost: place.cost,
    fields: sellingSearchFields(place),
  };
}
