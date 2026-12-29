import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { readingsKey, useReadings } from "./ownerData";

import { readingsFrom } from "@/projectRecord/readings";
import {
  forgetOwnerReads,
  readOwner,
  readOwnerMany,
  useHeldRead,
  useOwnerRead,
  writeOwner,
} from "@/stores/ownerReads";

afterEach(() => act(() => forgetOwnerReads()));

const draws: Record<string, number> = {};

/** Shows one entry and counts how often it is drawn. */
function Shows({
  uid,
  entry,
  as,
}: {
  uid: string | null;
  entry: string;
  as: string;
}) {
  draws[as] = (draws[as] ?? 0) + 1;
  const read = useHeldRead<string>(uid, entry);
  return (
    <p data-testid={as}>{read.value ?? (read.error ? "failed" : "nothing")}</p>
  );
}

const text = (as: string) => screen.getByTestId(as).textContent;
const EMPTY = readingsFrom([], [], new Date("2026-12-15T04:30:00Z"));

describe("who draws again when a signed-in read lands", () => {
  it("draws only what shows the key that changed, and every part that shows it", () => {
    render(
      <>
        <Shows uid="ana" entry="a" as="board" />
        <Shows uid="ana" entry="a" as="sidebar" />
        <Shows uid="ana" entry="b" as="other" />
      </>,
    );
    const before = { ...draws };
    act(() => writeOwner("ana", "a", "one"));
    expect([text("board"), text("sidebar")]).toEqual(["one", "one"]);
    expect(draws["board"]).toBe(before["board"]! + 1);
    expect(draws["sidebar"]).toBe(before["sidebar"]! + 1);
    expect(draws["other"]).toBe(before["other"]);
  });

  it("clears every part at once when someone else signs in, before anything of theirs lands", () => {
    const view = render(<Shows uid="ana" entry="a" as="board" />);
    act(() => writeOwner("ana", "a", "ana's"));
    act(() => writeOwner("bo", "other", "bo's"));
    expect(text("board")).toBe("nothing");
    view.rerender(<Shows uid="bo" entry="a" as="board" />);
    expect(text("board")).toBe("nothing");
    act(() => writeOwner("bo", "a", "bo's"));
    expect(text("board")).toBe("bo's");
  });

  it("shows nothing once signed out", () => {
    const view = render(<Shows uid="ana" entry="a" as="board" />);
    act(() => writeOwner("ana", "a", "ana's"));
    view.rerender(<Shows uid={null} entry="a" as="board" />);
    expect(text("board")).toBe("nothing");
  });

  it("follows its key when that changes, and lets the old one go", () => {
    const view = render(<Shows uid="ana" entry="a" as="board" />);
    act(() => writeOwner("ana", "b", "two"));
    view.rerender(<Shows uid="ana" entry="b" as="board" />);
    expect(text("board")).toBe("two");
    const drawn = draws["board"];
    act(() => writeOwner("ana", "a", "one"));
    expect(draws["board"]).toBe(drawn);
  });

  it("says a read failed, then shows it once a later one lands", async () => {
    render(<Shows uid="ana" entry="a" as="board" />);
    await act(() =>
      readOwner("ana", "a", () => Promise.reject(new Error("Offline"))),
    );
    expect(text("board")).toBe("failed");
    await act(() => readOwner("ana", "a", async () => "back"));
    expect(text("board")).toBe("back");
  });

  it("reads again for the next person when they take over a mounted part", async () => {
    function Reads({ uid }: { uid: string }) {
      return <p>{useOwnerRead(uid, "k", async () => `${uid}'s`).value}</p>;
    }
    const view = render(<Reads uid="ana" />);
    expect(await screen.findByText("ana's")).toBeInTheDocument();
    view.rerender(<Reads uid="bo" />);
    expect(screen.queryByText("ana's")).toBeNull();
    expect(await screen.findByText("bo's")).toBeInTheDocument();
  });

  it("says readings failed only when there are none to show", async () => {
    const ids = ["p1", "p2"];
    function Board() {
      const read = useReadings("ana", ids);
      return (
        <p>
          {read.status === "ready"
            ? Object.keys(read.value).join()
            : read.status}
        </p>
      );
    }
    render(<Board />);
    await act(() =>
      readOwner("ana", readingsKey("p1"), () =>
        Promise.reject(new Error("Offline")),
      ),
    );
    expect(screen.getByText("failed")).toBeInTheDocument();
    act(() => writeOwner("ana", readingsKey("p2"), EMPTY));
    expect(screen.getByText("p2")).toBeInTheDocument();
  });

  it("keeps the board still while a project is warmed behind it", async () => {
    const ids = ["p1", "p2"];
    let drawn = 0;
    function Board() {
      drawn += 1;
      const read = useReadings("ana", ids, "2026-12-14");
      return (
        <p>
          {read.status === "ready"
            ? Object.keys(read.value).join()
            : read.status}
        </p>
      );
    }
    render(<Board />);
    expect(screen.getByText("loading")).toBeInTheDocument();
    // Plain readings stand in until the ones with the marks land.
    const land = (keys: readonly string[]) =>
      act(() =>
        readOwnerMany(
          "ana",
          keys,
          async () => Object.fromEntries(keys.map((key) => [key, EMPTY])),
          { force: true },
        ),
      );
    await land(ids.map((id) => readingsKey(id)));
    expect(screen.getByText("p1,p2")).toBeInTheDocument();
    await land(ids.map((id) => readingsKey(id, "2026-12-14")));
    const held = drawn;
    // What pointing at a row does: its own page, and its plain readings.
    act(() => writeOwner("ana", "project:ada/p1", {}));
    await land([readingsKey("p1")]);
    expect(drawn).toBe(held);
    await land([readingsKey("p1", "2026-12-14")]);
    expect(drawn).toBe(held + 1);
  });
});
