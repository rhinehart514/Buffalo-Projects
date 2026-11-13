import { z } from "zod";

/**
 * The address already made for a project's link-only share, kept in this
 * browser. The server stores only a hash of each link, so an address cannot be
 * read back later; keeping the one that was made lets Copy link be instant and
 * stops it from minting another on every press.
 */
const KEY = "bp.profile.links.v1";
/** A link lasts 60 days; one with less than this left is made again. */
const REUSE_FOR_MS = 45 * 86_400_000;

const keptSchema = z.object({ url: z.string(), at: z.number() });
type Kept = z.infer<typeof keptSchema>;
const storedSchema = z.record(z.string(), keptSchema);

const here = new Map<string, Kept>();

function stored(): Record<string, Kept> {
  try {
    const parsed = storedSchema.safeParse(
      JSON.parse(localStorage.getItem(KEY) ?? "{}"),
    );
    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
}

/** The address made earlier for this share, if it still has most of its life. */
export function rememberedLink(
  exchangeId: string,
  nowMs: number = Date.now(),
): string | null {
  const found = here.get(exchangeId) ?? stored()[exchangeId];
  return found && nowMs - found.at < REUSE_FOR_MS ? found.url : null;
}

/** Keep the address just made, so the next copy needs no round trip. */
export function rememberLink(
  exchangeId: string,
  url: string,
  nowMs: number = Date.now(),
): void {
  const kept = { url, at: nowMs };
  here.set(exchangeId, kept);
  try {
    const all = stored();
    const fresh = Object.fromEntries(
      Object.entries(all).filter(([, one]) => nowMs - one.at < REUSE_FOR_MS),
    );
    localStorage.setItem(KEY, JSON.stringify({ ...fresh, [exchangeId]: kept }));
  } catch {
    // Private windows and blocked storage just make a link each time.
  }
}
