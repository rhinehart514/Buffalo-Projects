/** The parts of a sentence that set a filter: an amount, a town, hours, what somebody makes. Each is read here and nowhere else. */

import type { Filters, Shift } from "./contracts";

import { EVENT_TOPIC_WORDS } from "@/events/topicWords";

/** Lower case, no apostrophes or closing marks, one space at each end. */
export const plainWords = (text: string): string =>
  ` ${text
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[?!.;:)(]+(?=\s|$)/g, " ")
    .replace(/\s+/g, " ")
    .trim()} `;

const WORDS = new Map(
  Object.entries({
    ten: 10,
    fifteen: 15,
    twenty: 20,
    thirty: 30,
    forty: 40,
    fifty: 50,
    sixty: 60,
    hundred: 100,
  }),
);
/** The first amount somebody names. "5 grand", "$25/hr", "60k" and "twenty five an hour" all count. */
export function amount(
  s: string,
): { n: number; unit?: "hour" | "year"; at: string } | null {
  const w =
      /\b(ten|fifteen|twenty|thirty|forty|fifty|sixty)[ -]?(one|two|three|four|five|six|seven|eight|nine)?\b(?= (?:an|a|per|dollars|bucks|hour))/.exec(
        s,
      ),
    un = [
      "",
      "one",
      "two",
      "three",
      "four",
      "five",
      "six",
      "seven",
      "eight",
      "nine",
    ];
  const per = /\b(an hour|per hour|hourly|hr)\b|\/ ?h/.test(s)
    ? ("hour" as const)
    : /\b(a year|per year|yearly|annual(ly)?|salary)\b|\/ ?y/.test(s)
      ? ("year" as const)
      : undefined;
  if (w) {
    return {
      n: (WORDS.get(w[1]!) ?? 0) + Math.max(0, un.indexOf(w[2] || "")),
      unit: per || "hour",
      at: w[0],
    };
  }
  const m =
    /\$\s?(\d[\d,]*(?:\.\d+)?)\s?(k|grand|thousand|m|million)?\b|\b(\d[\d,]*(?:\.\d+)?)\s?(k|grand|thousand|million)\b|\b(\d[\d,]*(?:\.\d+)?)\s?(?=dollars|bucks|an hour|a year|per hour|per year|\/ ?h|hourly|hr\b)|(?:at least|over|above|more than|under|below|less than|up to|from|make|pays?|paying|min(?:imum)?) (\d[\d,]*(?:\.\d+)?)\b(?! (?:years?|miles?|minutes?|days?|people))/.exec(
      s,
    );
  if (!m) {
    return null;
  }
  const v = parseFloat((m[1] || m[3] || m[5] || m[6])!.replace(/,/g, "")),
    k = m[2] || m[4] || "",
    n = v * (/^m/.test(k) ? 1e6 : k ? 1e3 : 1);
  return n > 0
    ? { n, unit: per || (n >= 500 ? "year" : "hour"), at: m[0] }
    : null;
}
/** Whether an amount is the most they said, not the least. */
export const isCeiling = (s: string): boolean =>
  /\b(under|below|less than|up to|at most|max(imum)?|no more than)\b/.test(s);

export function townIn(
  s: string,
  towns: readonly string[],
): string | undefined {
  return towns
    .filter(
      (t) =>
        (t.length > 3 && s.includes(` ${t.toLowerCase()} `)) ||
        s.includes(` ${t.toLowerCase()},`),
    )
    .sort((a, b) => b.length - a.length)[0];
}
/** Places people name that are not around Buffalo, so nothing here is there. */
const AWAY =
  /\b(?:in|near|around|to) (rochester|syracuse|albany|utica|ithaca|new york city|nyc|manhattan|brooklyn|toronto|pittsburgh|cleveland|erie,? pa|boston|chicago|los angeles|florida|texas|california|canada|pennsylvania|ohio)\b/;
export const awayIn = (s: string): string | undefined => AWAY.exec(s)?.[1];

export const SHIFT_WORDS: readonly [Shift, RegExp][] = [
  [
    "night",
    /\b(nights?|night ?shifts?|third shifts?|3rd shifts?|overnights?|graveyard(?: shifts?)?)\b/,
  ],
  ["evening", /\b(evenings?|(?:second|2nd|evening) shifts?)\b/],
  ["weekend", /\b(weekends?|saturdays?|sundays?)\b/],
  ["day", /\b(days|day ?shifts?|daytime|(?:first|1st) shifts?|mornings?)\b/],
];
const NOT =
  "(?:no|not|never|without|except|cant (?:do|work)|cannot (?:do|work)|wont (?:do|work)|dont (?:want|do|work)|hate|avoid|skip|nothing at|nothing on|nothing)(?: (?:any|to|do|work|working|on|at|the))*";
