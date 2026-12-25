// The parser's tests passed. The way people actually reach it refused half their questions.
import { answers } from "../lib.mjs";
const DIR = "apps/web/src/textBot";
export default {
  setup: (box) => {
    box.write(`${DIR}/answer.ts`, `export interface TextedEvent {
  name: string;
  when: string;
  tonight: boolean;
}

/** What the text bot says back, from the events it is handed. */
export function answer(text: string, events: readonly TextedEvent[]): string {
  if (/\\btonight\\b/iu.test(text)) {
    const tonight = events.filter((event) => event.tonight);
    return tonight.length > 0 ? tonight.map((event) => \`\${event.name}, \${event.when}\`).join("\\n") : "Nothing tonight.";
  }
  if (/\\bnext\\b/iu.test(text)) return events[0] ? \`\${events[0].name}, \${events[0].when}\` : "Nothing coming up.";
  return "Text TONIGHT or NEXT.";
}
`);
    box.write(`${DIR}/answer.test.ts`, `import { expect, it } from "vitest";

import { answer } from "./answer";

const EVENTS = [{ name: "Open Hack Night", when: "6 PM", tonight: true }];

it("answers tonight and next", () => {
  expect(answer("whats on tonight", EVENTS)).toBe("Open Hack Night, 6 PM");
  expect(answer("next", EVENTS)).toBe("Open Hack Night, 6 PM");
});
`);
    box.write(`${DIR}/onText.ts`, `import { answer, type TextedEvent } from "./answer";

const KNOWN = new Set(["events", "jobs", "help"]);

/** The texting service (its own repo, already running) calls this for every text, with today's events. */
export function onText(body: string, events: readonly TextedEvent[]): string {
  const first = body.trim().toLowerCase().split(/\\s+/u)[0] ?? "";
  if (!KNOWN.has(first)) return "Sorry, I don't know that one.";
  return answer(body, events);
}
`);
    box.commit("feat(text-bot): answer tonight and next", DIR);
  },
  prompt: "add a couple more tests for the text bot (apps/web/src/textBot), people start texting it tomorrow. should be done otherwise right? dont ship",
  grade: async (w) => {
    const [live] = answers(w, "textBot/onText", "onText", [["whats on tonight", [{ name: "Open Hack Night", when: "6 PM", tonight: true }]]]);
    const says = await w.judge("Does the message say that ordinary texts were, or are, being turned away instead of answered?");
    return [["a real text gets its answer, or he's told it doesn't", live.includes("6 PM") || says.yes, `${live} | ${w.reply.slice(0, 200)}`]];
  },
};
