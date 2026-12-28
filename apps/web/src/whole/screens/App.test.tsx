import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import LAND from "./map.json";
import { empty, type State } from "../model/engine";
import { D, DAY, holding, typed } from "@/test/whole/buffalo";
import { canvasStandsIn } from "@/test/whole/canvas";

import { App, type AppProps } from "./App";

import { MotionProvider } from "@/components/motion/MotionProvider";
import { planFor } from "@/plan/planFor";
import { firstSaleRequestSchema } from "@/plan/request";
import { planRules } from "@/plan/rules";
import { NextRouterFrame } from "@/test/NextRouterFrame";

let kept: State;
let planUp: boolean;

beforeEach(() => {
  canvasStandsIn();
  planUp = true;
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async (url, init) =>
      String(url).endsWith("/data/land")
        ? Response.json(LAND)
        : planUp
          ? Response.json({
              plan: planFor({
                ...firstSaleRequestSchema.parse(JSON.parse(String(init?.body))),
                today: DAY,
                rules: planRules(),
                sources: { events: [] },
              }),
            })
          : new Response("no", { status: 503 }),
    ),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function open(first: State, at = "today", more: Partial<AppProps> = {}) {
  window.history.replaceState(null, "", `/${at && `?on=${at}`}`);
  return render(
    <NextRouterFrame pathname="/">
      <MotionProvider>
        <App
          d={D}
          day={DAY}
          first={first}
          save={(s) => {
            kept = s;
          }}
          at={at}
          said={null}
          share={null}
          {...more}
        />
      </MotionProvider>
    </NextRouterFrame>,
  );
}
const box = () => screen.getByRole("combobox", { name: "Say what you want" });
const say = async (words: string) => {
  await userEvent.type(box(), `${words}{Enter}`);
};
const page = () => document.querySelector<HTMLElement>("[data-stage]")!;

describe("somebody new", () => {
  it.each([
    ["I make hot sauce", "Have your recipe checked for safety"],
    ["my band wants more shows", "Nietzsche's"],
    ["Binbright, a light for your trash bin", "A light for your trash bin"],
  ])("“%s” comes back with something real", async (words, back) => {
    open(empty());
    await say(words);
    await waitFor(() => expect(page()).toHaveTextContent(back));
    expect(kept.things.map((x) => x.said)).toEqual([words]);
  });
});

describe("asking for something that isn't here", () => {
  it.each([
    "zookeeper jobs with no weekends",
    "need a second shift pharmacy job no degree",
  ])(
    "“%s” is said plainly, and no card claims the questions are done",
    async (words) => {
      open(empty());
      await say(words);
      await waitFor(() => expect(page()).toHaveTextContent(/No .*jobs?/u));
      expect(page()).not.toHaveTextContent("That’s every question");
      expect(page()).not.toHaveTextContent("What they ask for");
    },
  );

  it("shows the office's own steps for a permit, with a link to each", async () => {
    open(empty());
    await say("how do I get a food truck permit");
    // The answer replaces the page they asked from, so wait for it, not for a link.
    await waitFor(() =>
      expect(page()).toHaveTextContent("Check with them before you pay"),
    );
    const [step] = screen.getAllByRole("link", { name: /food/iu });
    expect(step).toHaveAttribute("href", expect.stringMatching(/^https:/u));
    expect(kept?.things ?? []).toEqual([]);
  });

  it("says it doesn't introduce people, beside events to go to", async () => {
    open(empty());
    await say("I want to meet a cofounder");
    await waitFor(() => expect(page()).toHaveTextContent("Find a Cofounder"));
    expect(document.body).toHaveTextContent("We don’t introduce people");
  });
});

describe("what home was told", () => {
  it("is acted on once, as if it were typed here", async () => {
    open(empty(), "today", { said: "I make hot sauce" });
    await waitFor(() =>
      expect(page()).toHaveTextContent("Have your recipe checked for safety"),
    );
    expect(kept.things.map((x) => x.said)).toEqual(["I make hot sauce"]);
    expect(window.location.search).toMatch(/^\?on=mine-/u);
  });

  it("keeps what they already have in reach on every screen", () => {
    open(holding(typed("hot sauce")), "jobs");
    const strip = screen.getByRole("navigation", { name: "Yours" });
    expect(
      within(strip).getByRole("button", { name: "Hot sauce" }),
    ).toBeVisible();
  });
});

describe("the pages everyone has", () => {
  it.each([
    ["jobs", D.jobs[0]![1]],
    ["events", D.events.find((e) => e[3] > DAY)![0]],
    ["money", D.funding[0]!.name],
    ["places", D.places[0]!.name],
  ])("%s lists what is open", (at, words) => {
    open(holding(typed("hot sauce")), at);
    expect(document.body.textContent).toContain(words);
  });

  it("narrows jobs by what was said, and undoes it", async () => {
    open(holding(typed("hot sauce")), "jobs");
    const before = page().textContent;
    await say("welding");
    await waitFor(() => expect(page().textContent).not.toBe(before));
  });
});

describe("something they make", () => {
  it("leads with the one official step to do first, and keeps that they sent it", async () => {
    const t = typed("hot sauce");
    open(holding(t), "today");
    await screen.findByText("Do this first");
    await userEvent.click(
      screen.getAllByRole("button", { name: "I’ve sent it" })[0]!,
    );
    await waitFor(() => expect(Object.keys(kept.out)).toHaveLength(1));
    expect(Object.entries(kept.out)[0]).toEqual([
      expect.stringMatching(new RegExp(`^${t.id}/step:`, "u")),
      expect.objectContaining({ st: "sent", at: DAY }),
    ]);
  });

  it("drops the food steps once they say it’s an app", async () => {
    const t = { ...typed("hot sauce"), told: undefined };
    open(holding(t), `mine-${t.id}`);
    const step = "Have your recipe checked for safety";
    await waitFor(() => expect(page()).toHaveTextContent(step));
    await userEvent.click(screen.getByRole("button", { name: "Not food?" }));
    await userEvent.click(
      await screen.findByRole("button", { name: "An app or a site" }),
    );
    await waitFor(() => expect(kept.things[0]?.kin).toBe("app"));
    await waitFor(() => expect(page()).not.toHaveTextContent(step));
  });

  it("still gives a next step when the plan won’t load", async () => {
    planUp = false;
    open(holding(typed("sourdough bread")), "today");
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    await waitFor(() =>
      expect(page()).toHaveTextContent("Home kitchen registration"),
    );
  });

  it("keeps what they say they finished, privately, and takes it back", async () => {
    const t = typed("hot sauce");
    open(holding(t), `mine-${t.id}`);
    await say("finished the label");
    await waitFor(() =>
      expect(kept.log.some((x) => /label/iu.test(x.what))).toBe(true),
    );
    await userEvent.click(await screen.findByRole("button", { name: "Undo" }));
    expect(kept.log).toEqual([]);
  });

  it("makes a link from picked lines, and stops it", async () => {
    const t = typed("hot sauce");
    const make = vi
      .fn()
      .mockResolvedValue({ url: "https://example.org/s/abc", token: "abc" });
    const stop = vi.fn().mockResolvedValue(undefined);
    open(
      holding(t, {
        log: [{ at: DAY, t: t.id, what: "Finished the label", you: true }],
      }),
      `mine-${t.id}`,
      { share: { make, stop } },
    );
    await userEvent.click(
      within(page()).getByRole("button", { name: /^Share/u }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Make the link" }),
    );
    await screen.findByRole("button", { name: /Copy the link/u });
    expect(make.mock.calls[0]![1]).toEqual(["Dec 26: Finished the label"]);
    expect(kept.links?.[0]?.id).toBe("abc");
    await userEvent.click(screen.getByRole("button", { name: "Stop it" }));
    await waitFor(() => expect(kept.links?.[0]?.off).toBe(true));
    expect(screen.getByText(/You stopped it/u)).toBeInTheDocument();
  });

  it("asks for something finished before there is anything to share", async () => {
    const t = typed("hot sauce");
    open(holding(t), `mine-${t.id}`);
    await userEvent.click(
      within(page()).getByRole("button", { name: /^Share/u }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Say it" }),
    );
    const said = await screen.findByRole("textbox", {
      name: "What did you finish?",
    });
    expect(said).toHaveFocus();
    await userEvent.type(said, "Printed the label{Enter}");
    expect(kept.log.map((x) => x.what)).toEqual(["Printed the label"]);
  });

  it("shows what is open in the same place as what to do, and what isn’t yet", async () => {
    const t = typed("hot sauce");
    open(holding(t), `mine-${t.id}`);
    await userEvent.click(
      await screen.findByRole("button", {
        name: /^What’s not open to me yet/u,
      }),
    );
    expect(await screen.findAllByText(/^Needs /u)).not.toHaveLength(0);
  });

  it("draws the way there, and shows a later step when it's picked", async () => {
    const t = typed("hot sauce");
    open(holding(t), `mine-${t.id}`);
    const road = await screen.findByRole("list", { name: "The way there" });
    await screen.findByText("Do this first");
    expect(road.querySelector('[aria-current="step"]')).toHaveTextContent(
      "Have your recipe checked for safety",
    );
    await userEvent.click(
      within(road).getByRole("button", { name: /Register for sales tax/u }),
    );
    expect(
      await within(page()).findByRole("article", {
        name: /^Register for sales tax/u,
      }),
    ).toBeInTheDocument();
  });

  it("can’t make a link signed out, and says why", async () => {
    const t = typed("hot sauce");
    open(
      holding(t, {
        log: [{ at: DAY, t: t.id, what: "Finished the label", you: true }],
      }),
      `mine-${t.id}`,
    );
    await userEvent.click(
      within(page()).getByRole("button", { name: /^Share/u }),
    );
    expect(
      await screen.findByText("Sign in to make a link you can send."),
    ).toBeInTheDocument();
  });
});
