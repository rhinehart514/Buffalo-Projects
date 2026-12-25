/**
 * Which names in a public record belong to a business. Licenses and liquor
 * applications are often held in an owner's own name, and a private person is
 * never named here, so a name shows only when something in it says business:
 * a legal form, a trade or institution word, a number, a possessive
 * ("Joe's") or a leading "The". Everything else is withheld and the caller says so. It errs
 * toward withholding: "Marble and Rye" is lost so that "Marie Rye" is safe.
 */

const LEGAL_FORMS =
  "assn assoc associates association co company corp corporation cooperative coop foundation holdings inc incorporated lc llc llp lp ltd partners partnership pc pllc sons trust";

/** Trade words that are also common surnames (Baker, Burger, Church, Park) stay out. */
const TRADES =
  "academy agencies agency alehouse amusement amusements antiques apartment apartments appliance appliances apts arcade arena arts athletic auto automobile automotive autos bakery bank bar barbecue barbershop bbq bistro books boutique brewery brewing burgers cafe cafeteria cakes cannabis carwash casino caterers catering cellar center centers cheesecake chicken childcare cigar cinema cleaners cleaning clinic club coffee collision concerts condominiums construction contracting contractors convenience cookies creamery cuisine customs custard daycare dealers deli delicatessen dental design designs development diner distillery dollar donuts electric electronics enterprise enterprises entertainment equipment espresso events exchange express fabricating factory fireworks fitness florist festival food foods freight fuel furniture gallery garage gas gifts goods grill grille grocery group gym halal hardware health heating hospitality hospital hotel hots housing improvement improvements industries inn international investments jewelers juice kebab kitchen kitchens laundromat laundry lanes liquor liquors lodge lofts logistics lounge luncheonette lunch machine maintenance management manufacturing market marketplace marketing markets mart meats media medical metals mini mobile motel motor motors muffler museum music nightclub noodle noodles nursery nursing nutrition office parking parlor parts pastry pharmacy pizza pizzeria plaza plumbing plus poultry productions products properties property provisions pub ramen realty recycling refrigeration remodeling rental rentals repair repairs residences resources restaurant restaurants retail roofing rooming saloon salon sales salvage sausage scrap seafood service services shop shoppe shops snacks spa sports store stores storage studio studios subs suites supermarket supply supplies sushi systems taco tacos takeout taqueria tattoo tavern technologies tequila theater theatre thrift tire tires tobacco towing trading transport transportation treats truck trucking usa vape vending ventures warehouse welding wholesale wine wines wings";

const INSTITUTIONS =
  "armory authority baptist bmha building buffalo campus cathedral catholic charter city college commission community congregation council county department district episcopal evangelical fund institute islamic library lutheran masjid methodist ministries ministry mosque niagara orthodox parish presbyterian residence school schools seminary society synagogue town university village wny ymca youth ywca";

const LEGAL_FORM_SET = new Set(LEGAL_FORMS.split(" "));
const BUSINESS_WORDS = new Set(`${TRADES} ${INSTITUTIONS}`.split(" "));

/** "Jane Doe d/b/a Corner Deli" names a person first; the trade name follows. */
const TRADING_AS =
  /[\s,(]+(?:d\s*\/\s*b\s*\/\s*a|d\.b\.a\.?|dba|t\/a|aka)(?=[\s:])[\s:]*/iu;
/** Who mail goes to, which is a person. */
const CARE_OF = /\s*[,;:(-]?\s*(?:\bc\/o\b|\battn\b|\battention\b).*$/iu;
/** A name with a role beside it is a person's. */
const A_ROLE =
  /\b(?:owner|president|prop|proprietor|manager|agent|director|partner|estate of|est of|mr|mrs|ms)\b/iu;
/** Where one record field holds two names: "Elm Realty LLC - Jane Doe". */
const BETWEEN_NAMES = /\s+[-–]\s+|\s*[;/]\s*|,\s+/u;

function wordsOf(name: string): string[] {
  return name
    .toLocaleLowerCase("en-US")
    .replaceAll("’", "'")
    .replace(/\b(?:[a-z]\.){2,}/gu, (initials) => initials.replaceAll(".", ""))
    .split(/[^\p{L}\p{N}']+/u)
    .filter(Boolean);
}

const isLegalForm = (word: string) => LEGAL_FORM_SET.has(word);

/** Something beyond a legal form says business. */
function saysTrade(words: readonly string[]): boolean {
  return (
    (words[0] === "the" && words.length > 1) ||
    words.some(
      (word) =>
        BUSINESS_WORDS.has(word) || /\d/u.test(word) || /\p{L}'s$/u.test(word),
    )
  );
}

function saysBusiness(words: readonly string[]): boolean {
  return saysTrade(words) || words.some(isLegalForm);
}

function onlyBusiness(value: string): string | null {
  const name = value.replace(/^[\s,;:-]+|[\s,;:-]+$/gu, "");
  if (!name || A_ROLE.test(name) || !saysBusiness(wordsOf(name))) {
    return null;
  }
  // Beside a business that stands on its own, a run of two or more other
  // words may be a person. One word ("CVS/Pharmacy") is part of the name.
  const runs: { business: boolean; parts: string[]; words: number }[] = [];
  for (const part of name.split(BETWEEN_NAMES).filter(Boolean)) {
    const words = wordsOf(part);
    const business = saysBusiness(words) || words.join("") === "na";
    const last = runs.at(-1);
    if (last?.business === business) {
      last.parts.push(part);
      last.words += words.length;
    } else {
      runs.push({ business, parts: [part], words: words.length });
    }
  }
  const kept = runs.filter((run) => run.business || run.words < 2);
  const standsAlone = kept.some((run) =>
    run.parts.some((part) => wordsOf(part).some((word) => !isLegalForm(word))),
  );
  return kept.length < runs.length && standsAlone
    ? kept.flatMap((run) => run.parts).join(", ")
    : name;
}

/** The part of a record's name that is a business's, or null to withhold it. */
export function businessName(value: string | null | undefined): string | null {
  const name = value
    ?.replaceAll('"', "")
    .replace(/\s+/gu, " ")
    .replace(CARE_OF, "");
  if (!name) {
    return null;
  }
  const [holder = "", tradeName] = name.split(TRADING_AS, 2);
  const shown = (part: string) =>
    onlyBusiness(part.replace(/\([^)]*\)?/gu, " ").replace(/\s+/gu, " "));
  return (tradeName && shown(tradeName)) || shown(holder);
}
