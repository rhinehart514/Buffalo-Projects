import { expect, it } from "vitest";

import { emphasize, enter, move, settle } from "./animations";

it("resolves every motion intent to an opacity-only reduced-motion path", () => {
  for (const token of [enter, move, settle, emphasize]) {
    expect(token.resolve(false)).toBe(token.variants);
    expect(token.resolve(true)).toBe(token.reduced);
    expect(token.resolve(true).animate).toMatchObject({ opacity: 1 });
    expect(token.resolve(true).animate).not.toHaveProperty("y");
    expect(token.resolve(true).animate).not.toHaveProperty("scale");
  }
});
