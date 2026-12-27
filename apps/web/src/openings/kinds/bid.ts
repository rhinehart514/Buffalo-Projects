import type { Opening } from "../contracts";
import { defineKind, standing } from "../defineKind";

import { isEmployerNameOptedOut } from "@/jobs/employerOptOuts";
import { matchesWords } from "@/lib/wordMatch";

/** Public work open now. What was read is handed in; nothing is kept here. */
export const bid = defineKind<Opening>({
  // A list read before midnight can outlive one of its closing dates.
  list: ({ today, sources }) =>
    (sources.bids ?? []).filter(
      ({ closesOn, organization }) =>
        closesOn !== null &&
        closesOn >= today &&
        !isEmployerNameOptedOut(organization),
    ),
  // A moved deadline is news to anyone who saved it.
  opening: (item) => standing(item, item.closesOn ?? ""),
  fit: (item, { goal }) => {
    // Its title only: an agency's name would match every request it posts.
    const phrase = goal.words.bid?.find(
      // A phrase with no word in it would match everything.
      (each) => /[\p{L}\p{N}]/u.test(each) && matchesWords([item.title], each),
    );
    return phrase ? [`Matches “${phrase}”`] : null;
  },
});
