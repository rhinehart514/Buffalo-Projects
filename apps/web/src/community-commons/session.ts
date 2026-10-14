import "server-only";
import {
  createHash,
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";

import type { Firestore } from "firebase-admin/firestore";
import { cookies } from "next/headers";
import { z } from "zod";

import { adminDb } from "@/services/firebaseAdmin";
export const COOKIE = "bp-commons-session";
export const SESSION_SECONDS = 8 * 60 * 60;
/** Password attempts per client (IP, IPv6 /64) per 15 minutes. */
const ATTEMPTS_PER_CLIENT = 5;
const configSchema = z.object({
  salt: z.string(),
  passwordHash: z.string().regex(/^[a-f0-9]{128}$/),
  sessionSecret: z.string().min(64),
});
type Config = z.infer<typeof configSchema>;
function sign(payload: string, secret: string) {
  return createHmac("sha256", secret).update(payload).digest("hex");
}
async function sessionCookie() {
  return (await cookies()).get(COOKIE)?.value;
}

export type CommonsAccess = ReturnType<typeof createCommonsAccess>;

/** The password gate, its signed session cookie, and the shared attempt limit. */
export function createCommonsAccess(
  database: Firestore = adminDb,
  readCookie: () => Promise<string | undefined> = sessionCookie,
) {
  let cached: { expires: number; value: Config } | undefined;
  async function config(): Promise<Config> {
    if (cached && cached.expires > Date.now()) {
      return cached.value;
    }
    const doc = await database
      .collection("communityCommonsConfig")
      .doc("datatest")
      .get();
    const parsed = configSchema.safeParse(doc.data());
    if (!parsed.success) {
      throw new Error("Data test access is not configured");
    }
    cached = { expires: Date.now() + 60_000, value: parsed.data };
    return parsed.data;
  }
  async function authorized() {
    const token = await readCookie();
    if (!token || !/^\d{10}\.[a-f0-9]{32}\.[a-f0-9]{64}$/.test(token)) {
      return false;
    }
    const [expires, nonce, signature] = token.split(".");
    const remaining = Number(expires) - Math.floor(Date.now() / 1000);
    if (remaining <= 0 || remaining > SESSION_SECONDS) {
      return false;
    }
    const cfg = await config();
    return timingSafeEqual(
      Buffer.from(signature!, "hex"),
      Buffer.from(sign(`${expires}.${nonce}`, cfg.sessionSecret), "hex"),
    );
  }
  return {
    authorized,
    /** The caller's session token, once `authorized()` has accepted it. */
    session: readCookie,
    async verifyPassword(password: string) {
      const cfg = await config();
      return timingSafeEqual(
        scryptSync(password, cfg.salt, 64),
        Buffer.from(cfg.passwordHash, "hex"),
      );
    },
    async issueSession() {
      const cfg = await config();
      const payload = `${Math.floor(Date.now() / 1000) + SESSION_SECONDS}.${randomBytes(16).toString("hex")}`;
      return `${payload}.${sign(payload, cfg.sessionSecret)}`;
    },
    /**
     * Shared, durable per-client limit that fails closed; never an in-memory
     * limit on serverless. There is deliberately no site-wide bucket: one was
     * small enough that a stranger could lock every invitee out.
     */
    async allowAttempt(client: string) {
      const window = Math.floor(Date.now() / (15 * 60 * 1000));
      const hash = createHash("sha256").update(client).digest("hex");
      const ref = database.collection("communityCommonsAccessLimits").doc(hash);
      return database.runTransaction(async (tx) => {
        const doc = await tx.get(ref);
        const count =
          doc.get("window") === window ? Number(doc.get("count") ?? 0) : 0;
        if (count >= ATTEMPTS_PER_CLIENT) {
          return false;
        }
        tx.set(ref, {
          window,
          count: count + 1,
          expiresAt: new Date((window + 2) * 15 * 60 * 1000),
        });
        return true;
      });
    },
  };
}
