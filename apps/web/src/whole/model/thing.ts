import type { Thing } from "../contract";

import { normalize } from "@/intent/words";

/** "my app" as somebody else would hear it: "an app". */
export const withA = (noun: string) => {
  const bare = noun.replace(/^(?:an?|the|my|our) /i, "");
  return `${/^[aeiou]/i.test(bare) ? "an" : "a"} ${bare}`;
};
/** Where the thing stops and news about it starts: "our app has 40 users" is an app. */
export const NEWS =
  /(?<! (?:that|which|who)) (?:has|have|had|is|are|was|needs?|got|gets|went|just|already)\b.*$/i;

/** The thing itself, in words that fit in a sentence. Empty when they never said, and then the draft leaves a blank. */
export function thingOf(t: Thing): string {
  if (t.you.makes?.length && t.track !== "make") {
    return t.you.makes.slice(0, 2).join(" and ");
  }
  const s = normalize(t.said)
    .replace(/[.!?].*$/, "")
    .replace(
      /^(i'm|i am|we're|we are|i|we)? ?(want to|would like to|need to|trying to|going to|plan to)? ?(build|building|make|making|start|starting|launch|launching|create|creating|working on|open|opening|develop|developing) /,
      "",
    );
  const m = /^(an?|the|my|our) .{2,60}$/.exec(
    s
      .replace(/ (with|using|every|and i|but i|while) .*$/, "")
      .replace(/[,;:].*$/, "")
      .replace(NEWS, ""),
  );
  return m
    ? m[0].replace(/^(?:my|our) .*/, withA).replace(/\bai\b/g, "AI")
    : "";
}
