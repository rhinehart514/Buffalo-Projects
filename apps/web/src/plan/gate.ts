import "server-only";

/**
 * FIRST_SALE_OPEN, which only Jacob sets: `1` opens /sell, the plan with no
 * account. Unset, the page and its route answer 404.
 */
export const firstSaleOpen = (): boolean =>
  process.env["FIRST_SALE_OPEN"]?.trim() === "1";
