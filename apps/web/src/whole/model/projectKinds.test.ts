/** Any project, not one: what somebody types, the kind of thing it is, what to call it, and what opens. */
import { describe, expect, it } from "vitest";

import { all, next, open } from "./engine";
import {
  isBuild,
  KINDS,
  kin,
  movesFor,
  nameFor,
  nounOf,
  partsOf,
  shape,
} from "./projectKinds";
import { guess } from "@/intent/making";
import { D, DAY, holding, typed } from "@/test/whole/buffalo";
import { acts } from "./want";
import { ready } from "./yes";

const SAID = {
  writing: [
    "I'm writing a novel about steelworkers",
    "my memoir",
    "a children's book about snow",
  ],
  music: ["I'm in a band", "I'm recording an album", "I make beats"],
  film: ["a documentary about the Skyway", "shooting a short film"],
  shop: [
    "I want to open a hair salon",
    "opening a cafe in Black Rock",
    "a daycare in Cheektowaga",
  ],
  service: [
    "I cut lawns in Tonawanda",
    "I'm a wedding photographer",
    "I tutor math",
    "We fix bikes",
    "I clean houses",
    "I teach kids to code",
  ],
  game: ["a board game about snow", "we're making a video game"],
  device: [
    "Binbright, a bin light",
    "a robot that shovels snow",
    "a sensor for basements that flood",
  ],
  app: [
    "a tutoring app",
    "an app for swapping sleds",
    "a website for finding pickup hockey",
    "AI tool for dentists",
  ],
  open: ["an open source library for maps"],
  food: ["I make hot sauce", "starting a food truck", "I bake sourdough bread"],
  craft: ["I make candles", "handmade earrings"],
  show: ["a podcast about the Bills", "a newsletter for nurses"],
  art: ["I paint murals"],
  group: [
    "a community garden on the East Side",
    "starting a nonprofit for refugees",
  ],
  grow: ["I grow mushrooms"],
};
const EVERY = Object.entries(SAID).flatMap(([kind, list]) =>
  list.map((said) => [said, kind] as const),
);
const finished = (said: string) => {
  const t = typed(said);
  return { ...t, told: true, have: partsOf(t).map((p) => p.id) };
};
const titles = (said: string) =>
  all(D, finished(said), DAY)
    .map((f) => f.title)
    .join(" | ");

describe("what kind of thing it is", () => {
  it.each(EVERY)("%s is %s, with a name you'd say out loud", (said, kind) => {
    const t = typed(said);
    expect(t.kin).toBe(kind);
    expect(isBuild(t)).toBe(true);
    expect(t.name.length).toBeGreaterThan(1);
    expect(t.name.length).toBeLessThanOrEqual(30);
    expect(t.name).not.toMatch(/^(I|A|An|My|We) /);
  });

  it.each([
    "Binbright, a bin light",
    "Binbright: a light for garbage bins",
    "a light that clips onto your bin",
    "I make bin lights",
    "light that goes on a trash can",
    "making Binbright, it lights up your bin at night",
    "a bin that lights up",
    "a bike light",
  ])("%s is a device", (said) => {
    expect(guess(said)).toBe("device");
  });

  it.each([
    "I hang Christmas lights",
    "I photograph the northern lights",
    "a light lunch cafe",
    "a documentary about lights on the Skyway",
    "a light and airy salon",
  ])("%s is not a device", (said) => {
    expect(guess(said)).not.toBe("device");
  });

  it("asks when it can't tell, and shows no openings it guessed at", () => {
    const t = typed("tiny houses");
    expect(kin(t)).toBeUndefined();
    expect(partsOf(t)).toEqual([]);
    expect(open(D, t, DAY).filter((f) => f.id.startsWith("o:"))).toEqual([]);
  });

  it("leaves a job hunt and a hire alone", () => {
    expect(typed("looking for a welding job").kin).toBeUndefined();
    expect(typed("I run a bakery and need a baker").track).toBe("hire");
  });

  it("starts with what they said they already have", () => {
    expect(typed("my shop sells bikes, a bike shop").have).toContain("biz");
    expect(typed("https://github.com/a/maps, an open source library").have) //
      .toContain("repo");
    expect(typed("an app for sleds, it's live").have).toContain("live");
  });

  it("starts a project, not a search, when typed first", () => {
    for (const [said] of EVERY.filter(([s]) => /^(I|we|my|an?) /i.test(s))) {
      expect(acts(said, { things: [] }, D, DAY)[0]?.do, said).toBe("mine");
    }
  });
});

