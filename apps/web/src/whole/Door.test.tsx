import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  useEffect,
  useState,
  type ComponentProps,
  type Dispatch,
  type SetStateAction,
} from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { APP_DATA, isAppData } from "./appData";
import { Door } from "./Door";
import { empty, type State, type Thing } from "./model/engine";
import type { BuffaloRows } from "@/intent/rows";
import type { OwnProject, WholeMine } from "./savedContract";
import * as screens from "./screens/App";

import * as speech from "@/components/patterns/Say/say";
import type { User } from "@/domain/authUser";
import * as tokens from "@/services/http/getIdToken";
import { useAuthStore } from "@/stores/authStore";
import { NextRouterFrame, recordingRouter } from "@/test/NextRouterFrame";
import { logger } from "@/utils/logger";

const DAY = "2026-12-18";
const HERE = "buffalo-projects.whole";
const door = (said: string | null = null) => (
  <NextRouterFrame pathname="/" router={recordingRouter()}>
    <Door at="today" said={said} />
  </NextRouterFrame>
);

/** The app itself, as far as the door knows it: a list, and saying it changed. */
let list: State;
let change: Dispatch<SetStateAction<State>>;
let shown: ComponentProps<typeof screens.App>;
function StandIn(props: ComponentProps<typeof screens.App>) {
  const [s, S] = useState(props.first);
  const { save } = props;
  useEffect(() => {
    list = s;
    change = S;
    shown = props;
    save(s, S);
  }, [s, save, props]);
  return (
    <ul>
      {s.things.map((x) => (
        <li key={x.id}>{x.name}</li>
      ))}
    </ul>
  );
}

const thing = (id: string, said: string, more: Partial<Thing> = {}): Thing => ({
  id,
  said,
  name: said,
  icon: "Jar",
  track: "make",
  have: [],
  made: DAY,
  ...more,
});
const add = (x: Thing) => (s: State) => ({ ...s, things: [...s.things, x] });
const project = (id: string, name: string): OwnProject => ({
  id,
  name,
  line: name,
  active: true,
  revision: 1,
  repo: null,
  seen: [],
});
const rows: BuffaloRows = {
  jobs: [],
  events: [],
  funding: [],
  places: [],
  marks: {},
  employers: { of: 0, bad: [] },
  read: DAY,
  today: DAY,
};

/** The routes, over one account's list and projects. */
let mine: WholeMine;
let clientIds: Map<string, string>;
/** Answers to give instead, once each, by "METHOD /path". */
let instead: Map<string, (() => Response | Promise<Response>)[]>;
let calls: string[];

const no = (status: number, error = "No") =>
  Response.json({ error }, { status });
function next(key: string, ...answers: (() => Response | Promise<Response>)[]) {
  instead.set(key, answers);
}

async function serve(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const path = String(input);
  const method = init?.method ?? "GET";
  const key = `${method} ${path}`;
  calls.push(key);
  const given = instead.get(key)?.shift();
  if (given) {
    return given();
  }
  const body = init?.body ? JSON.parse(String(init.body)) : null;
  const file = /^GET \/api\/whole\/data\/(\w+)$/u.exec(key)?.[1];
  if (file && isAppData(file)) {
    return Response.json(APP_DATA[file]);
  }
  if (key === "GET /api/whole/buffalo") {
    return Response.json(rows);
  }
  if (key === "GET /api/whole/me") {
    return Response.json(mine);
  }
  if (key === "PUT /api/whole/me") {
    if (body.from !== mine.revision) {
      return no(409);
    }
    mine = { ...mine, state: body.state, revision: mine.revision + 1 };
    return Response.json({ revision: mine.revision });
  }
  if (key === "POST /api/projects") {
    const known = clientIds.get(body.clientId);
    const id = known ?? `p${clientIds.size + 1}`;
    if (!known) {
      clientIds.set(body.clientId, id);
      mine = { ...mine, projects: [...mine.projects, project(id, body.name)] };
    }
    const held = mine.projects.find((p) => p.id === id);
    return Response.json({
      project: { id, name: held?.name, line: "" },
      started: !known,
      sources: [],
    });
  }
  if (method === "PATCH") {
    const held = mine.projects.find((p) => path.endsWith(`/${p.id}`));
    if (!held || held.revision !== body.expectedRevision) {
      return no(held ? 409 : 404);
    }
    const renamed = { ...held, name: body.name, revision: held.revision + 1 };
    mine = {
      ...mine,
      projects: mine.projects.map((p) => (p === held ? renamed : p)),
    };
    return Response.json({ project: renamed });
  }
  if (path.includes("/shared-notes")) {
    return Response.json({
      note: { token: "k", link: "https://example.org/s/k" },
    });
  }
  return no(500);
}

