/* global process */
/**
 * Preload that freezes the server's clock for parity captures, so relative
 * times, "open now" and freshness windows render the same on every run, and
 * an old checked-in snapshot still reads as current.
 *
 *   UI_FIXED_CLOCK=2026-10-23T18:00:00Z NODE_OPTIONS="--import $PWD/scripts/ui-fixed-clock.mjs" pnpm start
 *
 * Only `new Date()`, `Date()` and `Date.now()` are fixed; dates built from a
 * value, timers and performance.now() are untouched. Never use it in production.
 */
const fixed = Date.parse(process.env.UI_FIXED_CLOCK ?? "");

if (!Number.isNaN(fixed)) {
  const RealDate = Date;
  function FixedDate(...values) {
    if (!new.target) return new RealDate(fixed).toString();
    return values.length ? new RealDate(...values) : new RealDate(fixed);
  }
  FixedDate.prototype = RealDate.prototype;
  FixedDate.now = () => fixed;
  FixedDate.parse = RealDate.parse;
  FixedDate.UTC = RealDate.UTC;
  globalThis.Date = FixedDate;
}
