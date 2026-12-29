/** What a person typed, tidied: lower case, plain apostrophes, common slips fixed. */
const VOCAB =
  "welder welding sauce salsa coffee pottery ceramic ceramics candles candle jewelry tutoring machinist nursing nurse warehouse driver cashier software camera business startup market kitchen degree experience license looking hiring bakery cookies selling teacher cleaning vendor vendors funding permit permits electrician plumber restaurant mechanic cofounder apartment events weekend".split(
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
    trynna: "trying to",
    tryna: "trying to",
    lookin: "looking",
    liscense: "license",
    lisence: "license",
    lisense: "license",
    licence: "license",
    licences: "licenses",
    mony: "money",
    grnt: "grant",
    evnts: "events",
    resturant: "restaurant",
    apt: "apartment",
    wknd: "weekend",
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
  "event",
  "weekends",
  "funded",
  "license",
  "licensed",
  "licenses",
  "vendor",
  "baker",
  "bakers",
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
          ? VOCAB.find(
              (v) =>
                v.length >= 5 && v[0] === w[0] && `${v}s` !== w && near(w, v),
            ) || w
          : w),
    )
    .replace(/\s+/g, " ")
    .trim();
}

/** Ways to start talking that ask for nothing. */
const GREETING =
  /^(?:\s*(?:hi+|hello|hey+|yo|hola|heya|howdy|sup|good (?:morning|afternoon|evening|day)|buenos dias|buenas(?: tardes| noches)?|there|everyone|ok(?:ay)?|so|um+|well|please|por favor|gracias|thanks?|thank you)\b[\s,.!:)(]*)+/;
/** Spanish people mix into a request here. Not a translation: only the words that say what they want. */
const SPANISH: readonly (readonly [RegExp, string])[] = [
  [/\bfin de semana\b/g, "weekend"],
  [/\bmedio tiempo\b/g, "part time"],
  [/\btiempo completo\b/g, "full time"],
  [/\b(?:estoy )?busc(?:o|ando)\b/g, "looking for"],
  [/\bnecesit(?:o|amos)\b/g, "need"],
  [/\bquiero\b/g, "i want to"],
  [/\bdonde puedo\b/g, "where can i"],
  [/\b(?:trabajos?|empleos?)\b/g, "job"],
  [/\bcociner[oa]s?\b/g, "cook"],
  [/\blimpieza\b/g, "cleaning"],
  [/\benfermer[oa]s?\b/g, "nurse"],
  [/\bsoldador(?:es)?\b/g, "welder"],
  [/\b(?:almacen|bodega)\b/g, "warehouse"],
  [/\b(?:chofer|conductor)\b/g, "driver"],
  [/\bconstruccion\b/g, "construction"],
  [/\bdinero\b/g, "money"],
  [/\bprestamos?\b/g, "loan"],
  [/\bvender\b/g, "sell"],
  [/\bcomida\b/g, "food"],
  [/\bnegocios?\b/g, "business"],
  [/\bpermisos?\b/g, "permit"],
  [/\blicencia\b/g, "license"],
  [/\beventos?\b/g, "events"],
  [/\bhoy\b/g, "today"],
  [/\bmanana\b/g, "tomorrow"],
  [/\bayuda\b/g, "help"],
  [/\b(?:un|una|para|de|en|mi|el|la|los|las|y|con)\b/g, " "],
];
const SPOKEN =
  /\b(?:busco|buscando|necesito|quiero|trabajos?|empleos?|donde puedo|vender|dinero|negocio|eventos?)\b/;
/** What was typed, tidied, with the hello taken off and the Spanish words we know put in English. */
export function asked(text: string): string {
  let out = normalize(text.normalize("NFD").replace(/[\u0300-\u036f]/g, ""));
  if (SPOKEN.test(out)) {
    for (const [words, english] of SPANISH) {
      out = out.replace(words, english);
    }
  }
  return out.replace(GREETING, "").replace(/\s+/g, " ").trim();
}
