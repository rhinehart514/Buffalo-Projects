import { SELLING_PATH } from "./catalog";
import {
  searchSellingPlaces,
  sellingSearchOutputSchema,
  sellingSearchSchema,
} from "./search";

import { defineCapability } from "@/kernel/contract";

export const findPlacesToSell = defineCapability({
  name: "find_places_to_sell",
  title: "Find where makers can sell in Buffalo and WNY",
  about:
    "Markets, shops, shared kitchens and studios in WNY for someone who makes food, crafts, art or farm goods: whether each takes new makers, how to apply, by when and the cost, quoted from its own page. When the page doesn't say, status is doesnt-say and askThem has its phone or address.",
  by: "Buffalo Projects",
  effect: "reads",
  input: sellingSearchSchema,
  output: sellingSearchOutputSchema,
  path: SELLING_PATH,
  run: (input, { today }) => searchSellingPlaces(input, { today }),
});
