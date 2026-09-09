import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { cert } from "firebase-admin/app";

// The app service account can deploy rules and inspect indexes without the
// Service Usage / index administration permissions required by firebase-tools.
const root = new URL("../../../", import.meta.url);
const read = (name) => fs.readFile(new URL(name, root), "utf8");
const project = process.env.FIREBASE_PROJECT_ID;
const encoded = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64;
if (!project || !encoded)
  throw new Error("Firebase deployment credentials are required");
const account = JSON.parse(Buffer.from(encoded, "base64").toString("utf8"));
if (account.project_id !== project)
  throw new Error("Firebase credential project mismatch");
const { access_token: token } = await cert(account).getAccessToken();
async function request(url, method = "GET", body) {
  const response = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok)
    throw new Error(
      `Firebase ${method} failed (${response.status}) at ${new URL(url).pathname}`,
    );
  return response.json();
}

const required = JSON.parse(await read("firestore.indexes.json")).indexes;
const { indexes = [] } = await request(
  `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/collectionGroups/-/indexes`,
);
const fields = (value) =>
  JSON.stringify(value.filter((field) => field.fieldPath !== "__name__"));
for (const index of required) {
  const deployed = indexes.find(
    (candidate) =>
      candidate.name.includes(`/collectionGroups/${index.collectionGroup}/`) &&
      candidate.queryScope === index.queryScope &&
      fields(candidate.fields) === fields(index.fields),
  );
  if (deployed?.state !== "READY")
    throw new Error(
      `Owner must create/wait for ${index.collectionGroup} index: ${fields(index.fields)} (${deployed?.state ?? "missing"})`,
    );
}
console.log(
  `Verified ${required.length} required production indexes are READY`,
);

const api = "https://firebaserules.googleapis.com/v1/";
const { releases = [] } = await request(`${api}projects/${project}/releases`);
for (const [suffix, file] of [
  ["cloud.firestore", "firestore.rules"],
  [`firebase.storage/${project}.firebasestorage.app`, "storage.rules"],
]) {
  const release = releases.find(
    (value) => value.name === `projects/${project}/releases/${suffix}`,
  );
  if (!release) throw new Error(`Missing Firebase rules release: ${suffix}`);
  const content = await read(file);
  const current = await request(`${api}${release.rulesetName}`);
  if (
    current.source?.files?.length === 1 &&
    current.source.files[0].content === content
  ) {
    console.log(`${file}: deployed source already matches`);
    continue;
  }
  if (process.argv.includes("--check"))
    throw new Error(
      `${file}: deployed source differs from ${fileURLToPath(new URL(file, root))}`,
    );
  const ruleset = await request(`${api}projects/${project}/rulesets`, "POST", {
    source: { files: [{ name: file, content }] },
  });
  const updated = await request(`${api}${release.name}`, "PATCH", {
    release: { name: release.name, rulesetName: ruleset.name },
    updateMask: "rulesetName",
  });
  if (updated.rulesetName !== ruleset.name)
    throw new Error(`Rules release verification failed for ${file}`);
  console.log(`${file}: deployed and verified`);
}
