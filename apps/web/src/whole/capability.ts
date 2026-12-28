import { z } from "zod";

import type { Rule } from "./contract";
import { readBuffaloRows } from "./buffalo";
import { wholeOpen, wholeOpenFor } from "./gate";
import { prepare } from "./model/data";
import { start, type State, type Thing } from "./model/engine";
import { partsOf, shape } from "./model/projectKinds";
import RULES from "./model/rules.json";
import { kept, nextId } from "./own";
import { changeThing } from "./saved";
import {
  savedStateSchema,
  THINGS_MOST,
  trackSchema,
  type SavedState,
} from "./savedContract";

import { personReadRefusal } from "@/account/personRead";
import { CannotCall, defineCapability, whoIn } from "@/kernel/contract";
import { getSiteUrl } from "@/lib/siteOrigin";
import { adminDb } from "@/services/firebaseAdmin";

const LIST_PATH = "/new";

const inputSchema = z.strictObject({
  said: z
    .string()
    .trim()
    .min(2)
    .max(400)
    .optional()
    .describe(
      "What they're doing, in their own words: I make candles in Tonawanda.",
    ),
  for: trackSchema
    .optional()
    .describe("Only when the words leave it open. work: a job they want."),
  id: z
    .string()
    .max(20)
    .optional()
    .describe("To change one: its id in buffalo.now's person.making."),
  have: z
    .array(z.string().trim().min(1).max(80))
    .max(20)
    .optional()
    .describe("Parts they told you they already have. Adds; never takes off."),
  stuck: z
    .string()
    .trim()
    .max(400)
    .optional()
    .describe("What they said they're stuck on. Empty clears it."),
});
type Change = z.output<typeof inputSchema>;

const outputSchema = z.object({
  did: z.enum(["added", "changed", "already"]),
  thing: z.object({
    id: z.string(),
    said: z.string(),
    name: z.string(),
    for: trackSchema,
    have: z.array(z.string()),
    projectId: z.string().nullable(),
    stuck: z.string().nullable(),
  }),
  link: z.string().describe("Where they see it, change it or take it off."),
});

const plainly = (words: string) =>
  words
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** The parts these words name, or what there is to choose from. */
function partIds(thing: Thing, have: readonly string[]): string[] {
  const parts = partsOf(thing);
  return have.map((said) => {
    const part = parts.find(({ id, name, done }) =>
      [id, name, done].some((each) => plainly(each) === plainly(said)),
    );
    if (!part) {
      throw new CannotCall(
        "input",
        parts.length > 0
          ? `have: no "${said}" for ${thing.name}. There is ${parts.map(({ name }) => name).join(", ")}.`
          : `have: ${thing.name} has no parts to tick.`,
      );
    }
    return part.id;
  });
}

/** What typing these words on the site would make. */
type Reads = (said: string, id: number, track?: Change["for"]) => Thing;

/**
 * Their list with one thing added or changed, each change a line on that
 * thing's own record saying whose agent made it. Never takes anything off.
 */
