import { expect, it } from "vitest";

import { ANIMATIONS, GESTURES, MOTION } from "./animations";

it("resolves every motion intent to an opacity-only reduced-motion path", () => {
  for (const token of [
    ...Object.values(MOTION),
    GESTURES.catch,
    GESTURES.reveal,
  ]) {
    expect(token.resolve(false)).toBe(token.variants);
    expect(token.resolve(true)).toBe(token.reduced);
    expect(token.resolve(true).animate).toMatchObject({ opacity: 1 });
    expect(token.resolve(true).animate).not.toHaveProperty("y");
    expect(token.resolve(true).animate).not.toHaveProperty("scale");
  }
  expect(GESTURES.resolveThroughLineUnderline(true).initial).toEqual({
    scaleX: 1,
    opacity: 1,
  });
  expect(GESTURES.resolveThroughLineUnderline(false).initial).toEqual({
    scaleX: 0,
    opacity: 0,
  });
});
it("supports stagger timing and custom transitions without changing final values", () => {
  expect(ANIMATIONS.utils.getStaggerDelay(3).transition.delay).toBeCloseTo(
    0.18,
  );
  expect(ANIMATIONS.utils.getStaggerDelay(3, 0.1).transition.delay).toBeCloseTo(
    0.3,
  );
  expect(ANIMATIONS.utils.createSpring(200, 30)).toEqual({
    type: "spring",
    stiffness: 200,
    damping: 30,
    mass: 1,
  });
  expect(ANIMATIONS.utils.createSpring(200, 30, 2).mass).toBe(2);
  expect(ANIMATIONS.utils.createEase(0.4, [0, 0, 1, 1])).toEqual({
    duration: 0.4,
    ease: [0, 0, 1, 1],
  });
});
