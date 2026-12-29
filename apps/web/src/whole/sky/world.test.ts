// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { canvasStandsIn, type Drawn } from "@/test/whole/canvas";

import { drawIconsFrom, iconPath } from "./iconPath";
import ICONS from "./icons.json";
import { World, type City, type View } from "./world";

let drawn: Drawn;
let frame: FrameRequestCallback;
let now: number;
let made: World[];

beforeEach(() => {
  drawn = canvasStandsIn(true);
  now = 0;
  made = [];
  vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) => {
    frame = f;
    return 1;
  });
});
afterEach(() => {
  made.forEach((w) => w.stop());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const COUNTS = { job: 40, event: 6, program: 3, place: 2 };
const ids = (from: number, n: number) =>
  Array.from({ length: n }, (_, i) => from + i);
const jobs: City = {
  kind: "job",
  id: "jobs",
  groups: [
    { key: "Mill", ids: ids(0, 24) },
    { key: "Shop", ids: ids(24, 12) },
    { key: "Closed", ids: [] },
    { key: "Cafe", ids: ids(36, 2) },
  ],
};
const view = (more: Partial<View> = {}): View => ({
  body: { id: "rocket", parts: [] },
  rect: { x: 100, y: 50, w: 420, h: 430 },
  city: jobs,
  lift: 1,
  ground: 700,
  dim: 1,
  ...more,
});
const jar = (on: boolean): View["body"] => ({
  id: "jar",
  path: "M0 0h256v256H0z",
  parts: [
    { id: "label", on },
    { id: "tax", on: false },
  ],
});
const run = (seconds: number) => {
  for (const end = now + seconds * 1000; now < end; ) {
    now += 50;
    // As a browser does: a frame runs once, and again only if asked for.
    const due = frame;
    frame = () => undefined;
    due(now);
  }
};
function sky(): { w: World; cv: HTMLCanvasElement } {
  const cv = document.createElement("canvas");
  const w = new World(cv, COUNTS, (i) => i === 0);
  made.push(w);
  w.size(1200, 800);
  return { w, cv };
}
/** x, y, size and alpha of one job's light in the last frame. */
const job = (i: number) => [...drawn.frames.at(-1)!.slice(i * 8, i * 8 + 4)];
const point = (type: string, x: number, y = 0) =>
  Object.assign(new Event(type), { clientX: x, clientY: y, pointerId: 1 });

describe("the city", () => {
  it("draws one light for every record, tallest employer nearest the middle", () => {
    const { w } = sky();
    w.set(view());
    run(0.2);
    expect(w.towers.map((t) => t.key).sort()).toEqual(["Cafe", "Mill", "Shop"]);
    expect(w.towers.reduce((n, t) => n + t.n, 0)).toBe(38);
    expect(drawn.dots).toBeGreaterThan(51);
    expect(job(0)[3]).toBeGreaterThan(0.5);
    // Two jobs belong to no group on this page, so they stay dark.
    expect(job(38)[3]).toBe(0);
  });

  it("keeps the order it was given when each column is a step of pay", () => {
    const { w } = sky();
    w.set(view({ city: { ...jobs, id: "pay", flat: true } }));
    expect(w.towers.map((t) => t.key)).toEqual([
      "Mill",
      "Shop",
      "Closed",
      "Cafe",
    ]);
    const x = w.towers.map((t) => t.x);
    expect(x).toEqual([...x].sort((a, b) => a - b));
  });

  it("puts days in date order", () => {
    const { w } = sky();
    w.set(
      view({
        city: {
          kind: "event",
          id: "days",
          groups: [
            { key: "2027-01-09", ids: [0, 1] },
            { key: "2027-01-02", ids: [2] },
          ],
        },
      }),
    );
    expect(w.towers.map((t) => t.key)).toEqual(["2027-01-02", "2027-01-09"]);
  });

  it("brightens what matches and dims the rest", () => {
    const { w } = sky();
    // Every light twinkles, so compare what each averages over a while.
    const usual = (i: number) =>
      drawn.frames.slice(-200).reduce((n, f) => n + f[i * 8 + 3]!, 0) / 200;
    w.set(view());
    run(12);
    const [one, other] = [usual(1), usual(20)];
    w.set(view({ lit: new Set(["j1"]) }));
    run(14);
    expect(usual(1)).toBeGreaterThan(one);
    expect(usual(20)).toBeLessThan(other);
  });
});

describe("touching it", () => {
  it("opens the tower under a tap, and nothing on empty sky", () => {
    const { w, cv } = sky();
    const tap = vi.fn();
    w.tap = tap;
    w.set(view({ pan: true }));
    run(0.5);
    const mill = w.towers.find((t) => t.key === "Mill")!;
    cv.dispatchEvent(point("pointerdown", 600 + mill.x, 690));
    cv.dispatchEvent(point("pointerup", 600 + mill.x, 690));
    expect(tap).toHaveBeenLastCalledWith(mill);
    cv.dispatchEvent(point("pointerdown", 5, 5));
    cv.dispatchEvent(point("pointerup", 5, 5));
    expect(tap).toHaveBeenLastCalledWith(null);
  });

  it("slides a city wider than the screen and stops at its edge", () => {
    const { w, cv } = sky();
    w.set(view({ pan: true }));
    w.width = 3000;
    cv.dispatchEvent(point("pointerdown", 600));
    cv.dispatchEvent(point("pointermove", 400));
    expect(w.pan).toBe(200);
    cv.dispatchEvent(point("pointermove", -9000));
    expect(w.pan).toBe(940);
    cv.dispatchEvent(point("pointerup", -9000));
    const wheel = new WheelEvent("wheel", { deltaY: -100, cancelable: true });
    cv.dispatchEvent(wheel);
    expect(wheel.defaultPrevented).toBe(true);
    expect(w.pan).toBe(840);
  });

  it("turns what you are making when the page has no city to slide", () => {
    const { w, cv } = sky();
    w.set(view());
    cv.dispatchEvent(point("pointerdown", 0));
    cv.dispatchEvent(point("pointermove", 50));
    expect(w.yaw).toBeCloseTo(0.4);
    expect(w.pan).toBe(0);
  });
});

describe("your own thing", () => {
  it("changes from the rocket into it, and a finished part locks on", () => {
    const { w } = sky();
    w.set(view());
    run(0.2);
    w.set(view({ body: jar(false), hot: "label" }));
    run(0.2);
    expect(w.progress()).toBeGreaterThan(0);
    expect(w.progress()).toBeLessThan(1);
    run(2);
    expect(w.progress()).toBe(1);
    w.ship("label");
    w.set(view({ body: jar(true) }));
    run(3);
    const last = drawn.frames.at(-1)!;
    expect([...last].every(Number.isFinite)).toBe(true);
  });

  it("draws it in ink for a page you hand to somebody", () => {
    const { w } = sky();
    const pen = document.createElement("canvas").getContext("2d")!;
    const arc = vi.fn();
    pen.arc = arc;
    w.draw(pen, 0, 0, 200, 200, jar(true));
    expect(arc.mock.calls.length).toBeGreaterThan(1000);
    expect(pen.globalAlpha).toBe(1);
  });

  it("keeps going when the browser takes its picture away and gives it back", () => {
    const { w, cv } = sky();
    w.set(view());
    run(0.1);
    cv.dispatchEvent(new Event("webglcontextlost", { cancelable: true }));
    const before = drawn.frames.length;
    run(0.1);
    expect(drawn.frames).toHaveLength(before);
    cv.dispatchEvent(new Event("webglcontextrestored"));
    run(0.1);
    expect(drawn.frames.length).toBeGreaterThan(before);
  });
});

describe("out of sight", () => {
  it("draws nothing until it is seen again", () => {
    const { w } = sky();
    w.set(view());
    run(0.1);
    w.rest(true);
    run(0.1);
    const before = drawn.frames.length;
    run(0.2);
    expect(drawn.frames).toHaveLength(before);
    w.rest(false);
    run(0.1);
    expect(drawn.frames.length).toBeGreaterThan(before);
  });
});

describe("the outline it draws", () => {
  it("is the icon's own, or a light bulb for one it doesn't know", () => {
    drawIconsFrom(ICONS);
    expect(iconPath("CookingPot")).not.toBe(iconPath("Lightbulb"));
    expect(iconPath("Nothing")).toBe(iconPath("Lightbulb"));
  });
});
