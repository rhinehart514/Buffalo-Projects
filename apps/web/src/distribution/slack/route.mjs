/**
 * Decides which public source a message addressed to the bot is about. Local
 * and deterministic: routing happens before anything leaves the process.
 */

export const CLARIFY =
  "Are you looking for events or jobs? For example: “tech events this week” or “remote software jobs”.";

export const ASK_HELP =
  "Ask me about Buffalo events and jobs:\n• “tech events this week”\n• “remote software jobs” or “jobs paying over 60k in Buffalo”\n• “startup events next week”\nReply in the same thread to refine, like “only free ones”. Send `feedback: …` any time to tell the Buffalo Projects team what would help.";

const KINDS = {
  events:
    /\b(?:events?|meetups?|happening|tonight|this weekend|workshops?|hackathons?|conferences?|talks?|networking|similar to|more like|things to do)\b/,
  jobs: /\b(?:jobs?|hiring|roles?|openings?|positions?|internships?|apprenticeships?|careers?|salary|salaries|paying|employers?|remote work)\b/,
  resources:
    /\$\d+(?:,\d{3})*k? (?:to|for) (?:start|get|launch|build|fund)|\b(?:43 ?north|launch ny|startup ny|raise (?:money|funding|capital|a round)|raising|seed round|pre-?seed|angels?|vcs?|venture capital|\$\d+k? to (?:start|get|launch|build)|accelerators?|incubators?|grants?|funding|investors?|loans?|capital|mentor(?:s|ing|ship)?|permits?|procurement|resources|programs?|business help)\b/,
};
/** Weaker hints, used only when no kind is named outright. */
const HINTS = {
  events:
    /\b(?:today|tomorrow|tonight|tonite|this week|next week|(?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?|(?:jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.? \d{1,2}(?:st|nd|rd|th)?|what'?s on|whats on|going on|anything on|to do)\b/,
  jobs: /\b(?:six figures?|\d{2,3},\d{3}|minimum|hybrid|senior|backend|frontend|full[- ]?stack|qa|testers?|\d+k|\$\d+(?:\.\d+)?\s*(?:\/\s*h(?:ou)?r|an hour|per hour)|devs?|developers?|engineers?|nurses?|work(?:ing)? (?:as|in)|part[- ]?time|full[- ]?time|looking for work|hire me)\b/,
};
const FOLLOW_UP =
  /^(?:ok(?:ay)?|so|then|and|but|also|actually|what about|how about|what if|only|just|instead|same|make it|change it|any)\b|\b(?:ones|those|them|that one|instead|then)\b/;

const PAGES = {
  events: "https://buffaloprojects.com/events",
  jobs: "https://buffaloprojects.com/jobs",
};

/** Messages that need a straight answer, not a search or a generic question. */
function directAnswer(clean, previousKind) {
  if (
    /\b(?:are you|is this|you)\b.*\b(?:bot|ai|real|human|person)\b|\b(?:bot|ai) or (?:a )?(?:person|human)\b|\bperson typing\b/.test(
      clean,
    )
  )
    return "I'm a bot run by Buffalo Projects. I look up Buffalo events and jobs from public listings. A person reads any feedback you send.";
  if (/^(?:thanks|thank you|thx|ty|cheers|appreciate it)\b/.test(clean))
    return "You're welcome.";
  if (
    /\bwhat can you do\b|\bhow do(?:es)? (?:this|you|it) work\b|\bcommands\b|\bhelp\b/.test(
      clean,
    )
  )
    return ASK_HELP;
  if (
    previousKind &&
    PAGES[previousKind] &&
    /^(?:(?:show|give|get) (?:me )?)?(?:\d+ |a few |some )?more\b|\bnext page\b|\bsee (?:all|the rest)\b/.test(
      clean,
    )
  )
    return `I can only show up to 10 at a time here. The full list is at <${PAGES[previousKind]}|buffaloprojects.com/${previousKind}>, or ask again with a narrower filter.`;
  if (
    /\bevents?\b/.test(clean) &&
    /\bjobs\b|\bjob (?:search|board|openings?)\b/.test(clean)
  )
    return "I can do one at a time. Ask “events this week” or “jobs in Buffalo” and I'll search that.";
  if (
    /\b(?:jokes?|weather|bills|sabres|score|game last night|who won)\b/.test(
      clean,
    )
  )
    return "I only know Buffalo events and jobs. Try “tech events this week” or “remote software jobs”.";
  return null;
}

/** True when a message only refines the previous question in the thread. */
export function continuesThread(text, previousKind) {
  if (!previousKind) return false;
  const clean = String(text ?? "")
    .replace(/<@[^>]+>/g, " ")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
  if (FOLLOW_UP.test(clean)) return true;
  return routeRequest(text, previousKind).followUp === true;
}

/**
 * `{kind: "say", text}` for a direct answer;
 * `{kind: "events" | "jobs" | "resources" | "unknown"}`, `{kind: "clarify"}`
 * when it names more than one, `{kind: "help"}` or `{kind: "feedback", note}`.
 */
export function routeRequest(text, previousKind) {
  const raw = String(text ?? "")
    .replace(/<@[^>]+>/g, " ")
    .trim();
  const feedback = raw.match(/^feedback\b\s*:?\s*([\s\S]*)$/i);
  if (feedback) return { kind: "feedback", note: feedback[1].trim() };
  const clean = raw.toLowerCase().replace(/\s+/g, " ");
  if (
    !clean ||
    /^(?:help|hi|hello|hey|\?)\W*$/.test(
      clean.replace(/[^\p{L}\p{N}\s?'-]/gu, "").trim(),
    )
  )
    return { kind: "help" };
  const answer = directAnswer(clean, previousKind);
  if (answer) return { kind: "say", text: answer };
  // Our own nights: “builder night”, “build nights”, “anything at 469 Franklin”.
  if (
    /\bbuild(?:er|ers|ing)?[ -]?nights?\b|\b469 franklin\b|\b(?:buffalo projects|bp)(?:'s)? (?:events?|nights?|meetups?)\b/.test(
      clean,
    )
  )
    return { kind: "nights" };
  if (
    /\b43 ?north\b/.test(clean) &&
    /\b(?:jobs?|hiring|roles?|openings?|careers?|positions?)\b/.test(clean)
  )
    return { kind: "jobs" };
  // "moved here for a job at a startup" is context, not a job search.
  const scoped = clean.replace(
    /\b(?:(?<!looking )for|got|have|had|my|new|a new|current|day) (?:a )?job(?: at| with)?\b/g,
    " ",
  );
  const hits = Object.keys(KINDS).filter((kind) => KINDS[kind].test(scoped));
  // "startup events" or "networking events for founders" stay events.
  if (hits.length === 1) return { kind: hits[0] };
  if (hits.length > 1) {
    if (
      hits.includes("events") &&
      /\bevents?\b/.test(clean) &&
      !/\bjobs?\b/.test(clean) &&
      !/\b(?:grants?|funding|accelerators?)\b/.test(clean)
    )
      return { kind: "events" };
    // "a grant writing workshop" is an event about funding, not a funding search.
    if (
      !hits.includes("jobs") &&
      /\b(?:workshops?|classes|class|meetups?|events?|talks?)\b/.test(clean)
    )
      return { kind: "events" };
    return { kind: "clarify" };
  }
  if (previousKind && FOLLOW_UP.test(clean)) return { kind: previousKind };
  if (
    previousKind &&
    ["events", "jobs"].includes(previousKind) &&
    clean.split(" ").length <= 6 &&
    !hits.length
  )
    return { kind: previousKind, followUp: true };
  const hinted = Object.keys(HINTS).filter((kind) => HINTS[kind].test(clean));
  if (hinted.length === 1) return { kind: hinted[0] };
  return { kind: "unknown" };
}
