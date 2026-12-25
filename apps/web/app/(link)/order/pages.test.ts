import { afterEach, describe, expect, it, vi } from "vitest";

import OrderPage, { metadata as orderMetadata } from "./[token]/page";
import YourOrderPage, { metadata as yourMetadata } from "./yours/[token]/page";

const open = (Page: typeof OrderPage, token: string) =>
  Page({ params: Promise.resolve({ token }) });
const MISSING = /NEXT_HTTP_ERROR_FALLBACK;404/u;
const TOKEN = "t".repeat(32);

describe("the two order links", () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each([OrderPage, YourOrderPage])(
    "don't exist until opened",
    async (Page) => {
      vi.stubEnv("ORDER_PAGES_OPEN", "");
      await expect(open(Page, TOKEN)).rejects.toThrow(MISSING);
      vi.stubEnv("ORDER_PAGES_OPEN", "1");
      await expect(open(Page, TOKEN)).resolves.toBeTruthy();
      await expect(open(Page, "short")).rejects.toThrow(MISSING);
    },
  );

  it("stay out of search and never pass the link on", () => {
    for (const metadata of [orderMetadata, yourMetadata]) {
      expect(metadata.robots).toEqual({ index: false, follow: false });
      expect(metadata.referrer).toBe("no-referrer");
    }
  });
});
