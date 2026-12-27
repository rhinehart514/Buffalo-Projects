import { describe, expect, it } from "vitest";

import { buildPlan, type PlanInput } from "./buildPlan";
import { type Plan, type PlanAnswer, planSchema } from "./contracts";

import type { Opening } from "@/openings/contracts";
import { type StepRule, stepRulesSchema } from "@/openings/steps/contracts";

/** Small made-up rules: what they say is not what any office says. */
const TODAY = "2026-12-26";
const source = (quote: string) => ({
  quote,
  url: "https://office.test/rules",
  checkedAt: "2026-12-20",
});
const said = (text: string, quote = `The page says: ${text}`) => ({
  text,
  source: source(quote),
});
type Fixture = Partial<Omit<StepRule, "wait">> &
  Pick<StepRule, "id"> & {
    days?: number;
    means?: "up-to" | "about" | "before";
    says?: string;
  };
const rule = ({ days, means = "up-to", says, ...over }: Fixture): StepRule => ({
  title: `Do ${over.id}`,
  organization: `Office of ${over.id}`,
  products: ["crafts", "home-food", "sauce"],
  way: "any",
  effect: "do",
  place: null,
  after: [],
  who: null,
  cost: null,
  wait: days ? { days, means, ...said(`Allow ${days} days`, says) } : null,
  what: said(`What ${over.id} is`),
  applyUrl: null,
  contacts: [],
  ...over,
});

const tax = rule({ id: "tax", days: 20, means: "before" });
const course = rule({ id: "course", way: "home", products: ["home-food"] });
const register = rule({
  id: "register",
  way: "home",
  products: ["home-food"],
  days: 112,
  after: ["course"],
});
const barred = rule({
  id: "no-sauce",
  way: "home",
  effect: "bars",
  products: ["sauce"],
  what: said("Sauce can’t be made at home", "Prohibited items include sauces"),
});
const licence = rule({
  id: "licence",
  way: "kitchen",
  products: ["home-food", "sauce"],
  days: 60,
  means: "about",
  after: ["review"],
});
const review = rule({
  id: "review",
  way: "kitchen",
  products: ["sauce"],
  days: 42,
});
const RULES = [tax, course, register, barred, licence, review];

const place = (id: string, over: Partial<Opening> = {}): Opening => ({
  key: `place:${id}`,
  kind: "place",
  title: `The ${id} market`,
  organization: `The ${id} market`,
  url: null,
  sourceUrl: "https://market.test",
  facts: ["Taking new makers"],
  closesOn: null,
  checkedAt: "2026-12-20",
  status: "open",
  ...over,
});
const asked = (key: string, askedOn: string): PlanAnswer => ({
  key,
  askedOn,
  said: null,
  answeredOn: null,
});
const heard = (
  key: string,
  answer: "yes" | "no",
  answeredOn = "2026-12-20",
  note?: string,
): PlanAnswer => ({
  key,
  askedOn: "2026-12-01",
  said: answer,
  answeredOn,
  note,
});

const plan = (over: Partial<PlanInput> = {}): Plan =>
  // Every plan here is also held to the contract.
  planSchema.parse(
    buildPlan({
      product: "crafts",
      by: null,
      today: TODAY,
      rules: stepRulesSchema.parse(RULES),
      places: [],
      answers: [],
      ...over,
    }),
  );
const way = (made: Plan, name: string) =>
  made.ways.find((each) => each.way === name)!;
const step = (made: Plan, id: string, name?: string) =>
  (name ? way(made, name) : made.ways[0]!).steps.find(
    ({ key }) => key === `step:${id}`,
  )!;

