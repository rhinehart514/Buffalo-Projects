import { createHash } from "node:crypto";

import { z } from "zod";

import { verifyNetworkSubject } from "@/lib/networkAuth";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { adminDb } from "@/services/firebaseAdmin";

const registration = z
  .object({
    name: z.string().trim().min(1).max(160),
    address: z.string().trim().min(5).max(400),
    description: z.string().trim().min(10).max(2000),
  })
  .strict();

export function createSpaceRegistrationHandler(
  limit: typeof enforceApiRateLimit = enforceApiRateLimit,
) {
return async function POST(request: Request) {
  const rateLimit = await limit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }
  const subject = await verifyNetworkSubject(request);
  if (!subject) {
    return Response.json(
      { error: "Sign in to register your space." },
      { status: 401 },
    );
  }
  if (!subject.email || !subject.emailVerified) {
    return Response.json(
      { error: "Verify your email before registering a space." },
      { status: 403, headers: { "Cache-Control": "private, no-store" } },
    );
  }
  const body = await request.text();
  if (body.length > 12000) {
    return Response.json(
      { error: "Registration is too long." },
      { status: 413 },
    );
  }
  let parsed;
  try {
    parsed = registration.safeParse(JSON.parse(body));
  } catch {
    return Response.json(
      { error: "Enter your space details." },
      { status: 400 },
    );
  }
  if (!parsed.success) {
    return Response.json(
      {
        error:
          "Enter a space name, address, and a description of at least 10 characters.",
      },
      { status: 400 },
    );
  }
  const data = parsed.data;
  const id = createHash("sha256")
    .update(
      JSON.stringify([
        subject.uid,
        data.name.toLowerCase(),
        data.address.toLowerCase(),
      ]),
    )
    .digest("hex");
  try {
    const reference = adminDb.collection("spaceRegistrations").doc(id);
    await adminDb.runTransaction(async (transaction) => {
      const existing = await transaction.get(reference);
      if (!existing.exists) {
        transaction.create(reference, {
          ...data,
          subjectId: subject.uid,
          contactEmail: subject.email,
          status: "received",
          createdAt: new Date().toISOString(),
        });
      }
    });
    return Response.json(
      { id, status: "received" },
      { status: 201, headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return Response.json(
      { error: "Your registration could not be saved. Please try again." },
      { status: 503 },
    );
  }
}
}
