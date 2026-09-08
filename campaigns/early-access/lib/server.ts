import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";
export function getAdminDb() {
  if (!getApps().length) {
    const encoded = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64;
    if (!encoded) throw new Error("Contact storage unavailable");
    initializeApp({
      credential: cert(
        JSON.parse(Buffer.from(encoded, "base64").toString("utf8")),
      ),
    });
  }
  return getFirestore();
}
let limiter: Ratelimit | undefined;
export async function enforce(_class: string, identifier: string) {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token)
    return Response.json({ error: "Please try again later." }, { status: 503 });
  limiter ??= new Ratelimit({
    redis: new Redis({ url, token }),
    limiter: Ratelimit.slidingWindow(20, "1 h"),
    prefix: "bp:standalone-early-access",
  });
  const result = await limiter.limit(identifier);
  if (!result.success)
    return Response.json(
      { error: "Too many requests. Please try again later." },
      {
        status: 429,
        headers: {
          "Retry-After": String(
            Math.max(1, Math.ceil((result.reset - Date.now()) / 1000)),
          ),
        },
      },
    );
  return null;
}
export function ipIdentifier(request: Request) {
  return process.env.VERCEL === "1"
    ? request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
        "anonymous"
    : "local";
}