/** Another window's save, landing first. */
function elsewhere(f: (s: State) => State) {
  const held = { ...empty(), ...mine.state } as State;
  mine = { ...mine, state: f(held), revision: mine.revision + 1 };
}
const names = () => screen.queryAllByRole("listitem").map((x) => x.textContent);
const settle = (ms = 700) => act(() => vi.advanceTimersByTimeAsync(ms));
const person = (uid: string | null) =>
  act(() => {
    useAuthStore.setState({
      user: uid ? ({ uid } as User) : null,
      initialized: true,
      loading: false,
    });
  });

async function opened(said: string | null = null) {
  const view = render(door(said));
  await settle();
  return view;
}

const say = vi.spyOn(speech, "say");
beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date("2026-12-18T15:00:00Z"));
  mine = { state: null, revision: 0, projects: [] };
  clientIds = new Map();
  instead = new Map();
  calls = [];
  localStorage.clear();
  say.mockReset();
  vi.spyOn(screens, "App").mockImplementation(StandIn);
  vi.stubGlobal("fetch", serve);
  vi.spyOn(tokens, "getIdToken").mockResolvedValue("token");
  vi.spyOn(logger, "error").mockImplementation(() => undefined);
  person("ana");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("opening", () => {
  it("waits, then shows their list", async () => {
    mine = { ...mine, projects: [project("p1", "Kiln")] };
    const view = render(door());
    expect(view.container.querySelector("ul")).toBeNull();
    await waitFor(() => expect(names()).toEqual(["Kiln"]));
    await waitFor(() =>
      expect(shown).toMatchObject({ day: DAY, at: "today", said: null }),
    );
  });

  it("hands on what they just said on home", async () => {
    await opened("I make hot sauce");
    expect(shown.said).toBe("I make hot sauce");
  });

  it("sends the last change when they go back to the front", async () => {
    const view = await opened();
    act(() => change((s) => ({ ...s, saw: DAY })));
    view.unmount();
    await settle(0);
    expect(mine.state?.saw).toBe(DAY);
  });

  it("says it didn't load, and loads when asked again", async () => {
    next(
      "GET /api/whole/buffalo",
      () => no(503),
      () => Promise.reject(new TypeError("offline")),
    );
    await opened();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.click(await screen.findByRole("button", { name: "Try again" }));
    await settle();
    await user.click(await screen.findByRole("button", { name: "Try again" }));
    await waitFor(() => expect(screen.getByRole("list")).toBeInTheDocument());
  });
});

describe("with no account", () => {
  it("keeps the list on this device, and reads nothing private", async () => {
    person(null);
    const view = await opened();
    expect(shown).toMatchObject({ share: null });
    act(() => change(add(thing("t1", "soap"))));
    view.unmount();
    await opened();
    expect(names()).toEqual(["soap"]);
    expect(new Set(calls)).toEqual(
      new Set([
        "GET /api/whole/buffalo",
        "GET /api/whole/data/rules",
        "GET /api/whole/data/openings",
        "GET /api/whole/data/icons",
      ]),
    );
  });

  it("starts empty when what's here can't be read", async () => {
    person(null);
    localStorage.setItem(HERE, "{");
    await opened();
    expect(names()).toEqual([]);
  });

  it("goes with them into an account that has a list, and leaves only once saved", async () => {
    localStorage.setItem(
      HERE,
      JSON.stringify(add(thing("t1", "hot sauce"))(empty())),
    );
    mine = {
      state: add(thing("t1", "soap", { track: "idea" }))(empty()),
      revision: 3,
      projects: [],
    };
    next("PUT /api/whole/me", () => no(503));
    await opened();
    expect(names()).toEqual(["soap", "hot sauce"]);
    expect(localStorage.getItem(HERE)).not.toBeNull();
    await settle(9_000);
    expect(localStorage.getItem(HERE)).toBeNull();
    expect(mine.state?.things.map((x) => x.said)).toEqual([
      "soap",
      "hot sauce",
    ]);
  });
});

