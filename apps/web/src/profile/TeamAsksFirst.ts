/**
 * What a team's assistant always checks with a person about first. It is
 * stored as one plain sentence (`AgentRules.asksFirst`); on screen it is a
 * few pressable choices plus "Something else" in the owner's own words.
 */

/** As long as the saved sentence may be (the contract's limit). */
export const ASKS_FIRST_MAX = 200;

export const ASKS_FIRST_CHOICES = [
  { key: "money", label: "Money", words: "money" },
  { key: "people", label: "People", words: "people" },
  { key: "promise", label: "A new promise", words: "a new promise" },
  {
    key: "dates",
    label: "Dates and deadlines",
    words: "dates and deadlines",
  },
  {
    key: "public",
    label: "Posting in public",
    words: "posting in public",
  },
] as const;

export type AsksFirstChoice = (typeof ASKS_FIRST_CHOICES)[number]["key"];

export interface AsksFirstPick {
  choices: AsksFirstChoice[];
  /** Anything else, in the owner's words. */
  other: string;
}

const LEAD = "Anything about ";

/** "a", "a or b", "a, b or c". */
function list(items: string[]): string {
  if (items.length < 2) {
    return items.join("");
  }
  return `${items.slice(0, -1).join(", ")} or ${items.at(-1) ?? ""}`;
}

/**
 * The sentence the picks make. Choices keep the order they're offered in;
 * "something else" comes last. Something else on its own is saved as typed.
 */
export function composeAsksFirst(pick: AsksFirstPick): string {
  const other = pick.other.trim().replace(/\s+/g, " ");
  const words = ASKS_FIRST_CHOICES.filter((choice) =>
    pick.choices.includes(choice.key),
  ).map((choice) => choice.words);
  if (words.length === 0) {
    return other;
  }
  return `${LEAD}${list(other ? [...words, other] : words)}`;
}

/**
 * The picks a saved sentence came from. A sentence these choices can't make
 * again exactly goes back whole into "something else", so nothing is lost.
 */
export function readAsksFirst(text: string): AsksFirstPick {
  const whole: AsksFirstPick = { choices: [], other: text.trim() };
  if (!text.startsWith(LEAD)) {
    return whole;
  }
  const rest = text.slice(LEAD.length);
  const cut = rest.lastIndexOf(" or ");
  const items =
    cut === -1
      ? [rest]
      : [...rest.slice(0, cut).split(", "), rest.slice(cut + " or ".length)];
  const choices: AsksFirstChoice[] = [];
  const others: string[] = [];
  for (const item of items) {
    const found = ASKS_FIRST_CHOICES.find((choice) => choice.words === item);
    if (found && others.length === 0) {
      choices.push(found.key);
    } else {
      others.push(item);
    }
  }
  const pick = { choices, other: others.join(", ") };
  return choices.length > 0 && composeAsksFirst(pick) === text ? pick : whole;
}
