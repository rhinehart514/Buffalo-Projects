import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
if (process.env.FIRESTORE_EMULATOR_HOST !== "127.0.0.1:8280")
  throw new Error("Emulator only");
const app = initializeApp({ projectId: "demo-buffalo" }, "e2ee-verify");
const db = getFirestore(app);
const base = db
  .collection("builders")
  .doc("e2ee-local-audit")
  .collection("encryptedSync")
  .doc("v1");
const snap = await base.collection("projects").get();
const serialized = JSON.stringify(snap.docs.map((x) => x.data()));
if (
  snap.size !== 1 ||
  /Only my devices|E2EE audit project|private-audit-link|bp1_/.test(serialized)
)
  throw new Error("Persistence failed privacy check");
const auth = await fetch(
  "http://127.0.0.1:9098/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-api-key",
  {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "e2ee-audit@example.test",
      password: "LocalE2eeAudit123!",
      returnSecureToken: true,
    }),
  },
);
const { idToken } = (await auth.json()) as { idToken?: string };
if (!idToken) throw new Error("Emulator auth failed");
const headers = {
  Authorization: `Bearer ${idToken}`,
  "Content-Type": "application/json",
};
const response = await fetch(
  "http://127.0.0.1:3002/api/builder/encrypted-projects",
  { headers },
);
if (response.status !== 200) throw new Error("Authenticated sync read failed");
const payload = (await response.json()) as { records: unknown[] };
const stale = await fetch(
  "http://127.0.0.1:3002/api/builder/encrypted-projects",
  { method: "PUT", headers, body: JSON.stringify(payload.records[0]) },
);
if (stale.status !== 409) throw new Error("Stale write was not rejected");
const rejected = await fetch(
  "http://127.0.0.1:3002/api/builder/encrypted-projects",
  {
    method: "PUT",
    headers,
    body: JSON.stringify({
      ...(payload.records[0] as object),
      title: "Unencrypted",
    }),
  },
);
if (rejected.status !== 400) throw new Error("Plaintext was not rejected");
console.log(
  JSON.stringify({
    encryptedRecords: snap.size,
    plaintextInStorage: false,
    authenticatedRead: response.status,
    staleWrite: stale.status,
    plaintextWrite: rejected.status,
  }),
);
process.exit(0);
