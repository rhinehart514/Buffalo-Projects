import { CHANNEL, fingerprint } from "../approval.mjs";
import { SOURCE } from "../../../events/wnyPulse/read.mjs";
import { questions, tally } from "./pulse.mjs";
export function draft(
  text,
  destination,
  blocks = [{ type: "section", text: { type: "mrkdwn", text } }],
) {
  const result = {
    channel: CHANNEL,
    destination,
    source: SOURCE,
    checkedAt: new Date().toISOString(),
    text,
    blocks,
  };
  return { ...result, sha256: fingerprint(result) };
}
export function pulse(period) {
  return draft(
    `Founder Pulse — ${period}\nThree quick questions. Results are anonymous totals; local user IDs enforce one answer per question. Click again to change your answer.`,
    "Founder Pulse (channel pending)",
    questions.flatMap((q) => [
      { type: "section", text: { type: "plain_text", text: q.text } },
      {
        type: "actions",
        elements: q.answers.map((answer) => ({
          type: "button",
          action_id: `pulse:${period}:${q.id}:${q.answers.indexOf(answer)}`,
          text: { type: "plain_text", text: answer },
          value: answer,
        })),
      },
    ]),
  );
}
export function pulseResults(state, period) {
  return draft(
    `Founder Pulse — ${period}\n${tally(state, period)
      .map(
        (q) =>
          `${q.question}\n${q.answers.map((a) => `${a.answer}: ${a.count}`).join(" · ")}`,
      )
      .join("\n\n")}`,
    "Founder Pulse (channel pending)",
  );
}
export function needsEyes(posts, now = Date.now()) {
  return posts.filter(
    (p) =>
      /^\d+\.\d+$/.test(p.ts) &&
      p.user &&
      p.replyCount === 0 &&
      Number.isFinite(Date.parse(p.postedAt)) &&
      now - Date.parse(p.postedAt) >= 86400000,
  );
}
export function rescue(posts, now) {
  const waiting = needsEyes(posts, now);
  return waiting.length
    ? draft(
        `These Ship Friday posts still need eyes:\n${waiting.map((p) => `• Post ${p.ts} by <@${p.user}>`).join("\n")}`,
        "#ship-friday",
      )
    : null;
}
