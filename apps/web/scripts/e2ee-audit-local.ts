import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import {
  createVault,
  importRecoveryKey,
} from "../src/projects/encryption/keys";
if (
  process.env.FIRESTORE_EMULATOR_HOST !== "127.0.0.1:8280" ||
  process.env.FIREBASE_AUTH_EMULATOR_HOST !== "127.0.0.1:9098"
)
  throw new Error("Emulators only");
const app = initializeApp({ projectId: "demo-buffalo" }, "e2ee-audit");
const uid = "e2ee-local-audit";
await getAuth(app)
  .getUser(uid)
  .catch(() =>
    getAuth(app).createUser({
      uid,
      email: "e2ee-audit@example.test",
      password: "LocalE2eeAudit123!",
      emailVerified: true,
    }),
  );
await getFirestore(app).collection("builders").doc(uid).set(
  {
    uid,
    handle: "e2ee-local-audit",
    displayName: "Encryption audit",
    name: "Encryption audit",
    mode: "solo",
    createdAt: new Date(),
  },
  { merge: true },
);
const fixtureRecovery = "bp1_" + Buffer.alloc(32, 42).toString("base64url");
const vault = await createVault(await importRecoveryKey(fixtureRecovery), uid);
await getFirestore(app)
  .collection("builders")
  .doc(uid)
  .collection("encryptedSync")
  .doc("v1")
  .set({ vault, count: 0 });
console.log(
  "Created isolated local encryption audit account. Public fixture password: LocalE2eeAudit123!",
);
