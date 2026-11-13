import { describe, expect, it } from "vitest";

import { facePiles, PILE_SLOTS, type PileFace } from "./facePile";

const PITCH = 32;
const faces = (back: number, count: number, tag = ""): PileFace[] =>
  Array.from({ length: count }, (_, at) => ({
    id: `${tag}${back}-${at}`,
    back,
  }));

describe("facePiles", () => {
  it("keeps one, two and three faces on a day as one pile ending on that day", () => {
    for (const count of [1, 2, 3]) {
      const [pile, ...rest] = facePiles(faces(0, count), PITCH);
      expect(rest).toEqual([]);
      expect(pile).toMatchObject({ back: 0, more: 0 });
      expect(pile?.faces).toHaveLength(count);
    }
  });

  it("ends a crowded day in +N within three slots, keeping the newest faces", () => {
    const [pile] = facePiles(faces(0, 6), PITCH);
    expect(pile?.faces).toEqual(["0-4", "0-5"]);
    expect(pile?.more).toBe(4);
    expect((pile?.faces.length ?? 0) + 1).toBe(PILE_SLOTS);
  });

  it("leaves single faces on neighbouring days alone while they clear each other", () => {
    const piles = facePiles([...faces(1, 1), ...faces(0, 1)], PITCH);
    expect(piles.map((pile) => pile.back)).toEqual([1, 0]);
  });

  it("joins a pile to the day before when they would touch", () => {
    const piles = facePiles([...faces(1, 1, "y"), ...faces(0, 2, "t")], PITCH);
    expect(piles).toHaveLength(1);
    expect(piles[0]).toMatchObject({
      back: 0,
      faces: ["y1-0", "t0-0", "t0-1"],
      more: 0,
    });
  });

  it("never loses a face: shown plus more is everyone", () => {
    const everyone = [
      ...faces(5, 2),
      ...faces(4, 3),
      ...faces(2, 1),
      ...faces(0, 6),
    ];
    for (const pitch of [8, 16, 24, 32, 48]) {
      const piles = facePiles(everyone, pitch);
      const total = piles.reduce(
        (sum, pile) => sum + pile.faces.length + pile.more,
        0,
      );
      expect(total).toBe(everyone.length);
      for (const pile of piles) {
        expect(pile.faces.length + (pile.more > 0 ? 1 : 0)).toBeLessThanOrEqual(
          PILE_SLOTS,
        );
      }
    }
  });

  it("collapses a week of faces into one pile when the days are narrow", () => {
    const narrow = facePiles(
      [...faces(3, 1), ...faces(2, 1), ...faces(0, 1)],
      8,
    );
    expect(narrow).toHaveLength(1);
    expect(narrow[0]?.back).toBe(0);
  });
});
