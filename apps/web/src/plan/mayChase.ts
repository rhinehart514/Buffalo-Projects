import type { StepRule } from "@/openings/steps/contracts";
import { addDays } from "@/time/buffaloDate";

/**
 * Whether any office page a step quotes asks people not to chase it. Pages say
 * this in many ways, so a sentence is read for two things at once: getting in
 * touch, and any word against it. What can't be told apart counts as a no to
 * chasing: a missed reminder costs less than doing what the office asked not to.
 */
const IN_TOUCH =
  /\b(?:call(?:s|ed|ing|ers?)?|contact(?:s|ed|ing)?(?! surface)|(?:tele)?phon(?:es?|ed|ing)|e-?mail(?:s|ed|ing)?|inquir\w*|enquir\w*|quer(?:y|ies)|questions?|ask(?:s|ed|ing)?|status|progress|about (?:(?:your|an|any|the|pending|submitted) )+applications?|bother\w*|disturb\w*|updates|update on|discuss\w*|reach(?:ed|ing)?|follow(?:ing|ed)?[ -]?ups?|get(?:ting)? in touch|check(?:s|ing)? (?:on|in|up|back|with)|writ(?:e|ing) (?:to )?(?:us|the)|messag(?:es?|ing)|speak(?:ing)? (?:to|with)|chas(?:e|ing)|text(?:ing)? us)\b/iu;
const AGAINST =
  /\b(?:not?|never|cannot|can[’']?t|don[’']?t|\w+n[’']t|nor|neither|none|avoid\w*|refrain\w*|hold off|discourag\w*|prohibit\w*|forbid\w*|stop|unable|declin\w*|delay\w*|slow\w*|ignored|unanswered|rather than|instead of|wait(?:ing)? (?:to|for|until|till|at least|\d+))\b/iu;

/** Words that look like a no, or like getting in touch, and are neither. */
const HARMLESS: readonly RegExp[] = [
  // "Don't hesitate to call" and "no later than".
  /\b(?:not|never|don[’']?t) (?:hesitate|be (?:afraid|shy)|wait|delay|forget|fail) to\b/giu,
  /\bno (?:(?:later|longer|more|less|fewer|earlier|sooner) than|cost|charge|fee)\b|\bnot only\b/giu,
  // "Don't start without contacting us" asks for the call.
  /\b(?:without (?:first )?|until you(?: have)? )(?:call|contact|e-?mail|ask|phon)\w*/giu,
  // The office getting in touch with them, or asking them for something.
  /\b(?:call|contact|e-?mail|phone|text|reach(?: out to)?|ask)(?:ed|ing)? you\b|\bwe ask\b/giu,
  // "If you do not hear from us … call us".
  /\b(?:if|when|once|after|should|in case)\b[^,]*?\b(?:not|never|\w+n[’']t)(?: yet| already)? (?:hear|heard|receiv\w*|get|got|gotten|had|seen?)\b(?! (?:calls|phone|e-?mails))/giu,
];
const CONDITION = /\b(?:if|when|once|in case)\b[^,]*(?:,|$)/giu;
/** "Applications are not accepted by email" is about how to apply. */
const SENDING =
  /\b(?:submit\w*|sen[dt]|accept\w*|apply\w*|filed?|pay|paid|payments?)\b/iu;
const BY_PHONE =
  /\b(?:by|via|over the|through) (?:(?:tele)?phone|e-?mail)(?: or (?:(?:tele)?phone|e-?mail))?\b/giu;

/** "Do not call until 16 weeks have passed" is a no only until then. */
const SPAN = String.raw`(?:\d+ ?(?:-|–|to) ?)?(\d+) (?:(business|working) )?(day|week|month)s?\b`;
const NOT_UNTIL = [
  new RegExp(
    String.raw`\b(?:until|till|unless|before|for at least|(?:within|during|for) the first)\b(?: [^\s,]+){0,7}? ${SPAN}`,
    "iu",
  ),
  new RegExp(
    String.raw`\bwait (?:at least |up to |about )?${SPAN}[^,]*\bbefore\b`,
    "iu",
  ),
];
const DAYS_IN = { day: 1, week: 7, month: 31 } as const;

/** The days a sentence asks them to hold off for; null when it is for good. */
function holdOffDays(sentence: string): number | null {
  for (const pattern of NOT_UNTIL) {
    const [, count, working, unit] = pattern.exec(sentence) ?? [];
    if (count && unit) {
      const days =
        Number(count) * DAYS_IN[unit.toLowerCase() as keyof typeof DAYS_IN];
      return working ? Math.ceil((days * 7) / 5) : days;
    }
  }
  return null;
}

function saysNo(sentence: string): boolean {
  let left = HARMLESS.reduce((said, each) => said.replace(each, " "), sentence);
  left = left.replace(CONDITION, (clause) =>
    IN_TOUCH.test(clause) ? clause : " ",
  );
  if (SENDING.test(left)) {
    left = left.replace(BY_PHONE, " ");
  }
  return IN_TOUCH.test(left) && AGAINST.test(left);
}

/** Whether to suggest asking about one sent on `askedOn`, going by its own pages. */
export function mayChase(
  { what, who, cost, wait }: StepRule,
  askedOn: string,
  today: string,
): boolean {
  return [what, who, cost, wait]
    .flatMap((said) => (said ? [said.text, said.source.quote] : []))
    .flatMap((said) => said.replace(/\s+/gu, " ").split(/[.!?;] /u))
    .filter(saysNo)
    .every((sentence) => {
      const days = holdOffDays(sentence);
      return days !== null && addDays(askedOn, days) < today;
    });
}
