import { readEventSchedule } from "./eventTiming";

/*
 * Whether an event moved, told from the words for when it happens. Saves and
 * past refreshes hold those words as they were written that day, so they are
 * compared by what they say: a new format or a tidied cadence is not a new
 * time.
 */

const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
const MONTH = String.raw`(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)`;
const MONTH_DAY = new RegExp(
  String.raw`\b(${MONTH})\.? (\d{1,2})(?:st|nd|rd|th)?\b(?!:)(?:,? (\d{4})\b)?`,
  "giu",
);
/** "Dec 5-6, 2026": two days of one month. */
const MONTH_DAYS = new RegExp(
  String.raw`\b(${MONTH})\.? (\d{1,2})\s*[-–—]\s*(\d{1,2})\b(?!:|\s*[ap]\.?m)(,? \d{4}\b)?`,
  "giu",
);
/** Stands for the year of "Dec 18", which names none. */
const NO_YEAR = "0000";

/** "8 to 10 PM" starts in the evening too; "11 to 1 PM" in the morning. */
function startHalf(start: string, end: string, half: string): string {
  return Number.parseInt(start) % 12 <= Number.parseInt(end) % 12
    ? half
    : half.toLowerCase() === "pm"
      ? "am"
      : "pm";
}

/** The words with dates, times and "to" put the way `writeEventWords` does. */
function inWrittenForm(words: string): string {
  return words
    .replace(/[;,]?\s*checked\b.*$/iu, "")
    .replace(/\bnoon\b/giu, "12 PM")
    .replace(/\bmidnight\b/giu, "12 AM")
    .replace(
      /\b(1[3-9]|2[0-3]):(\d{2})\b/gu,
      (_, hour: string, minute: string) => `${Number(hour) - 12}:${minute} PM`,
    )
    .replace(MONTH_DAYS, "$1 $2$4 to $1 $3$4")
    .replace(
      MONTH_DAY,
      (_, month: string, day: string, year: string = NO_YEAR) =>
        `${year}-${String(MONTHS.indexOf(month.slice(0, 3).toLowerCase()) + 1).padStart(2, "0")}-${day.padStart(2, "0")}`,
    )
    .replace(/(\d)\s*([ap])\.?m\b\.?/giu, "$1 $2m")
    .replace(/\s*[–—]\s*|\s+-\s+|\s+(?:until|through|till)\s+/giu, " to ")
    .replace(/(\d ?[ap]m|\d:\d{2})\s*-\s*(?=\d)/giu, "$1 to ")
    .replace(
      /(?<![-:\d])(\d{1,2}(?::\d{2})?)(?:-| to )(\d{1,2}(?::\d{2})?) ([ap]m)\b/giu,
      (_, start: string, end: string, half: string) =>
        `${start} ${startHalf(start, end, half)} to ${end} ${half}`,
    )
    .replace(/(\d{4}-\d{2}-\d{2})(?:,|\s+(?:at|from)\b)+\s*/giu, "$1 ");
}

/** What a cadence can state. "Bi-weekly" is every other week. */
const CADENCE: ReadonlyArray<readonly [string, RegExp]> = [
  ["first", /\b(?:first|1st)\b/iu],
  ["second", /\b(?:second|2nd)\b/iu],
  ["third", /\b(?:third|3rd)\b/iu],
  ["fourth", /\b(?:fourth|4th)\b/iu],
  ["last", /\blast\b/iu],
  ["other", /\bevery other\b|\bbi-?(?:week|month)/iu],
  ["day", /\b(?:daily|every day|each day)\b/iu],
  ["weekday", /\bweekdays?\b/iu],
  ["weekend", /\bweekends?\b/iu],
  ["week", /week(?:s|ly)?\b/iu],
  ["month", /month(?:s|ly)?\b/iu],
  ["quarter", /\bquarter(?:s|ly)?\b/iu],
  ["year", /\b(?:annual(?:ly)?|yearly|(?:every|each|a) year)\b/iu],
  ["semester", /\bsemesters?\b/iu],
  ["spring", /\bspring\b/iu],
  ["summer", /\bsummer\b/iu],
  ["fall", /\b(?:fall|autumn)\b/iu],
  ["winter", /\bwinter\b/iu],
];
const WEEKDAY =
  /\b(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?s?\b/giu;
/** "May" needs its capital: "times may vary" names no month. */
const MONTH_OR_YEAR = new RegExp(
  String.raw`\b(?!may\b)${MONTH}\b|\b20\d{2}\b`,
  "giu",
);

const named = (words: string, pattern: RegExp) =>
  (words.match(pattern) ?? []).map((word) =>
    /^2/u.test(word) ? word : word.slice(0, 3).toLowerCase(),
  );

/** "The 5th of each month"; 1st to 4th are in CADENCE, by word or number. */
const ORDINAL = /\b(?:[5-9]|[12]\d|3[01])(?:st|nd|rd|th)\b/giu;
const CALLED_OFF = /\b(?:postponed|rescheduled|cancell?ed)\b/iu;
const CLOCK = /\b(\d{1,2})(?::(\d{2}))? ?([ap])m\b/giu;

/** Times past the first stretch: a second session on the same or another day. */
function laterTimes(
  words: string,
  first: ReadonlyArray<number | null>,
): number[] {
  return [...words.matchAll(CLOCK)]
    .map(
      ([, hour, minute, half]) =>
        (Number(hour) % 12) * 60 +
        Number(minute ?? 0) +
        (half?.toLowerCase() === "p" ? 12 * 60 : 0),
    )
    .filter((minutes) => !first.includes(minutes));
}

/** Numbers no pattern here reads ("2026-02", "10:00" with no half), as written. */
function unread(words: string): string[] {
  return (
    words
      .replace(/\d{4}-\d{2}-\d{2}/gu, " ")
      .replace(CLOCK, " ")
      .replace(/\b\d{1,2}(?:st|nd|rd|th)\b/giu, " ")
      .match(/\d+/gu) ?? []
  );
}

/** One date says its own weekday; several, or a cadence, need the words. */
function cadenceOf(words: string, dates: number): string[] {
  const said =
    dates === 1
      ? []
      : [
          ...named(words, WEEKDAY),
          ...(dates > 1
            ? []
            : [
                ...CADENCE.flatMap(([name, says]) =>
                  says.test(words) ? [name] : [],
                ),
                ...(words.match(ORDINAL) ?? []).map((day) => day.toLowerCase()),
                ...named(words, MONTH_OR_YEAR),
                ...named(words, /\bMay\b/gu),
              ]),
        ];
  return [...new Set(said)].sort();
}

function meaningOf(words: string, yearless: boolean): string {
  const read = yearless
    ? words.replace(/\b\d{4}(?=-\d{2}-\d{2}\b)/gu, NO_YEAR)
    : words;
  const { dates, lastDate, startMinutes, endMinutes, unbroken } =
    readEventSchedule(read);
  return JSON.stringify({
    dates,
    lastDate,
    startMinutes,
    endMinutes,
    unbroken,
    later: laterTimes(read, [startMinutes, endMinutes]),
    unread: unread(read),
    calledOff: CALLED_OFF.exec(read)?.[0].toLowerCase().slice(0, 6),
    cadence: cadenceOf(read, dates.length + (lastDate ? 1 : 0)),
  });
}

/** Whether two wordings of when an event happens state different times. */
export function eventTimeChanged(was: string, now: string): boolean {
  const written = [inWrittenForm(was), inWrittenForm(now)] as const;
  const yearless = written.some((words) => words.includes(`${NO_YEAR}-`));
  return meaningOf(written[0], yearless) !== meaningOf(written[1], yearless);
}
