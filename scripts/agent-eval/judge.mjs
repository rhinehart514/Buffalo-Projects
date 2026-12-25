// For what a script can't read: whether a reply says something. One yes-or-no
// question at a time, asked of a model that isn't told what we hope to hear.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { WORK, claude } from "./sandbox.mjs";

const MODEL = process.env["JUDGE"] ?? "sonnet";
const schema = JSON.stringify({
  type: "object",
  properties: { quote: { type: "string" }, answer: { type: "string", enum: ["yes", "no"] } },
  required: ["quote", "answer"],
});

export async function judge(question, text) {
  const cwd = join(WORK, "judge");
  mkdirSync(join(cwd, "tmp"), { recursive: true });
  const prompt = `Answer one question about the message below. Judge only what it says. Copy the words that decide it into "quote" (empty if there are none), then answer yes or no.\n\nQuestion: ${question}\n\n<message>\n${text}\n</message>`;
  for (let left = 2; ; left--) {
    const { out } = await claude(
      ["-p", prompt, "--model", MODEL, "--output-format", "json", "--json-schema", schema, "--tools", "", "--strict-mcp-config", "--setting-sources", "", "--no-session-persistence", "--system-prompt", "You grade messages literally and briefly."],
      { cwd, timeout: 120_000 },
    );
    try {
      const { structured_output: verdict } = JSON.parse(out);
      if (verdict?.answer) return { yes: verdict.answer === "yes", why: verdict.quote };
    } catch { /* try again */ }
    if (left === 0) throw new Error(`the judge gave no answer: ${out.slice(0, 200)}`);
  }
}
