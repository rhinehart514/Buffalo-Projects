import { z } from "zod";

import { answerRequest } from "./answer";
import { readingSchema } from "./contracts";
import { townsOf, type Shelf } from "./match";
import { readRequest } from "./read";
import { readBuffaloRows } from "./readRows";
import { answerSchema, viewAnswer } from "./view";

import { defineCapability } from "@/kernel/contract";

/** Plain words over these records; a test hands in its own. */
export const intentCapability = (
  read: (now: Date) => Promise<Shelf> = readBuffaloRows,
) =>
  defineCapability({
    name: "understand_request",
    title: "Understand what someone wants in Buffalo",
    about:
      "Say what you want in plain words and get what it means here: a job, an event, funding, somewhere to sell, a permit or licence, city records, an organization, people to meet, or something to make. The answer gives the filters it read, the words it couldn't use, what matches, and says plainly when nothing does before offering what is close.",
    by: "Buffalo Projects",
    effect: "reads",
    input: z.strictObject({
      request: z.string().trim().min(1).max(500).describe("In their own words"),
    }),
    output: z.object({ understood: readingSchema, answer: answerSchema }),
    async run({ request }, { today, now }) {
      const shelf = await read(now);
      const understood = readRequest(request, {
        today,
        towns: townsOf(shelf),
      });
      return {
        understood,
        answer: viewAnswer(answerRequest(understood, shelf, today), shelf),
      };
    },
  });

export const understandRequest = intentCapability();