describe("keeping what they do", () => {
  it("saves once they pause, and makes one private project", async () => {
    await opened();
    expect(calls).not.toContain("PUT /api/whole/me");
    act(() => change(add(thing("t1", "soap"))));
    act(() => change((s) => ({ ...s, saw: DAY })));
    await settle();
    await settle();
    expect(mine.state).toMatchObject({
      saw: DAY,
      things: [{ said: "soap", project: "p1" }],
    });
    expect(calls.filter((x) => x === "POST /api/projects")).toHaveLength(1);
    // A job hunt isn't a project.
    act(() => change(add(thing("t2", "a job", { track: "work" }))));
    await settle();
    expect(clientIds.size).toBe(1);
  });

  it("says a save failed once, and keeps trying until it lands", async () => {
    next(
      "PUT /api/whole/me",
      () => Promise.reject(new TypeError("offline")),
      () => no(503),
    );
    await opened();
    act(() => change((s) => ({ ...s, saw: DAY })));
    await settle();
    expect(say).toHaveBeenCalledWith(
      expect.objectContaining({ text: "That isn’t saved yet. Still trying." }),
    );
    await settle(8_100);
    await settle(8_100);
    expect(say).toHaveBeenCalledTimes(1);
    expect(mine.state?.saw).toBe(DAY);
  });

  it("says when there is too much to keep, and tries again on the next change", async () => {
    next("PUT /api/whole/me", () => no(400));
    await opened();
    act(() => change((s) => ({ ...s, saw: "big" })));
    await settle(20_000);
    expect(say).toHaveBeenCalledTimes(1);
    expect(say.mock.lastCall?.[0].text).toContain("more than we can keep");
    expect(mine.state).toBeNull();
    act(() => change((s) => ({ ...s, saw: DAY })));
    await settle();
    expect(mine.state?.saw).toBe(DAY);
  });

  it("says to reload when their list can no longer be kept", async () => {
    next("PUT /api/whole/me", () => no(404));
    await opened();
    act(() => change((s) => ({ ...s, saw: DAY })));
    await settle(20_000);
    expect(say.mock.lastCall?.[0].text).toContain("Reload the page");
    expect(calls.filter((x) => x === "PUT /api/whole/me")).toHaveLength(1);
  });

  it("saves at once when they leave", async () => {
    await opened();
    act(() => change((s) => ({ ...s, saw: DAY })));
    window.dispatchEvent(new Event("pagehide"));
    await settle(0);
    expect(mine.state?.saw).toBe(DAY);
    act(() => change((s) => ({ ...s, saw: "later" })));
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    await settle(0);
    expect(mine.state?.saw).toBe("later");
  });

  it("never saves one person's list into the next one's account", async () => {
    next("PUT /api/whole/me", () => no(503));
    await opened();
    act(() => change(add(thing("t1", "secret", { track: "idea" }))));
    await settle();
    person(null);
    mine = { state: null, revision: 0, projects: [] };
    person("bo");
    await settle(20_000);
    expect(names()).toEqual([]);
    expect(JSON.stringify(mine)).not.toContain("secret");
  });
});

describe("another window saved first", () => {
  it("shows both, says nothing, and starts each project once", async () => {
    await opened();
    elsewhere(add(thing("t1", "a map of murals", { project: "p9" })));
    mine = { ...mine, projects: [project("p9", "a map of murals")] };
    act(() => change(add(thing("t1", "hot sauce"))));
    for (let i = 0; i < 5; i += 1) {
      await settle();
    }
    expect(names()).toEqual(["a map of murals", "hot sauce"]);
    expect(mine.state?.things.map((x) => [x.id, x.said])).toEqual([
      ["t1", "a map of murals"],
      ["t2", "hot sauce"],
    ]);
    expect(mine.projects).toHaveLength(2);
    expect(say).not.toHaveBeenCalled();
  });

  it("makes no second project when a save landed but its answer was lost", async () => {
    await opened();
    next("PUT /api/whole/me", async () => {
      elsewhere(add(thing("t1", "hot sauce")));
      throw new TypeError("lost");
    });
    act(() => change(add(thing("t1", "hot sauce"))));
    await settle();
    for (let i = 0; i < 4; i += 1) {
      await settle(8_100);
    }
    expect(names()).toEqual(["hot sauce"]);
    expect(mine.projects).toHaveLength(1);
  });

  it("keeps a name typed here that hadn't been sent", async () => {
    mine = {
      state: add(thing("t1", "soap", { project: "p1" }))(empty()),
      revision: 1,
      projects: [project("p1", "soap")],
    };
    await opened();
    elsewhere((s) => ({ ...s, saw: DAY }));
    act(() =>
      change((s) => ({
        ...s,
        things: s.things.map((x) => ({ ...x, name: "Suds" })),
      })),
    );
    await settle();
    await settle();
    expect(names()).toEqual(["Suds"]);
    expect(mine.projects[0]?.name).toBe("Suds");
    expect(mine.state?.saw).toBe(DAY);
  });
});