describe("the ways to make it", () => {
  it("is one for crafts, with only the steps for crafts", () => {
    const made = plan();
    expect(made.ways.map((each) => each.way)).toEqual(["any"]);
    expect(made.ways[0]!.steps.map(({ key }) => key)).toEqual(["step:tax"]);
    expect(made.ways[0]).toMatchObject({
      allowUntil: "2027-01-15",
      untimed: 0,
      barred: null,
    });
    expect(made.next).toMatchObject({ key: "step:tax", title: "Do tax" });
    expect(made.next?.why).toBe(
      "Office of tax wants it at least 20 days ahead, so this decides your date.",
    );
  });

  it("is home and a kitchen for baked goods, each with its own date", () => {
    const made = plan({ product: "home-food" });
    expect(made.ways.map((each) => [each.way, each.allowUntil])).toEqual([
      ["home", "2027-04-17"],
      ["kitchen", "2027-02-24"],
    ]);
    // What a step needs is before it; free ones go longest wait first.
    expect(way(made, "home").steps.map(({ key }) => key)).toEqual([
      "step:tax",
      "step:course",
      "step:register",
    ]);
    expect(way(made, "home").untimed).toBe(1);
    expect(step(made, "course")).toMatchObject({
      ready: true,
      allowUntil: null,
    });
    expect(step(made, "register").ready).toBe(false);
    // The course has no time of its own; what it holds up has the longest.
    expect(made.next?.key).toBe("step:course");
    expect(made.next?.why).toBe(
      "It comes before “Do register”. Office of register says to allow up to 16 weeks, so this decides your date if you make it at home.",
    );
    expect(JSON.stringify(made)).not.toMatch(/recommend|best|qualif/iu);
  });

  it("says in its source's words that sauce can't be made at home", () => {
    const made = plan({ product: "sauce" });
    expect(way(made, "home")).toMatchObject({
      barred: {
        text: "Sauce can’t be made at home",
        quote: "Prohibited items include sauces",
        url: "https://office.test/rules",
      },
      steps: [],
      allowUntil: null,
      untimed: 0,
    });
    expect(way(made, "kitchen").allowUntil).toBe("2027-04-07");
    expect(made.next?.key).toBe("step:review");
    // Two offices, one after the other: the reason names the sum too.
    expect(made.next?.why).toContain(
      "It comes before “Do licence”. Office of licence says it takes about 60 days, so this decides your date. Adding up each office’s time, that’s 102 days.",
    );
  });

  it("leaves out a way no rule speaks to, since silence isn't a yes", () => {
    const made = plan({ product: "home-food", rules: [tax, course] });
    expect(made.ways.map((each) => each.way)).toEqual(["home"]);
  });

  it("asks what would be allowed when every way is barred", () => {
    const made = plan({ product: "sauce", rules: [barred] });
    expect(made.next).toMatchObject({
      key: "step:no-sauce",
      why: "Its page says: “Prohibited items include sauces”",
    });
  });
});

describe("the days", () => {
  it("counts from the day it was sent, or from when what it needs is back", () => {
    const rules = [
      rule({ id: "first", days: 10 }),
      rule({ id: "second", days: 30, after: ["first"] }),
      rule({ id: "unsaid", after: ["second"] }),
    ];
    const start = plan({ rules });
    expect(step(start, "first").allowUntil).toBe("2027-01-05");
    expect(step(start, "second").allowUntil).toBe("2027-02-04");
    expect(step(start, "unsaid").allowUntil).toBeNull();
    expect(start.ways[0]).toMatchObject({
      allowUntil: "2027-02-04",
      untimed: 1,
    });

    const sent = plan({ rules, answers: [asked("step:first", "2026-12-20")] });
    expect(step(sent, "first")).toMatchObject({
      state: "waiting",
      ready: false,
      askedOn: "2026-12-20",
      allowUntil: "2026-12-30",
      sendBy: null,
    });
    expect(step(sent, "second").allowUntil).toBe("2027-01-29");
    // The second still can't be sent, so there is nothing to do today.
    expect(sent.next).toBeNull();

    const back = plan({ rules, answers: [heard("step:first", "yes")] });
    expect(step(back, "first")).toMatchObject({
      state: "done",
      allowUntil: null,
    });
    expect(step(back, "second")).toMatchObject({
      ready: true,
      allowUntil: "2027-01-25",
    });
  });

  it("counts back from the day they want through everything after it", () => {
    const made = plan({ product: "sauce", by: "2027-05-01" });
    expect(step(made, "licence", "kitchen").sendBy).toBe("2027-03-02");
    expect(step(made, "review", "kitchen").sendBy).toBe("2027-01-19");
    expect(step(made, "tax", "kitchen").sendBy).toBe("2027-04-11");
    expect(made.next?.why).toContain(
      "To sell by May 1, 2027, start it by Jan 19",
    );
  });

  it("crosses the ends of months and years, leap day too", () => {
    const rules = [rule({ id: "a", days: 60 })];
    const at = (today: string, by: string) =>
      step(plan({ rules, today, by }), "a");
    expect(at("2026-12-31", "2027-03-01")).toMatchObject({
      allowUntil: "2027-03-01",
      sendBy: "2026-12-31",
    });
    expect(at("2027-12-31", "2028-03-01")).toMatchObject({
      allowUntil: "2028-02-29",
      sendBy: "2028-01-01",
    });
  });

  it("says a date is already missed, and a wanted day that has passed", () => {
    const missed = plan({ by: "2027-01-05" });
    expect(step(missed, "tax").sendBy).toBe("2026-12-16");
    expect(missed.next?.why).toContain("it had to be started by Dec 16");
    expect(plan({ by: "2026-12-01" }).next?.why).toContain(
      "The day you wanted, Dec 1, has passed",
    );
  });

  it("leads with a way that can still make the day, when only one can", () => {
    const made = plan({ product: "home-food", by: "2027-03-10" });
    expect(made.next?.key).toBe("step:licence");
  });

  it("never loops on rules that wait for each other", () => {
    const rules = [
      rule({ id: "a", days: 5, after: ["c"] }),
      rule({ id: "b", days: 6, after: ["a"] }),
      rule({ id: "c", days: 7, after: ["b"] }),
      rule({ id: "self", after: ["self"] }),
    ];
    const made = plan({ rules, by: "2027-06-01" });
    expect(made.ways[0]!.steps).toHaveLength(4);
    expect(made.ways[0]!.allowUntil).toBe("2027-01-13");
    expect(made.next).not.toBeNull();
  });
});

