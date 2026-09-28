import "server-only";
import {
  createHash,
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";

import { cookies } from "next/headers";

import { adminDb } from "@/services/firebaseAdmin";
export const COOKIE = "bp-commons-session";
export const SESSION_SECONDS = 8 * 60 * 60;
interface Config {
  salt: string;
  passwordHash: string;
  sessionSecret: string;
}
let cached: { expires: number; value: Config } | undefined;
async function config(): Promise<Config> {
  if (cached && cached.expires > Date.now()) {
    return cached.value;
  }
  const doc = await adminDb
    .collection("communityCommonsConfig")
    .doc("datatest")
    .get();
  const value = doc.data() as Config | undefined;
  if (
    !value ||
    !/^[a-f0-9]{128}$/.test(value.passwordHash) ||
    value.sessionSecret.length < 64
  ) {
    throw new Error("Data test access is not configured");
  }
  cached = { expires: Date.now() + 60_000, value };
  return value;
}
function sign(payload: string, secret: string) {
  return createHmac("sha256", secret).update(payload).digest("hex");
}
export async function verifyPassword(password: string) {
  const cfg = await config();
  return timingSafeEqual(
    scryptSync(password, cfg.salt, 64),
    Buffer.from(cfg.passwordHash, "hex"),
  );
}
export async function issueSession() {
  const cfg = await config();
  const payload = `${Math.floor(Date.now() / 1000) + SESSION_SECONDS}.${randomBytes(16).toString("hex")}`;
  return `${payload}.${sign(payload, cfg.sessionSecret)}`;
}
export async function authorized() {
  const token = (await cookies()).get(COOKIE)?.value;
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
/** Shared, durable limits fail closed; never an in-memory limit on serverless. */
export async function allowAttempt(ip: string) {
  const window = Math.floor(Date.now() / (15 * 60 * 1000));
  const hash = createHash("sha256").update(ip).digest("hex");
  const collection = adminDb.collection("communityCommonsAccessLimits");
  const refs = [collection.doc(hash), collection.doc("global")];
  return adminDb.runTransaction(async (tx) => {
    const docs = await tx.getAll(...refs);
    const counts = docs.map((doc) =>
      doc.data()?.["window"] === window
        ? Number(doc.data()?.["count"] ?? 0)
        : 0,
    );
    if (counts[0]! >= 5 || counts[1]! >= 30) {
      return false;
    }
    refs.forEach((ref, i) =>
      tx.set(ref, {
        window,
        count: counts[i]! + 1,
        expiresAt: new Date((window + 2) * 15 * 60 * 1000),
      }),
    );
    return true;
  });
}