/** Anything they said about hours: the shift they want, the ones they can't do, and the sentence without those words. */
export function shiftsIn(s: string): {
  shift?: Shift;
  without: Shift[];
  rest: string;
} {
  const one = SHIFT_WORDS.map(([, re]) => re.source.replaceAll("\\b", "")).join(
    "|",
  );
  const without: Shift[] = [];
  // "Home every night" is about getting home.
  const said = s.replace(
    /\b(?:home|back|off|free|last|every|each|good)(?: (?:every|each|by|at|on|for))? (?:the )?(?:nights?|weekends?|evenings?)\b/g,
    " ",
  );
  // "no nights or weekends" leaves out both.
  let rest = said.replace(
    new RegExp(
      `\\b${NOT} (?:${one})(?:(?:,| or| and| nor| no)+ (?:${one}))*\\b`,
      "g",
    ),
    (words) => {
      for (const [shift, re] of SHIFT_WORDS) {
        if (re.test(words)) {
          without.push(shift);
        }
      }
      return " ";
    },
  );
  let shift: Shift | undefined;
  for (const [name, re] of SHIFT_WORDS) {
    if (re.test(rest)) {
      shift ??= name;
      rest = rest.replace(new RegExp(re.source, "g"), " ");
    }
  }
  return { ...(shift ? { shift } : {}), without, rest };
}
/** Hours in a posting's own title: "Nurse - Night Shift", "Overnight Stocker". */
export function shiftsTitled(title: string): Shift[] {
  const text = title.toLowerCase();
  return (
    [
      ["night", /\b(night ?shift|nights|overnights?|3rd shift|third shift)\b/],
      ["evening", /\b(evenings?|2nd shift|second shift)\b/],
      ["weekend", /\b(weekends?|weekender)\b/],
      ["day", /\b(day ?shift|days|1st shift|first shift)\b/],
    ] as const
  ).flatMap(([shift, re]) => (re.test(text) ? [shift] : []));
}

export const NO_DEGREE =
  /\b(?:(?:no|without an?|without|dont have an?|dont have|dont need an?|dont need|never went to|didnt go to|didnt finish|skip) ?(?:college )?(?:degrees?|college|diploma)|(?:only|just) (?:have )?(?:a )?(?:ged|high school(?: diploma)?)|high school only|degree not required)\b/;
export const NEW_TO_IT =
  /\b(no (?:work |prior |job )?experience|without (?:any )?experience|first job|entry.?level|never (?:worked|had a job)|new grad(?:uate)?|beginners?)\b/;
export const REMOTE =
  /\b(remote(?:ly)?|work(?:ing)? from home|from home|wfh|telecommut\w*)\b/;
export const PART_TIME = /\bpart.?time\b/;
export const FULL_TIME = /\bfull.?time\b/;

type Makes = NonNullable<Filters["makes"]>;
export const MAKES: [Makes, RegExp][] = [
  [
    "food",
    /\b(food|sauces?|salsa|bak(?:e|ed|ing|ery)|bread|cookies?|cakes?|jams?|coffee|snacks?|pickles?|honey|candy)\b/,
  ],
  [
    "farm",
    /\b(farm(?: goods)?|vegetables?|eggs|produce|flowers|meat|plants)\b/,
  ],
  ["art", /\b(art|paintings?|prints?|photos?)\b/],
  [
    "crafts",
    /\b(crafts?|candles?|soaps?|jewelry|pottery|ceramics|knit\w*|quilts?|mugs?|handmade)\b/,
  ],
];
export const makesOf = (said: string): Makes | undefined =>
  MAKES.find(([, re]) => re.test(plainWords(said)))?.[0];

/** Topics that say how or for whom, so a topic that says what comes before them. */
const LOOSE = ["free", "networking", "workshops", "small-business"];
/** The one event topic a sentence is about, and the words that named it. */
export function topicIn(s: string): { topic: string; re: RegExp } | undefined {
  const named = EVENT_TOPIC_WORDS.filter(([re]) => re.test(s)).map(
    ([re, topic]) => ({ topic: topic as string, re }),
  );
  // "library events for toddlers" is about the library.
  return (
    named.find(({ topic }) => topic === "library") ??
    named.find(({ topic }) => topic === "careers") ??
    named.find(({ topic }) => !LOOSE.includes(topic)) ??
    named.find(({ topic }) => topic === "small-business") ??
    named.find(({ topic }) => topic === "networking") ??
    named.find(({ topic }) => topic === "free")
  );
}