describe("what to call it", () => {
  it.each([
    ["Binbright, a bin light", "Binbright"],
    ["Binbright: a light for bins", "Binbright"],
    ["binbright - a light for bins", "Binbright"],
    ["Binbright is a bin light", "Binbright"],
    ["I'm building Binbright, a bin light", "Binbright"],
    ["The Tines, a band", "The Tines"],
    ["my hot sauce is called Buffalo Burn", "Buffalo Burn"],
    ["an app called Tutorly for kids", "Tutorly"],
    ['a hot sauce named "Burn"', "Burn"],
  ])("%s keeps the name they gave it", (said, name) => {
    expect(nameFor(said)).toBe(name);
  });

  it.each([
    ["hot sauce, a family recipe", "Hot sauce"],
    ["a light that clips onto your bin", "Bin light"],
    ["a tutoring app", "Tutoring app"],
    ["I'm building a tutoring website", "Tutoring website"],
    ["a tutoring business", "Tutoring business"],
    ["I tutor math", "Math tutoring"],
    ["I cut lawns in Tonawanda", "Lawn care"],
    ["I clean houses", "House cleaning"],
    ["I walk dogs", "Dog walking"],
    ["I'm a wedding photographer", "Photography"],
    ["We fix bikes", "Bike repair"],
    ["an app to fix bikes", "App to fix bikes"],
    ["I cut hair", "Hair salon"],
    ["I teach guitar to kids", "Guitar classes"],
    ["I'm in a band", "The band"],
    ["a podcast about my band", "Band podcast"],
    ["an app for swapping sleds", "Sled swapping app"],
    ["acme/bin-light", "Bin light"],
    ["https://github.com/acme/maps.git", "Maps"],
    ["ai tool for dentists", "AI tool for dentists"],
  ])("%s becomes %s", (said, name) => {
    expect(nameFor(said)).toBe(name);
  });

  it.each([
    ["Binbright, a bin light", "Binbright, a bin light"],
    ["my hot sauce is called Buffalo Burn", "Buffalo Burn, a hot sauce"],
    ["I'm in a band", "music with a band"],
    ["a tutoring app", "a tutoring app"],
    ["I make hot sauce", "hot sauce"],
    ["my board game about snow", "a board game about snow"],
    ["my own app for sleds", "an app for sleds"],
    ["our app has 40 users", "an app"],
    ["We fix bikes", "bike repair"],
    ["a tutoring business", "tutoring"],
    ["acme/bin-light", "Bin light"],
  ])("%s reads right after “I'm making”", (said, noun) => {
    expect(nounOf(typed(said))).toBe(noun);
  });
});

