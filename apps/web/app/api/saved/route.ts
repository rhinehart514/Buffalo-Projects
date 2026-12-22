import { readJsonBody } from "@/lib/http/body";
import { privateNoStoreJson as json } from "@/lib/http/noStoreJson";
import { savedLookupSchema } from "@/next-steps/contracts";
import { savedSources } from "@/next-steps/savedNow";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * POST /api/saved { ids }: what someone saved on this device, as its sources
 * have it now, for Saved without an account. Public facts only, nothing is
 * stored; the ids travel in the body so they never sit in an access log.
 */
export async function POST(request: Request): Promise<Response> {
  const parsed = savedLookupSchema.safeParse(
    await readJsonBody(request, { maxBytes: 40_000 }).catch(() => null),
  );
  if (!parsed.success) {
    return json({ error: "Check the saved items and try again." }, 400);
  }
  try {
    const sources = await savedSources(parsed.data.ids, new Date());
    return json({ items: [...sources.values()].map(({ now }) => now) });
  } catch {
    return json({ error: "Your saved items didn’t load. Try again." }, 500);
  }
}
