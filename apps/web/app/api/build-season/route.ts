import { createBuildSeasonSignupHandler } from "./handler";

import { saveBuildSeasonSignup } from "@/buildSeason/signup";
import { enforce, ipIdentifier } from "@/lib/http/rateLimit";
import { getSiteUrl } from "@/utils/env";

export const runtime = "nodejs";

const handle = createBuildSeasonSignupHandler({
  siteOrigin: new URL(getSiteUrl()).origin,
  allowRequestOrigin: process.env.NODE_ENV !== "production",
  limit: (request) => enforce("api.build-season-public", ipIdentifier(request)),
  save: async (signup) => {
    await saveBuildSeasonSignup(signup);
  },
});

export async function POST(request: Request) {
  return handle(request);
}
