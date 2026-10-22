import { internshipOfferStore } from "@/jobs/internshipOffers/firestore";
import {
  createOfferPublicListHandler,
  createOfferSubmitHandler,
} from "@/jobs/internshipOffers/http";
import { offerSalt } from "@/jobs/internshipOffers/store";
import { isTrustedReportOrigin } from "@/jobs/reports/http";
import { enforce, ipIdentifier } from "@/lib/rateLimit";
import { getSiteUrl } from "@/utils/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = createOfferSubmitHandler({
  isTrustedOrigin: (request) =>
    isTrustedReportOrigin(
      request,
      getSiteUrl(),
      process.env.NODE_ENV === "production",
    ),
  identify: ipIdentifier,
  limit: (identifier) => enforce("api.internship-offer-public", identifier),
  save: (record) => internshipOfferStore.save(record),
  salt: () => offerSalt(),
  now: () => new Date(),
});

export const GET = createOfferPublicListHandler({
  listPublic: (now) => internshipOfferStore.listPublic(now),
  now: () => new Date(),
});
