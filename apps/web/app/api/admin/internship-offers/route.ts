import { internshipOfferStore } from "@/jobs/internshipOffers/firestore";
import { createOfferAdminHandlers } from "@/jobs/internshipOffers/http";
import { verifyAdmin } from "@/lib/adminAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const handlers = createOfferAdminHandlers({
  isAdmin: async (request) => Boolean(await verifyAdmin(request)),
  list: async (status) =>
    (await internshipOfferStore.list(status)).map(
      ({ ipHash: _ipHash, ...offer }) => offer,
    ),
  decide: (id, status, now) => internshipOfferStore.decide(id, status, now),
  now: () => new Date(),
});

export const GET = handlers.GET;
export const POST = handlers.POST;
