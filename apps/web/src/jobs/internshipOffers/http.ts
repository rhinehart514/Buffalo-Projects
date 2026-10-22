import {
  InternshipOfferInputSchema,
  OfferDecisionSchema,
  OFFER_STATUSES,
  type AdminInternshipOffer,
  type InternshipOfferRecord,
  type OfferStatus,
  type PublicInternshipOffer,
} from "./schema";
import { hashSubmitter } from "./store";

const MAX_BODY_BYTES = 8_192;

type ResponseBody =
  | { error: string; fields?: string[] }
  | { status: "received" }
  | { offers: PublicInternshipOffer[]; guidance: string }
  | { ok: false; error: string }
  | { ok: true; data: { status: OfferStatus; offers: AdminInternshipOffer[] } }
  | { ok: true; data: { id: string; status: OfferStatus } };

function json(
  body: ResponseBody,
  status: number,
  cache = "no-store",
): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": cache },
  });
}

async function readJson(
  request: Request,
): Promise<{ body: unknown } | { error: Response }> {
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) {
    return { error: json({ error: "That offer is too long." }, 413) };
  }
  try {
    return { body: JSON.parse(raw) };
  } catch {
    return { error: json({ error: "Send the offer as JSON." }, 400) };
  }
}

export interface OfferSubmitDependencies {
  /** Returns a 429/503 response when the caller is over budget, else null. */
  limit: (identifier: string) => Promise<Response | null>;
  identify: (request: Request) => string;
  isTrustedOrigin: (request: Request) => boolean;
  save: (record: InternshipOfferRecord) => Promise<string>;
  salt: () => string;
  now: () => Date;
}

/**
 * POST /api/internships/offers. A company offers an internship to Buffalo
 * students. No account: the offer waits for a person to review it, and
 * nothing is public until it is approved. Bots that fill the hidden field get
 * the same answer as people, and nothing is stored.
 */
export function createOfferSubmitHandler(deps: OfferSubmitDependencies) {
  return async function POST(request: Request): Promise<Response> {
    if (!deps.isTrustedOrigin(request)) {
      return json({ error: "Forbidden" }, 403);
    }
    const identifier = deps.identify(request);
    const limited = await deps.limit(identifier);
    if (limited) {
      return limited;
    }
    const read = await readJson(request);
    if ("error" in read) {
      return read.error;
    }
    const parsed = InternshipOfferInputSchema.safeParse(read.body);
    if (!parsed.success) {
      const fields = [
        ...new Set(parsed.error.issues.map((issue) => String(issue.path[0]))),
      ];
      return json(
        { error: "Check the highlighted fields and try again.", fields },
        400,
      );
    }
    const { consent: _consent, website, ...offer } = parsed.data;
    if (website) {
      return json({ status: "received" }, 201);
    }
    try {
      await deps.save({
        ...offer,
        status: "pending",
        createdAt: deps.now().toISOString(),
        decidedAt: null,
        ipHash: hashSubmitter(identifier, deps.salt()),
      });
    } catch {
      return json({ error: "Your offer could not be saved. Try again." }, 503);
    }
    return json({ status: "received" }, 201);
  };
}

export interface OfferPublicListDependencies {
  listPublic: (now: Date) => Promise<PublicInternshipOffer[]>;
  now: () => Date;
}

/** GET /api/internships/offers. Approved offers, open to anyone, no contact details. */
export function createOfferPublicListHandler(
  deps: OfferPublicListDependencies,
) {
  return async function GET(): Promise<Response> {
    try {
      const offers = await deps.listPublic(deps.now());
      const response = json(
        {
          offers,
          guidance:
            "Offered directly to Buffalo students by the company named. Buffalo Projects checked that a person submitted it; confirm details with the company before acting.",
        },
        200,
        "public, max-age=60, s-maxage=120",
      );
      response.headers.set("Access-Control-Allow-Origin", "*");
      return response;
    } catch {
      return json({ error: "Offers are temporarily unavailable." }, 503);
    }
  };
}

export interface OfferAdminDependencies {
  isAdmin: (request: Request) => Promise<boolean>;
  list: (status: OfferStatus) => Promise<AdminInternshipOffer[]>;
  decide: (
    id: string,
    status: Exclude<OfferStatus, "pending">,
    now: Date,
  ) => Promise<boolean>;
  now: () => Date;
}

/** GET and POST /api/admin/internship-offers: the review queue. */
export function createOfferAdminHandlers(deps: OfferAdminDependencies) {
  const headers = "private, no-store";
  return {
    GET: async (request: Request): Promise<Response> => {
      if (!(await deps.isAdmin(request))) {
        return json({ error: "Unauthorized" }, 401, headers);
      }
      const requested = new URL(request.url).searchParams.get("status");
      const status =
        OFFER_STATUSES.find((candidate) => candidate === requested) ??
        "pending";
      try {
        return json(
          { ok: true, data: { status, offers: await deps.list(status) } },
          200,
          headers,
        );
      } catch {
        return json(
          { ok: false, error: "Could not read offers" },
          500,
          headers,
        );
      }
    },
    POST: async (request: Request): Promise<Response> => {
      if (!(await deps.isAdmin(request))) {
        return json({ error: "Unauthorized" }, 401, headers);
      }
      const read = await readJson(request);
      if ("error" in read) {
        return read.error;
      }
      const parsed = OfferDecisionSchema.safeParse(read.body);
      if (!parsed.success) {
        return json(
          { error: "Send an offer id and a decision." },
          400,
          headers,
        );
      }
      const status =
        parsed.data.decision === "approve" ? "approved" : "declined";
      try {
        const found = await deps.decide(parsed.data.id, status, deps.now());
        return found
          ? json(
              { ok: true, data: { id: parsed.data.id, status } },
              200,
              headers,
            )
          : json({ ok: false, error: "Offer not found" }, 404, headers);
      } catch {
        return json(
          { ok: false, error: "Could not save the decision" },
          500,
          headers,
        );
      }
    },
  };
}