export function listWith(
  held: SavedState | null,
  { said, for: track, id, have = [], stuck }: Change,
  { by, day, reads }: { by: string | null; day: string; reads: Reads },
): {
  readonly did: "added" | "changed" | "already";
  readonly id: string;
  readonly state: State;
} {
  const state = kept(held);
  const same =
    said && state.things.find((x) => plainly(x.said) === plainly(said));
  const was = id ? state.things.find((x) => x.id === id) : same || undefined;
  if (id && !was) {
    throw new CannotCall(
      "input",
      `id: nothing on their list is ${id}. buffalo.now lists it under person.making.`,
    );
  }
  if (!was && !said) {
    throw new CannotCall(
      "input",
      "Send said, their own words, to add one, or id to change one.",
    );
  }
  if (!was && state.things.length >= THINGS_MOST) {
    throw new CannotCall(
      "input",
      `Their list holds ${THINGS_MOST}, and it is full.`,
    );
  }
  const lines: string[] = [];
  const who = by ?? "You";
  let thing = was ?? reads(said ?? "", nextId(state, state.things), track);
  if (!was) {
    lines.push(by ? `${by} added this for you` : "Started here");
  } else if (id && said && said !== was.said) {
    const read = reads(said, 0, track);
    const parts = new Set(partsOf(read).map((part) => part.id));
    thing = {
      ...was,
      said,
      // A project keeps the name it has.
      name: was.project ? was.name : read.name,
      icon: read.icon,
      track: read.track,
      kin: read.kin,
      have:
        read.kin === was.kin ? was.have : was.have.filter((x) => parts.has(x)),
    };
    lines.push(`${who} changed your words from “${was.said}”`);
  } else if (track && track !== was.track) {
    thing = { ...was, track };
    lines.push(`${who} changed what this is for`);
  }
  const more = partIds(thing, have).filter((x) => !thing.have.includes(x));
  if (more.length > 0) {
    const added = [...new Set(more)];
    thing = { ...thing, have: [...thing.have, ...added] };
    const names = partsOf(thing).filter((part) => added.includes(part.id));
    lines.push(`${who} ticked ${names.map(({ name }) => name).join(", ")}`);
  }
  if (stuck !== undefined && stuck !== (state.stuck?.[thing.id] ?? "")) {
    lines.push(
      stuck
        ? `${who} wrote what you’re stuck on: ${stuck}`
        : `${who} cleared what you were stuck on`,
    );
  }
  return {
    did: lines.length === 0 ? "already" : was ? "changed" : "added",
    id: thing.id,
    state: {
      ...state,
      things: was
        ? state.things.map((x) => (x.id === was.id ? thing : x))
        : [...state.things, thing],
      on: state.on || thing.id,
      stuck:
        stuck === undefined
          ? state.stuck
          : { ...state.stuck, [thing.id]: stuck },
      log: [
        ...state.log,
        ...lines.map((what) => ({ t: thing.id, at: day, what })),
      ],
    },
  };
}

export const saveToList = defineCapability({
  name: "save_to_list",
  title: "Add to your person's list",
  about:
    "Add what your person says they're making, selling, looking for or stuck on to their own list on Buffalo Projects, or change one that's there. Only when they ask you to keep it, in their words. It shows on their list when they sign in, marked as added by you, and only they can take it off. Private to them. Asking twice adds it once.",
  by: "Buffalo Projects",
  effect: "keeps",
  idempotent: true,
  needs: "record",
  // The list is only on the new app, so nothing is kept where they can't see it.
  open: wholeOpen,
  path: LIST_PATH,
  input: inputSchema,
  output: outputSchema,
  async run(input, ctx) {
    const { actor, principalId, scopes, projectIds } = whoIn(ctx);
    const refusal = personReadRefusal({ scopes, projectIds });
    if (refusal || !wholeOpenFor(principalId)) {
      throw new CannotCall(
        "refused",
        refusal ?? "Their list isn't open to them yet.",
      );
    }
    const data = prepare(
      await readBuffaloRows(ctx.now),
      // SAFETY: rules.json is checked against this type where the app loads it.
      RULES as Rule[],
    );
    const reads: Reads = (said, id, track) => {
      const read = start(data, said, ctx.today, id);
      return shape(track ? { ...read, track } : read);
    };
    let did: z.output<typeof outputSchema>["did"] = "already";
    const thing = await changeThing(adminDb, principalId, ctx.now, (held) => {
      const next = listWith(held, input, {
        by: actor.kind === "agent" ? actor.label : null,
        day: ctx.today,
        reads,
      });
      did = next.did;
      return {
        id: next.id,
        state:
          did === "already"
            ? null
            : savedStateSchema.parse(JSON.parse(JSON.stringify(next.state))),
      };
    });
    return { did, thing, link: `${getSiteUrl()}${LIST_PATH}` };
  },
});