describe("what opens", () => {
  it.each(Object.entries(KINDS).filter(([kind]) => kind in SAID))(
    "%s: something with nothing done, more with everything done",
    (kind) => {
      const said = EVERY.find(([, k]) => k === kind)![0];
      const before = open(D, typed(said), DAY);
      const done = finished(said);
      const after = open(D, done, DAY);
      expect(before.length).toBeGreaterThan(0);
      expect(after.length).toBeGreaterThan(before.length);
      const ours = after.filter((f) => f.id.startsWith("o:"));
      expect(ours.map((f) => f.kind)).toEqual(
        expect.arrayContaining(["buyer", "room"]),
      );
      const now = ready(D, holding(done), DAY);
      expect(now.length).toBeGreaterThanOrEqual(2);
      for (const { f, build } of now) {
        expect(f.far, f.title).toBeFalsy();
        expect(f.words ?? "").not.toMatch(/\{|\.\.(?!\.)| {2}|undefined/);
        for (const row of build!.rows) {
          expect(partsOf(done).map((p) => p.done)).toContain(row.you);
        }
      }
      expect(ready(D, holding(typed(said)), DAY)).toEqual([]);
    },
  );

  it("says what the next part opens, and it is true", () => {
    for (const [said] of EVERY) {
      const t = typed(said);
      const had = new Set(open(D, t, DAY).map((f) => f.id));
      const moves = next(D, t, DAY);
      expect(moves.length, said).toBeGreaterThan(0);
      for (const m of moves) {
        const now = open(D, { ...t, have: [...t.have, m.id] }, DAY);
        for (const gain of m.gains) {
          expect(had.has(gain.id), `${said}: ${gain.title}`).toBe(false);
          expect(now.map((f) => f.id)).toContain(gain.id);
        }
      }
    }
  });

  it("drops an opening once its day has gone by", () => {
    const has = (day: string) =>
      all(D, finished("a robot that shovels snow"), day).some(
        (f) => f.id === "o:tindie-ai-hardware-challenge",
      );
    expect(has("2027-01-31")).toBe(true);
    expect(has("2027-02-01")).toBe(false);
  });

  it.each([
    "I'm writing a novel",
    "I'm in a band",
    "I want to open a hair salon",
    "a documentary about the Skyway",
    "a community garden",
  ])("%s never sees the startup list", (said) => {
    expect(titles(said)).not.toMatch(
      /venture|angel|incubator|accelerator|pre-?seed/i,
    );
  });

  it("keeps board game people and video game people apart", () => {
    const shown = (said: string) =>
      ready(D, holding(finished(said)), DAY)
        .map((y) => y.f.title)
        .join(" | ");
    expect(shown("a board game about snow")).toMatch(/tabletop|board/i);
    expect(shown("a video game about snow")).not.toMatch(/tabletop|board/i);
  });

  it("never hands a novel a poetry prize", () => {
    expect(titles("I'm writing a novel about steelworkers")).not.toMatch(
      /chapbook|poems|poetry fellowship|family/i,
    );
    expect(titles("my poems")).toMatch(/poet|poems/i);
  });

  it("sends a band to an open mic once, and never to story time", () => {
    const rooms = all(D, typed("I'm in a band"), DAY).filter(
      (f) => f.dot?.t === "e",
    );
    expect(rooms.map((f) => f.title)).toEqual(["Open Mic Night"]);
    expect(rooms[0]?.when).toEqual({
      date: "2027-01-05",
      start: "18:00",
      place: "The Mill",
    });
  });

  it("writes the note with what they have done and nothing else", () => {
    const fresh = typed("I make hot sauce");
    const note = (have: string[]) =>
      all(D, { ...fresh, have }, DAY).find(
        (f) => f.id === "o:lexington-coop-local-vendor",
      )?.words;
    expect(note([])).toMatch(/I make hot sauce here/);
    expect(note([])).toMatch(/It’s early\./);
    expect(note(["recipe", "label"])).toMatch(
      /So far: the recipe comes out the same every time, it has a label\./,
    );
    expect(note([])).toMatch(/\[your phone or email\]$/);
  });

  it("keeps the startup parts out when nobody said the kind", () => {
    const base = [{ id: "biz", name: "Register", said: "" }];
    expect(movesFor(typed("tiny houses"), base)).toEqual(base);
    expect(movesFor(typed("a cafe"), base).map((m) => m.id)).toEqual(
      KINDS["shop"]!.parts.map((p) => p.id),
    );
  });

  it("changes with the kind they pick", () => {
    const t = shape(typed("tiny houses"), "shop");
    expect(t.kin).toBe("shop");
    expect(open(D, t, DAY).length).toBeGreaterThan(0);
  });
});
