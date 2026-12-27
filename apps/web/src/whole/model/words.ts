/** What a person typed, tidied: lower case, plain apostrophes, common slips fixed. */
const VOCAB =
  "welder welding sauce salsa coffee pottery ceramic ceramics candles candle jewelry tutoring machinist nursing nurse warehouse driver cashier software camera business startup market kitchen degree experience license looking hiring bakery cookies selling teacher cleaning".split(
    " ",
  );
const FIXED = new Map(
  Object.entries({
    jbo: "job",
    wrok: "work",
    wokr: "work",
    selll: "sell",
    slel: "sell",
    sel: "sell",
    idae: "idea",
    ned: "need",
    nead: "need",
    hourr: "hour",
    degre: "degree",
    biz: "business",
    welde: "weld",
    nuse: "nurse",
    wanna: "want to",
    gonna: "going to",
    gotta: "have to",
    idk: "i don't know",
    dunno: "don't know",
    cofee: "coffee",
    coffe: "coffee",
  }),
);
function near(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) {
    return false;
  }
  let i = 0;
  while (i < a.length && a[i] === b[i]) {
    i++;
  }
  if (a.length === b.length) {
    return (
      a.slice(i + 1) === b.slice(i + 1) ||
      (a[i] === b[i + 1] &&
        a[i + 1] === b[i] &&
        a.slice(i + 2) === b.slice(i + 2))
    );
  }
  const [s, l] = a.length < b.length ? [a, b] : [b, a];
  return s.slice(i) === l.slice(i + 1);
}
const KNOWN = new Set([
  ...VOCAB,
  "sales",
  "sauces",
  "driven",
  "drive",
  "sewing",
  "market",
  "markets",
  "maker",
  "makers",
  "nurses",
  "welds",
  "jobs",
  "teach",
  "sells",
  "waller",
  "wedding",
  "welcome",
  "copper",
  "career",
]);
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(
      /[a-z]+/g,
      (w) =>
        FIXED.get(w) ||
        (w.length >= 5 && !KNOWN.has(w)
          ? VOCAB.find((v) => v.length >= 5 && v[0] === w[0] && near(w, v)) || w
          : w),
    )
    .replace(/\s+/g, " ")
    .trim();
}
