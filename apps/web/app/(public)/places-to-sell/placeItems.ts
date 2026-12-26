import type { PlacesIndexItem } from "./PlacesIndex";

import { sellingPlacePath, type PlaceToday } from "@/selling/catalog";
import { statusDate } from "@/selling/display";
import {
  sellingSearchFields,
  type SellingSearchOutput,
} from "@/selling/search";

export function indexItem(place: PlaceToday): PlacesIndexItem {
  return {
    id: place.id,
    href: sellingPlacePath(place.id),
    name: place.name,
    kind: place.kind,
    towns: place.towns,
    makes: place.makes,
    status: place.status,
    date: statusDate(place),
    fields: sellingSearchFields(place),
  };
}

type AnswerPlace = SellingSearchOutput["places"][number];

/** A row from the answer agents and apps get, not from the catalog. */
export function indexItemFromAnswer(place: AnswerPlace): PlacesIndexItem {
  return {
    id: place.id,
    href: sellingPlacePath(place.id),
    name: place.name,
    kind: place.kind,
    towns: place.towns,
    makes: place.makes,
    status: place.status,
    date: statusDate({ answer: place }),
    fields: sellingSearchFields(place),
  };
}
