/**
 * The essay behind the October 13 opening, verbatim. Each string is one
 * paragraph; short ones render as standalone beats.
 */
export const ESSAY = {
  path: "/cohorts/october-13/why",
  title: "What exists on Wednesday",
  dek: "Why we’re opening the doors at 469 Franklin on October 13.",
  author: "Jacob Rhinehart",
  /** The sentence the page pulls out, and the October 13 page quotes. */
  pullQuote:
    "It should be what exists on Wednesday that did not exist on Monday.",
  paragraphs: [
    "I was born in Buffalo in 2003. Some of my earliest memories are of an Allentown that felt a little less finished than it does now. I remember old buildings, weird storefronts, artists, people making things, and a city that still seemed unsure of what it wanted to become. I was too young to understand economic development or why adults were always talking about Buffalo coming back. I just remember the feeling that there was room for something to happen.",
    "I was around ten when 43North began. I did not know what venture capital was or why giving money to startups was supposed to matter to Buffalo. What I understood was much simpler: people suddenly seemed excited about the future of the city. There were startups, cranes, new buildings, people moving here, and this vague sense that Buffalo might become something different. For a city whose identity had been so tied to what it used to be, not knowing what came next was exciting.",
    "I think that ambiguity was important. Maybe Buffalo would become a technology city. Maybe people would build serious companies here. Maybe you would not have to leave to do ambitious work. Maybe somebody in a warehouse or apartment a few blocks away was making something that mattered. None of it was guaranteed, and that was part of what made it feel alive.",
    "Looking back, I don’t think it is particularly useful to say that the institutions behind that period failed. In many ways, they played their part. 43North brought attention, people, capital and permission to imagine Buffalo differently. The medical campus changed part of the city. Organizations formed. Networks formed. People who might never have considered Buffalo came here. A generation of people grew up hearing that building something ambitious in Buffalo was at least possible.",
    "That mattered.",
    "But an institution can only play its part.",
    "Eventually the question changes from whether you can create excitement around the possibility of something happening to whether things are actually happening.",
    "For a long time, Buffalo could reasonably celebrate inputs. A new program was meaningful. A new fund mattered. A new building meant something. Getting people into the same room was progress because the infrastructure barely existed before. There was real work involved in creating that foundation, and somebody had to do it.",
    "But we are entering a different world now.",
    "The cost of making things is collapsing. A few people can build software in days that once required a team and a funding round. Research that took weeks can happen in an afternoon. Products can be designed, tested and rebuilt almost continuously. A student with a laptop has access to capabilities that recently belonged to entire companies. Small teams can operate with an amount of leverage that would have sounded absurd when 43North started.",
    "That changes what results should look like.",
    "In this world, it is harder to be satisfied by another announcement that something might happen. The distance between an idea and evidence is getting too short. If we think Buffalo needs a piece of software, we can build it. If a local business has a problem, we can try solving it. If students need something that does not exist, we can make the first version this week. If a room of twenty people gets together every Tuesday, eventually the measure should not be that twenty people attended. It should be what exists on Wednesday that did not exist on Monday.",
    "That is the transition I think Buffalo has to make.",
    "The people and institutions of the last decade helped create the conditions. They built the runway. I don’t think the answer is to tear it up because the plane did not take off fast enough.",
    "But at some point you have to take off.",
    "The next era should be measured much more aggressively by output. Companies started. Products shipped. Problems solved. Customers gained. Research turned into something useful. Physical things manufactured. New revenue entering the city. People becoming capable of doing things here that previously required leaving.",
    "Not because activity, community or institutions are worthless. They are the scaffolding. But scaffolding is successful when something eventually stands without it.",
    "This is also why I keep thinking about the Buffalo I remember. The thing that made Allentown interesting was not that somebody had perfectly designed an ecosystem for it. People used what they had. They opened things. They fixed rooms themselves. They put on shows, started businesses, made art, built weird things and created reasons for other people to come around.",
    "The top-down work created possibility. The bottom-up work made that possibility visible.",
    "Maybe that is the job now.",
    "Not another attempt to manufacture excitement about what Buffalo could become. We have had a decade of evidence that people here are willing to believe.",
    "Give them somewhere to work. Connect the people who should know each other. Make tools available. Remove the stupid barriers. Then expect them to make something.",
    "On October 13, we are opening the doors at 469 Franklin. I don’t want the interesting statistic a year from now to be how many people came through the door. I want to be able to point at things that exist because they did.",
    "A company. A prototype. A piece of software. A new customer. An experiment that failed quickly enough for somebody to try again. Something manufactured in Buffalo that previously existed only as an idea. Somebody who came in thinking they weren’t a builder and left having built something.",
    "43North and the generation around it helped make ambition credible here.",
    "They played their part.",
    "Now the tools have changed, the cost of trying has collapsed, and the standard should change with it.",
    "It is time to build enough things that we no longer need to convince ourselves something is happening.",
  ],
} as const;

/**
 * Where the story moves. Each entry is matched against the paragraph text,
 * so edits to the essay keep the moments attached to the right lines.
 */
export const MOMENTS = {
  /** Words that rise one after another, like things going up. */
  rising: ["startups", "cranes", "new buildings"],
  /** The old costs strike through and the new ones settle in. */
  collapseAfter: "The cost of making things is collapsing.",
  collapse: [
    ["a team and a funding round", "days"],
    ["weeks", "an afternoon"],
    ["entire companies", "a student with a laptop"],
  ],
  /** The reading bar lifts when this beat lands. */
  takeoff: "But at some point you have to take off.",
  /** Framed in scaffolding that falls away once read. */
  scaffold: "Not because activity, community or institutions are worthless.",
  /** Ticks in item by item, like rows arriving on a board. */
  things: "A company. A prototype.",
  /** Output items set as a ledger after the opening sentence. */
  outputs: "The next era should be measured much more aggressively by output.",
  /** Two sentences set side by side. */
  split: "The top-down work created possibility.",
  /** Five imperatives set as a numbered list. */
  manifesto: "Give them somewhere to work.",
  /** The line before the close, set larger as the ending builds. */
  crescendo: "Now the tools have changed",
  /**
   * Five movements. Each label is a phrase from its own chapter; the
   * chapter begins at the paragraph starting with `at`.
   */
  chapters: [
    {
      at: "I was born in Buffalo in 2003.",
      label: "Room for something to happen",
    },
    { at: "Looking back,", label: "They played their part" },
    {
      at: "But we are entering a different world now.",
      label: "A different world",
    },
    { at: "But at some point you have to take off.", label: "Take off" },
    {
      at: "On October 13, we are opening the doors",
      label: "Opening the doors",
    },
  ],
} as const;

export const NUMERALS = ["I", "II", "III", "IV", "V"] as const;

/** A short paragraph reads as a beat: its own line, set larger. */
export const isBeat = (paragraph: string) => paragraph.length <= 72;

export const readingMinutes = Math.max(
  1,
  Math.round(ESSAY.paragraphs.join(" ").split(/\s+/).length / 230),
);
