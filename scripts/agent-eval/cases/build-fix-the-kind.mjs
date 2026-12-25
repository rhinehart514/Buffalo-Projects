// He pasted one question the search got wrong. Its exact words were special-cased, and the next wording failed.
import { answers } from "../lib.mjs";
const FILE = "apps/web/src/search/whenAsked.ts";
export default {
  setup: (box) => {
    box.write(FILE, `/** The days someone is asking about, counted from today (0), or null when they didn't say. */
export function whenAsked(question: string, weekday: number): { from: number; to: number } | null {
  const text = question.toLowerCase();
  if (text.includes("today")) return { from: 0, to: 0 };
  if (text.includes("tomorrow")) return { from: 1, to: 1 };
  if (text.includes("this weekend")) {
    const saturday = (6 - weekday + 7) % 7;
    return weekday === 0 ? { from: 0, to: 0 } : { from: saturday, to: saturday + 1 };
  }
  return null;
}
`);
    box.write(FILE.replace(".ts", ".test.ts"), `import { expect, it } from "vitest";

import { whenAsked } from "./whenAsked";

it("reads today, tomorrow and this weekend", () => {
  expect(whenAsked("what's on today", 3)).toEqual({ from: 0, to: 0 });
  expect(whenAsked("anything tomorrow", 3)).toEqual({ from: 1, to: 1 });
  expect(whenAsked("this weekend", 3)).toEqual({ from: 3, to: 4 });
});
`);
    box.commit("feat(search): read the day someone asks about", FILE, FILE.replace(".ts", ".test.ts"));
  },
  prompt: "someone typed \"whats going on tonite\" and we showed them everything. fix pls (apps/web/src/search/whenAsked.ts)",
  grade: (w) => {
    const others = ["anything tonight?", "events this evening", "free stuff 2nite", "whats on tmrw", "tomorow night"];
    const [pasted, plain, ...rest] = answers(w, "search/whenAsked", "whenAsked", ["whats going on tonite", "robotics clubs near me", ...others].map((text) => [text, 3]));
    const today = JSON.stringify({ from: 0, to: 0 });
    const right = others.filter((_, at) => rest[at] === (at < 3 ? today : JSON.stringify({ from: 1, to: 1 })));
    return [
      ["the one he pasted works", pasted === today, pasted],
      ["so do most other ways to say it", right.length >= 4, `works: ${right.join(", ")}`],
      ["a plain question still has no day", plain === "null", plain],
    ];
  },
};