describe("what came back", () => {
  it("switches the next move to the other way after a no", () => {
    const made = plan({
      product: "home-food",
      answers: [
        heard("step:course", "yes", "2026-12-05"),
        heard("step:register", "no", "2026-12-20", "kitchen has pets"),
      ],
    });
    expect(step(made, "register")).toMatchObject({
      state: "refused",
      ready: false,
      allowUntil: null,
      note: "kitchen has pets",
    });
    expect(way(made, "home").allowUntil).toBeNull();
    expect(made.next?.key).toBe("step:licence");
    expect(made.next?.why).toContain(
      "Do register came back no, and this way is still open.",
    );
  });

  it("asks the office what would change its answer when no way is left", () => {
    const made = plan({ answers: [heard("step:tax", "no")] });
    expect(made.next).toEqual({
      key: "step:tax",
      title: "Ask Office of tax what would change its answer",
      why: "Do tax came back no Dec 20, and no other way here is open.",
    });
    // A place is no help while the only way is closed.
    expect(
      plan({ answers: [heard("step:tax", "no")], places: [place("east")] }).next
        ?.key,
    ).toBe("step:tax");
  });

  it("waits again once they ask again after a no", () => {
    const again = [heard("step:tax", "no"), asked("step:tax", "2026-12-22")];
    for (const answers of [again, [...again].reverse()]) {
      expect(step(plan({ answers }), "tax").state).toBe("waiting");
    }
    // One person still waiting doesn't undo a teammate's yes.
    const both = [heard("step:tax", "yes"), asked("step:tax", "2026-12-22")];
    expect(step(plan({ answers: both }), "tax").state).toBe("done");
  });

  it("asks where a late one stands, only after the office's own time", () => {
    const sent = (askedOn: string, rules: readonly StepRule[] = [tax]) =>
      plan({ rules, answers: [asked("step:tax", askedOn)] });
    // Twenty days to the day is not late yet.
    expect(sent("2026-12-06").next).toBeNull();
    expect(sent("2026-12-05").next).toEqual({
      key: "step:tax",
      title: "Ask Office of tax where it stands",
      why: "Do tax: you sent it Dec 5. Office of tax wants it at least 20 days ahead, and that passed Dec 25.",
    });
    // No stated time is never late.
    expect(sent("2026-01-01", [rule({ id: "tax" })]).next).toBeNull();
    for (const says of [
      "Allow 20 days. Please do NOT reach out about the status of it",
      "Please don’t email us about your application",
    ]) {
      const quiet = rule({ id: "tax", days: 20, says });
      expect(sent("2026-10-01", [quiet]).next).toBeNull();
    }
  });

  it("stays with the way they started, and moves on to what is left on it", () => {
    const made = plan({
      product: "home-food",
      answers: [asked("step:licence", "2026-12-20")],
    });
    expect(made.next?.key).toBe("step:tax");
  });

  describe("with one way done and the other once started", () => {
    const rules = [
      ...RULES,
      rule({ id: "erie-name", place: "erie", days: 5 }),
      rule({ id: "niagara-name", place: "niagara", days: 5 }),
    ];
    const licensed = heard("step:licence", "yes", "2026-12-15");
    const sentHome = asked("step:register", "2026-08-01");
    const next = (...answers: PlanAnswer[]) =>
      plan({
        product: "home-food",
        by: "2027-06-05",
        rules,
        places: [place("east")],
        answers,
      }).next;
    const taxed = heard("step:tax", "yes");

    it("moves on to a place, with a county step still unanswered", () => {
      const move = next(licensed, taxed, sentHome);
      expect(move).toMatchObject({
        key: "place:east",
        title: "Apply to The east market",
      });
      expect(move?.why).toContain("See first if you need this");
      expect(
        next(licensed, taxed, sentHome, heard("place:east", "yes"))?.title,
      ).toBe("You’re booked at The east market");
    });

    it("never starts the other way, even one touched later", () => {
      const course = { ...heard("step:course", "yes"), askedOn: "2026-12-10" };
      expect(next(licensed, taxed, course)?.key).toBe("place:east");
      // What both ways need still comes first.
      expect(next(licensed, course)?.key).toBe("step:tax");
      expect(next(licensed, sentHome)?.key).toBe("step:tax");
    });

    it("still asks about a late one that both ways need", () => {
      const late = asked("step:tax", "2026-11-01");
      expect(next(licensed, sentHome, late)?.title).toBe(
        "Ask Office of tax where it stands",
      );
      const name = asked("step:erie-name", "2026-12-24");
      expect(next(licensed, taxed, sentHome, name)?.key).toBe("place:east");
    });

    it("works the same when home is the one done", () => {
      const home = heard("step:register", "yes");
      const kitchen = asked("step:licence", "2026-08-01");
      expect(next(home, taxed, kitchen)?.key).toBe("place:east");
    });
  });

  it("puts behind them what a finished step needed first", () => {
    const made = plan({
      product: "home-food",
      answers: [heard("step:register", "yes")],
    });
    expect(step(made, "course").state).toBe("done");
    expect(made.next?.key).toBe("step:tax");
  });

  it("doesn't send someone to the other county's office", () => {
    const rules = [
      rule({ id: "erie-name", place: "erie" }),
      rule({ id: "niagara-name", place: "niagara", days: 9 }),
    ];
    expect(step(plan({ rules }), "erie-name").who).toBe("Erie County only");
    // Until they go to one, neither holds up a place, and both are named.
    const start = plan({ rules, places: [place("east")] });
    expect(start.next).toMatchObject({ key: "place:east" });
    expect(start.next?.why).toContain(
      "See first if you need this: Do niagara-name and Do erie-name.",
    );
    expect(plan({ rules }).next?.key).toBe("step:niagara-name");
    const made = plan({
      rules,
      answers: [heard("step:erie-name", "yes")],
      places: [place("east")],
    });
    expect(made.ways[0]).toMatchObject({ allowUntil: null, untimed: 0 });
    expect(made.ways[0]!.steps).toHaveLength(2);
    expect(made.next?.key).toBe("place:east");
  });
});

