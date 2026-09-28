/** Private Firestore snapshot publisher. Verify all remote bytes before switching the head. */
import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { cert, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
async function main() {
  const directory = process.argv[2];
  if (!directory) throw new Error("Pass the private export directory.");
  const account = JSON.parse(
    Buffer.from(
      process.env.FIREBASE_SERVICE_ACCOUNT_BASE64,
      "base64",
    ).toString(),
  );
  initializeApp({ credential: cert(account) });
  const db = getFirestore();
  const manifest = JSON.parse(
    await readFile(join(directory, "manifest.json"), "utf8"),
  );
  const head = db.collection("communityCommonsConfig").doc("current");
  const previous = await head.get();
  const snapshot = db
    .collection("communityCommonsSnapshots")
    .doc(manifest.version);
  const existing = await snapshot.get();
  if (existing.exists && existing.get("status") !== "uploading")
    throw new Error("Snapshot already published; export a new version.");
  if (!existing.exists)
    await snapshot.create({
      status: "uploading",
      createdAt: manifest.createdAt,
    });
  const entries = Object.entries(manifest.files);
  let done = 0;
  async function worker() {
    while (entries.length) {
      const [name, expected] = entries.shift();
      const bytes = await readFile(join(directory, name));
      if (createHash("sha256").update(bytes).digest("hex") !== expected.sha256)
        throw new Error("Local hash mismatch: " + name);
      const count = Math.ceil(bytes.length / 600000);
      // Keep every document below Firestore's 1 MiB limit, including full raw archives.
      for (let start = 0; start < count; start += 10) {
        const batch = db.batch();
        for (let n = start; n < Math.min(start + 10, count); n++)
          batch.set(
            snapshot
              .collection("objects")
              .doc(`${name}.${String(n).padStart(4, "0")}`),
            { bytes: bytes.subarray(n * 600000, (n + 1) * 600000) },
          );
        await batch.commit();
      }
      expected.chunks = count;
      const refs = Array.from({ length: count }, (_, n) =>
        snapshot
          .collection("objects")
          .doc(`${name}.${String(n).padStart(4, "0")}`),
      );
      const documents = await db.getAll(...refs);
      const remote = Buffer.concat(documents.map((doc) => doc.get("bytes")));
      if (createHash("sha256").update(remote).digest("hex") !== expected.sha256)
        throw new Error("Remote hash mismatch: " + name);
      done++;
      if (done % 50 === 0)
        console.log(`Verified ${done}/${Object.keys(manifest.files).length}`);
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
  await snapshot.update({ status: "verified", manifest });
  await db.runTransaction(async (tx) => {
    const current = await tx.get(head);
    if (current.updateTime?.toMillis() !== previous.updateTime?.toMillis())
      throw new Error(
        "Another publisher changed the snapshot; refusing to overwrite it.",
      );
    tx.set(head, { version: manifest.version });
  });
  const receipt = {
    project: account.project_id,
    version: manifest.version,
    verifiedFiles: done,
    counts: manifest.counts,
    publishedAt: new Date().toISOString(),
  };
  await writeFile(
    join(directory, "publish-receipt.json"),
    JSON.stringify(receipt, null, 2),
  );
  console.log(JSON.stringify(receipt));
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