describe("the project behind it", () => {
  const rename = (name: string) =>
    act(() =>
      change((s) => ({ ...s, things: s.things.map((x) => ({ ...x, name })) })),
    );

  it("tries again when making it failed, and gets the same one", async () => {
    next("POST /api/projects", () => no(503));
    await opened();
    act(() => change(add(thing("t1", "soap"))));
    await settle();
    expect(say).toHaveBeenCalledTimes(1);
    await settle(8_100);
    await settle();
    expect(list.things[0]?.project).toBe("p1");
    expect(mine.projects).toHaveLength(1);
  });

  it("says a refusal once and doesn't ask again", async () => {
    next("POST /api/projects", () => no(403, "Not for this account"));
    await opened();
    act(() => change(add(thing("t1", "soap"))));
    await settle();
    act(() => change((s) => ({ ...s, saw: DAY })));
    await settle(20_000);
    expect(say.mock.calls.map(([x]) => x.text)).toEqual([
      "Not for this account",
    ]);
    expect(calls.filter((x) => x === "POST /api/projects")).toHaveLength(1);
    expect(mine.state?.saw).toBe(DAY);
  });

  it("takes a rename made in the same visit", async () => {
    await opened();
    act(() => change(add(thing("t1", "soap"))));
    await settle();
    await settle();
    rename("Suds");
    await settle();
    expect(mine.projects[0]?.name).toBe("Suds");
  });

  it("renames one something else moved on, and stops for one that's gone", async () => {
    mine = { ...mine, projects: [project("p1", "soap")] };
    await opened();
    mine = {
      ...mine,
      projects: [{ ...project("p1", "soap"), revision: 5 }],
    };
    rename("Suds");
    await settle();
    expect(mine.projects[0]).toMatchObject({ name: "Suds", revision: 6 });
    mine = { ...mine, projects: [] };
    rename("Bubbles");
    await settle(20_000);
    expect(say).toHaveBeenCalledTimes(1);
    expect(mine.state?.things[0]?.name).toBe("Bubbles");
  });

  it("doesn't undo a name given somewhere else, and keeps the one typed here", async () => {
    mine = { ...mine, projects: [project("p1", "soap")] };
    await opened();
    mine = {
      ...mine,
      projects: [{ ...project("p1", "Oat soap"), revision: 5 }],
    };
    rename("Suds");
    await settle(20_000);
    expect(mine.projects[0]).toMatchObject({ name: "Oat soap", revision: 5 });
    expect(say).toHaveBeenCalledTimes(1);
    expect(say.mock.calls[0]?.[0].text).toContain("“Oat soap”");
    expect(list.things[0]?.name).toBe("Suds");
    rename("Suds and co");
    await settle();
    expect(mine.projects[0]?.name).toBe("Suds and co");
  });

  it("taken off the list while it was being made, it stays off and is kept", async () => {
    let made: (() => void) | undefined;
    await opened();
    act(() => change(add(thing("t1", "soap"))));
    next(
      "POST /api/projects",
      () =>
        new Promise((resolve) => {
          made = () => {
            clientIds.set("soap", "p1");
            mine = { ...mine, projects: [project("p1", "soap")] };
            resolve(
              Response.json({
                project: { id: "p1", name: "soap", line: "" },
                started: true,
                sources: [],
              }),
            );
          };
        }),
    );
    await settle();
    act(() => change((s) => ({ ...s, things: [] })));
    made?.();
    await settle();
    await settle();
    expect(list.hid).toEqual(["p1"]);
    expect(mine.state).toMatchObject({ things: [], hid: ["p1"] });
    expect(mine.projects).toHaveLength(1);
  });
});

describe("a link they can send", () => {
  it("needs the project first, and stops when asked", async () => {
    await opened();
    const soap = thing("t1", "soap");
    await expect(shown.share?.make(soap, ["a"], DAY)).rejects.toThrow(
      "Still being saved",
    );
    await shown.share?.stop(soap, "k");
    expect(calls.join()).not.toContain("shared-notes");
    const held = { ...soap, project: "p1" };
    expect(await shown.share?.make(held, ["a", "b"], DAY)).toEqual({
      url: "https://example.org/s/k",
      token: "k",
    });
    await shown.share?.stop(held, "k");
    expect(calls).toContain("DELETE /api/projects/p1/shared-notes?token=k");
  });
});