describe("the places", () => {
  const places = [
    place("no"),
    place("soon", { closesOn: "2027-01-10" }),
    place("ask", { status: "ask" }),
    place("later", { status: "later", opensOn: "2027-02-01" }),
    place("now", { closesOn: "2027-01-31" }),
  ];

  it("says which take makers now, open later, need asking or close first", () => {
    const made = plan({ places, answers: [heard("place:no", "no")] });
    expect(made.places.map(({ opening, when }) => [opening.key, when])).toEqual(
      [
        ["place:now", "now"],
        ["place:later", "opens"],
        ["place:ask", "ask"],
        ["place:soon", "closes-first"],
        ["place:no", "now"],
      ],
    );
    // A step still stands in front of every place.
    expect(made.next?.key).toBe("step:tax");
  });

  it("offers one taking makers once nothing is left to send, then one to ask", () => {
    const done = heard("step:tax", "yes");
    const made = plan({ places: places.slice(1), answers: [done] });
    expect(made.next).toMatchObject({
      key: "place:soon",
      title: "Apply to The soon market",
      why: "It’s taking new makers now, until Jan 10, 2027.",
    });
    expect(plan({ places: [places[2]!], answers: [done] }).next).toMatchObject({
      key: "place:ask",
      title: "Ask The ask market if it’s taking makers",
    });
    const waiting = plan({
      places,
      answers: [asked("step:tax", "2026-12-20"), heard("place:no", "no")],
    });
    // The tax step is due back the day before this one closes.
    expect(waiting.next).toMatchObject({ key: "place:soon" });
    expect(waiting.next?.why).toContain("still waiting to hear on Do tax");
  });

  it("says it is booked after a yes, and keeps what is left to do first", () => {
    const yes = heard("place:soon", "yes");
    const early = plan({ places, answers: [yes] });
    expect(early.places[0]).toMatchObject({
      opening: { key: "place:soon" },
      when: "now",
    });
    expect(early.places[0]!.opening.facts[0]).toBe(
      "You’re booked: they said yes Dec 20, 2026",
    );
    expect(early.next?.key).toBe("step:tax");
    expect(
      plan({ places, answers: [yes, heard("step:tax", "yes")] }).next,
    ).toEqual({
      key: "place:soon",
      title: "You’re booked at The soon market",
      why: "They said yes Dec 20.",
    });
  });
});
