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
    "Find markets, shops, shared kitchens and studios around Buffalo and Western New York for someone who makes food, crafts, art or farm goods: whether each is taking new makers, how to apply, by when and what it costs, quoted from its own page with the day we checked. When its page doesn't say, the status is doesnt-say and askThem has its published phone or address.",
  by: "Buffalo Projects",
  effect: "reads",
  input: sellingSearchSchema,
  output: sellingSearchOutputSchema,
  path: SELLING_PATH,
  run: (input, { today }) => searchSellingPlaces(input, { today }),
});
