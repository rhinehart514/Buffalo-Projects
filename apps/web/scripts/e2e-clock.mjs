/**
 * Runs a Node process as if it were the moment the bundled snapshot was
 * published, plus the time since it started. Loaded only by the release
 * gate's build and E2E server (`node --import`), with E2E_CLOCK_AT set from
 * src/data/jobs-snapshot.json.
 *
 * Without it the gate reads the bundled snapshot, which is weeks old, at
 * today's date: every posting is past its deadline, and the job, map and
 * sitemap pages it tests come up empty. Production never reads this clock:
 * it serves the live snapshot from storage, and this file refuses to load on
 * Vercel.
 */
const at = process.env["E2E_CLOCK_AT"];

if (at) {
  if (process.env["VERCEL"]) {
    throw new Error(
      "E2E_CLOCK_AT is for the release gate, never a deployment.",
    );
  }
  const target = Date.parse(at);
  if (!Number.isFinite(target)) {
    throw new Error(`E2E_CLOCK_AT is not a date: ${at}`);
  }
  const RealDate = Date;
  const offset = target - RealDate.now();
  const now = () => RealDate.now() + offset;
  // A Proxy, not a subclass: code that copies Date's own statics (parse, UTC)
  // still finds them, and instanceof still holds.
  globalThis.Date = new Proxy(RealDate, {
    construct(Target, args, newTarget) {
      return Reflect.construct(
        Target,
        args.length === 0 ? [now()] : args,
        newTarget === globalThis.Date ? Target : newTarget,
      );
    },
    apply() {
      return new RealDate(now()).toString();
    },
    get(Target, property) {
      return property === "now" ? now : Target[property];
    },
  });
}
