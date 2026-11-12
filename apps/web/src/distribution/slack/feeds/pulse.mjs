import { readFile, writeFile, rename } from "node:fs/promises";
import { join } from "node:path";
import process from "node:process";
export const questions = [
  {
    id: "stage",
    text: "Where are you with starting something?",
    answers: [
      "Exploring ideas",
      "Building my first version",
      "Already serving customers",
    ],
  },
  {
    id: "blocker",
    text: "What would help you move forward this month?",
    answers: [
      "Customer introductions",
      "Help building",
      "Funding or paid work",
    ],
  },
  {
    id: "connection",
    text: "What kind of local connection would help most?",
    answers: [
      "Other new founders",
      "Experienced founders",
      "Potential collaborators",
    ],
  },
];
export function vote(state, { period, question, answer, user }) {
  if (
    !/^\d{4}-\d{2}$/.test(period) ||
    !user ||
    !questions.some((q) => q.id === question && q.answers.includes(answer))
  )
    throw new Error("Invalid vote");
  return {
    ...state,
    [period]: {
      ...state[period],
      [question]: { ...state[period]?.[question], [user]: answer },
    },
  };
}
export function tally(state, period) {
  return questions.map((q) => ({
    question: q.text,
    answers: q.answers.map((answer) => ({
      answer,
      count: Object.values(state[period]?.[q.id] ?? {}).filter(
        (v) => v === answer,
      ).length,
    })),
  }));
}
const prefix = "pulse:";
const month = (time) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
  }).format(time);

/**
 * Poll button handler for the action router in `../actions.mjs`. A vote counts
 * only for the current New York month; the tally lives in `pulse.json` in the
 * private state directory. The click is answered privately through Slack's
 * response URL, so nothing about a person's answer appears in the channel.
 */
export function createPulseHandler({
  stateFile = () => join(process.env.BP_SLACK_STATE_DIR || "", "pulse.json"),
  now = Date.now,
} = {}) {
  let queue = Promise.resolve();
  return {
    prefix,
    handle(action, context) {
      const operation = queue.then(async () => {
        const [, period, question] = String(action.action_id).split(":");
        const user = context.payload?.user?.id;
        const file = stateFile();
        let text = "Your answer was saved. Click another answer to change it.";
        if (period !== month(now())) text = "This poll has closed.";
        else if (!file.startsWith("/"))
          text = "Answers are not being collected right now.";
        else {
          let state;
          try {
            state = JSON.parse(await readFile(file, "utf8"));
          } catch (error) {
            if (error.code !== "ENOENT") throw error;
            state = {};
          }
          const next = vote(state, {
            period,
            question,
            answer: action.value,
            user,
          });
          await writeFile(`${file}.tmp`, JSON.stringify(next), { mode: 0o600 });
          await rename(`${file}.tmp`, file);
        }
        const reply = context.slack?.respond?.(context.payload?.response_url, {
          response_type: "ephemeral",
          replace_original: false,
          text,
        });
        if (reply) context.after?.(reply.catch(() => {}));
        return { text };
      });
      queue = operation.catch(() => {});
      return operation;
    },
  };
}
export const pulseHandler = createPulseHandler();
