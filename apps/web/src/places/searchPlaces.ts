// Finds the places a plain request names: "warehouse job near Tonawanda, no
// degree" is near Tonawanda, not near "tonawanda no degree".

import { listWnyPlaceSpellings } from "./wnyMunicipalities";

/** Lowercase words with each punctuation break kept as its own "," token. */
export function segmentText(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/_+/g, " ")
    .replace(/\s*\/\s*/g, " / ")
    .replace(/[;!?()"“”\n]|[,:](?!\d)|\s[-–—]+\s|–|—/g, " , ")
    .replace(/\.(?=\s|$)/g, (_dot, at: number, text: string) =>
      /\b(?:st|mt|ft)$/.test(text.slice(0, at)) ? "." : " , ",
    )
    .replace(/[^a-z0-9$+.#,/'-]+/g, " ")
    .replace(/(?:\s*,(?!\d)\s*)+/g, " , ")
    .replace(/\s+/g, " ")
    .replace(/^[\s,]+|[\s,]+$/g, "");
}

const KNOWN_PLACE_NAMES = [
  ...listWnyPlaceSpellings().map(segmentText),
  "western new york",
  "wny",
]
  // Longest first, so "East Aurora" is not read as "East".
  .sort((left, right) => right.length - left.length)
  .map((name) => name.replace(/\./g, "\\.?"))
  .join("|");
/** A listed place, with the words that only say it is one ("the … area"). */
const KNOWN_PLACE = new RegExp(
  `^(?:the )?((?:${KNOWN_PLACE_NAMES})(?: county)?)(?: (?:area|region|metro|suburbs|ny|new york))*(?= |$)`,
);
const ANOTHER_PLACE = /^(?: (?:,|\/|or|and))+ /;

/** Words that start the next part of a request, never part of a place. */
const AFTER_PLACE = new Set(
  (
    "with without that which who where when for from to by at on in near around and or but not no " +
    "pay pays paying paid salary making earning over above under below less more up max maximum min minimum least most " +
    "remote hybrid onsite on-site full part full-time part-time entry entry-level junior senior starting " +
    "seasonal temporary temp contract internship internships " +
    "job jobs role roles work hiring event events meetup meetups workshop workshops class classes " +
    "this next tonight today tomorrow weekend weekends weekday weekdays during before after until"
  ).split(" "),
);
const MAX_PLACE_LENGTH = 33;

export interface PlaceReading {
  locations: string[];
  /** Every word the places took from the request. */
  words: string[];
  /** The text given, without the "near …" phrase. */
  rest: string;
}

/**
 * The places after "in", "near" or "around". A listed Western New York place
 * wins wherever it is; otherwise the first phrase is taken as typed, up to
 * punctuation or the next criterion. `text` comes from `segmentText`.
 */
export function readPlaces(text: string): PlaceReading {
  const openings = [...text.matchAll(/(?:^| )(?:in|near|around)(?= )/g)].map(
    ({ index, 0: words }) => ({ start: index, from: index + words.length + 1 }),
  );
  for (const { start, from } of openings) {
    const locations: string[] = [];
    let at = from;
    let next = KNOWN_PLACE.exec(text.slice(at));
    while (next?.[1]) {
      locations.push(next[1]);
      at += next[0].length;
      const joiner = ANOTHER_PLACE.exec(text.slice(at))?.[0];
      next = joiner ? KNOWN_PLACE.exec(text.slice(at + joiner.length)) : null;
      at += next && joiner ? joiner.length : 0;
    }
    if (locations.length) {
      return reading(locations, text, start, from, at);
    }
  }
  for (const { start, from } of openings) {
    const words: string[] = [];
    for (const word of text.slice(from).split(" ")) {
      if (AFTER_PLACE.has(word) || !/^[a-z][a-z.'-]*$/.test(word)) {
        break;
      }
      words.push(word);
    }
    const place = words.join(" ");
    if (
      place.length > 1 &&
      place.length <= MAX_PLACE_LENGTH &&
      place !== "the" &&
      words[0] !== "person"
    ) {
      return reading([place], text, start, from, from + place.length);
    }
  }
  return { locations: [], words: [], rest: text };
}

function reading(
  locations: string[],
  text: string,
  start: number,
  from: number,
  end: number,
): PlaceReading {
  return {
    locations,
    words: text.slice(from, end).split(" "),
    rest: `${text.slice(0, start)} , ${text.slice(end)}`,
  };
}
