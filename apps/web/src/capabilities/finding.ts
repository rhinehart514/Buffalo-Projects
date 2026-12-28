import { z } from "zod";

import { defineCapability, type Capability } from "@/kernel/contract";
import { fitsAfter } from "@/kernel/fit";
import type { Kernel } from "@/kernel/kernel";
import {
  kindOf,
  KINDS,
  neededFields,
  portsOf,
  shapeOf,
  type Kind,
} from "@/kernel/shape";
import { makeFromSteps, stepSchema } from "@/kernel/steps";
import { matchesWords } from "@/lib/wordMatch";

const kind = z.enum(Object.keys(KINDS) as [Kind, ...Kind[]]);

const cardSchema = z.object({
  name: z.string(),
  title: z.string(),
  about: z.string(),
  effect: z.enum(["reads", "keeps", "acts"]),
  takes: z.array(
    z.object({
      field: z.string(),
      kind: kind.nullable(),
      needed: z.boolean(),
      about: z.string().nullable(),
    }),
  ),
  gives: z.array(z.object({ path: z.string(), kind })),
  leadsTo: z
    .array(z.object({ name: z.string(), fills: z.string() }))
    .describe("What can use its answer, and with which part."),
  input: z.record(z.string(), z.json()).optional(),
  output: z.record(z.string(), z.json()).optional(),
});

const jsonObject = z.record(z.string(), z.json());

/** What a capability says about itself, with what fits after it worked out. */
export function cardOf(
  capability: Capability,
  others: readonly Capability[],
  whole = false,
): z.input<typeof cardSchema> {
  const needed = new Set(neededFields(capability.input));
  return {
    name: capability.name,
    title: capability.title,
    about: capability.about,
    effect: capability.effect,
    takes: Object.entries(shapeOf(capability.input)).map(([field, schema]) => ({
      field,
      kind: kindOf(schema),
      needed: needed.has(field),
      about: z.globalRegistry.get(schema)?.description ?? null,
    })),
    gives: portsOf(capability.output).map((port) => ({
      path: port.path.join(".").replaceAll("*", "0"),
      kind: port.kind,
    })),
    leadsTo: fitsAfter(capability, others).map(({ to, by }) => ({
      name: to,
      fills: by
        .map(({ field, path }) => `${field} from ${path.join(".")}`)
        .join(", "),
    })),
    ...(whole
      ? {
          input: jsonObject.parse(
            z.toJSONSchema(capability.input, { io: "input" }),
          ),
          output: jsonObject.parse(
            z.toJSONSchema(capability.output, { io: "output" }),
          ),
        }
      : {}),
  };
}

const ABOUT_OTHERS = new Set([
  "find_capabilities",
  "run_steps",
  "what_happened",
]);

/**
 * Capabilities about the others. They are capabilities themselves, so they
 * reach an agent, a developer and a page the way everything else does.
 */
export function findingCapabilities(kernel: () => Kernel) {
  const findCapabilities = defineCapability({
    name: "find_capabilities",
    title: "See what can be done here",
    about:
      "Everything Buffalo Projects can do, and what each can hand to the next. Search by words, by what you have (takes) or what you want (gives). Give one name for its full input and output. Then use run_steps to join several in one call.",
    by: "Buffalo Projects",
    effect: "reads",
    input: z.strictObject({
      words: z.string().max(200).optional(),
      takes: kind.optional().describe("What you already have."),
      gives: kind.optional().describe("What you want out."),
      name: z.string().max(60).optional().describe("Just this one, in full."),
    }),
    output: z.object({
      capabilities: z.array(cardSchema),
      kinds: z.record(z.string(), z.string()),
    }),
    run({ words, takes, gives, name }) {
      const all = kernel().list();
      const found = all.filter((capability) => {
        const inputs = Object.values(shapeOf(capability.input)).map(kindOf);
        return (
          (!name || capability.name === name) &&
          (!takes || inputs.includes(takes)) &&
          (!gives ||
            portsOf(capability.output).some((port) => port.kind === gives)) &&
          (!words ||
            matchesWords(
              [capability.name, capability.title, capability.about],
              words,
            ))
        );
      });
      return {
        capabilities: found.map((each) =>
          cardOf(each, all, name !== undefined),
        ),
        kinds: { ...KINDS },
      };
    },
  });

  const runSteps = defineCapability({
    name: "run_steps",
    title: "Join capabilities in one call",
    about:
      'Runs several read-only searches as one call, passing answers along, and returns only the parts asked for. Example: {"steps":{"sell":{"use":"find_places_to_sell","with":{"makes":"food"}},"fund":{"use":"search_funding","with":{"query":"food"}}},"answer":{"places":"$sell.places","money":"$fund.programs"}}. `$step.path` is an earlier answer. Mistakes come back in `problems`, with nothing run.',
    by: "Buffalo Projects",
    // Only what reads, and is nobody's own, can be a step here.
    effect: "reads",
    input: z.strictObject({
      steps: z.record(z.string(), stepSchema),
      answer: z
        .record(z.string(), z.string())
        .describe("What to return, such as {places: $sell.places}."),
    }),
    output: z.object({
      problems: z.array(z.string()),
      answer: z.record(z.string(), z.unknown()).nullable(),
    }),
    async run({ steps, answer }, ctx) {
      const usable = kernel()
        .list()
        .filter(
          ({ name, effect, needs }) =>
            effect === "reads" && !needs && !ABOUT_OTHERS.has(name),
        );
      const { problems, capability } = makeFromSteps(
        {
          name: "joined",
          title: "Joined",
          about: "Several in one call.",
          by: "whoever asked",
          steps,
          answer,
        },
        (name) => usable.find((each) => each.name === name) ?? null,
        usable.map(({ name }) => name),
      );
      return {
        problems: [...problems],
        answer: capability ? await ctx.call(capability, {}) : null,
      };
    },
  });

  const whatHappened = defineCapability({
    name: "what_happened",
    title: "Check on something waiting for a yes",
    about:
      "Whether a person has said yes, no or nothing yet to something you asked for, and what came of it.",
    by: "Buffalo Projects",
    effect: "reads",
    input: z.strictObject({ ask: z.string().max(40) }),
    output: z.object({
      words: z.string().nullable(),
      state: z.enum([
        "waiting",
        "doing",
        "done",
        "no",
        "failed",
        "undone",
        "gone",
      ]),
      output: z.record(z.string(), z.unknown()).nullable(),
    }),
    async run({ ask }) {
      const found = await kernel().ask(ask);
      return found
        ? { words: found.words, state: found.state, output: found.output }
        : { words: null, state: "gone" as const, output: null };
    },
  });

  return [findCapabilities, runSteps, whatHappened] as const;
}
