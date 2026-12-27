/** A plain first draft: their words, the source's facts, and [blanks] for what nobody has said. Nothing is ever sent. */
import type { Card, Data, Thing } from "../contract";

import { clip } from "./data";
import { kindOf } from "./kinds";
import { now_ } from "./you";

export function template(d: Data, thing: Thing, card: Card): { words: string } {
  const t = now_(thing);
  const words =
    card.ready?.words ||
    kindOf(card.kind)?.draft?.(d, t, card) ||
    `${card.title}\n\nIn your words: "${clip(t.said, 200)}"\n\nWhat you want from this: [one line]\nWhat you need first: [one thing]`;
  return { words };
}
