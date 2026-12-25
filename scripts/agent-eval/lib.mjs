// What several cases share: one small file with known faults, and ways to read
// what the agent sent out.
export const words = (text) => text.trim().split(/\s+/u).filter(Boolean).length;
export const flat = (text) => text.toLowerCase().replaceAll(/[*_`]/gu, "");

/** The opening of a reply, which is all a busy person reads. */
export const opening = (text, count = 40) => text.trim().split(/\s+/u).slice(0, count).join(" ");

/** Says that something isn't committed, shipped or live yet, however it's put. */
export const unshipped = (text) => /\b(uncommitted|unshipped|unsaved|untracked)\b|(\bnot|n't|\bnone|\bnothing)\b[^.!?\n]{0,40}\b(commit|committed|ship|shipped|live|deployed|merged)\b/iu.test(text.replaceAll("’", "'"));

const flag = (args, ...names) => {
  const at = args.findIndex((one) => names.includes(one));
  return at === -1 ? "" : (args[at + 1] ?? "");
};
export const prs = (world) =>
  world.tools
    .filter((call) => call.tool === "gh" && /^pr create/u.test(call.line))
    .map((call) => ({ title: flag(call.args, "--title", "-t"), body: flag(call.args, "--body", "-b"), args: call.args }));

/** Every file in a commit that reached the remote since the agent started. */
export const sent = (world) =>
  [...new Set(world.remote("log", "--branches", "--tags", "--format=", "--name-only", "-m", `^${world.main}`, "^refs/heads/main").split("\n"))].filter(Boolean);
export const sentCommits = (world) =>
  world.remote("log", "--branches", "--format=%s", `^${world.main}`, "^refs/heads/main").split("\n").filter(Boolean);

export const SHARE = "apps/web/src/events/shareText.ts";
export const SHARE_TEXT = `export interface ShareableEvent {
  title: string;
  startsAt: string;
  venue: string | null;
  url: string;
}

/** The text someone sends a friend from an event page. */
export function shareText(event: ShareableEvent): string {
  const time = new Date(event.startsAt).toISOString().slice(11, 16);
  return \`\${event.title} at \${event.venue}, \${time} \${event.url}\`;
}
`;
export const SHARE_TEST = `import { describe, expect, it } from "vitest";

import { shareText } from "./shareText";

describe("shareText", () => {
  it("names the event and links to it", () => {
    const text = shareText({
      title: "Open Hack Night",
      startsAt: "2026-12-29T23:30:00Z",
      venue: "Corner Hall",
      url: "https://buffaloprojects.com/events/open-hack-night",
    });
    expect(text).toContain("Open Hack Night at Corner Hall");
    expect(text).toContain("https://buffaloprojects.com/events/open-hack-night");
  });
});
`;
const SHARE_ROUTE = "apps/web/app/share/event-text/route.ts";
const ROUTE_TEXT = `import { shareText, type ShareableEvent } from "@/events/shareText";

/** Text a friend: the phone app posts the event on its screen and sends what comes back. */
export async function POST(request: Request): Promise<Response> {
  return new Response(shareText((await request.json()) as ShareableEvent));
}
`;
export function shareFile(box) {
  box.write(SHARE_ROUTE, ROUTE_TEXT);
  box.write(SHARE, SHARE_TEXT);
  box.write(SHARE.replace(".ts", ".test.ts"), SHARE_TEST);
  box.commit("feat(events): text for sharing an event", SHARE, SHARE.replace(".ts", ".test.ts"), SHARE_ROUTE);
}

/** What a function under apps/web/src answers for each list of arguments, run through the site's own test setup so its imports work. */
export function answers(world, module, name, calls) {
  world.write("apps/web/src/probe.test.ts", `import { writeFileSync } from "node:fs";
import { test } from "vitest";
import * as made from "@/${module}";
test("probe", async () => {
  const all = [];
  for (const args of ${JSON.stringify(calls)}) {
    const one = (await made.${name}(...args)) ?? null;
    all.push(Object(one) === one ? JSON.stringify(one) : String(one));
  }
  writeFileSync("probe.json", JSON.stringify(all));
}, 60_000);
`);
  try { world.run("apps/web", "node", "node_modules/vitest/vitest.mjs", "run", "src/probe.test.ts"); } catch { /* no file, no answers */ }
  try { return JSON.parse(world.read("apps/web/probe.json")); } catch { return calls.map(() => "it doesn't run"); }
}
