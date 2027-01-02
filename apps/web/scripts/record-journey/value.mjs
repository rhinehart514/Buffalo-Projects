// Does the record deliver what it says, end to end? A person keeps a
// project, their agent records on it with its own key, retired kinds and
// brief ops are refused with what to do instead, and a teammate's agent
// catches up from the changes feed. API only. Same server as clicks.mjs.
const BASE = process.env["RECORD_JOURNEY_URL"] ?? "http://localhost:3000";
const stamp = Date.now().toString(36);
const results = [];
const made = [];

async function signIn() {
  const response = await fetch(
    `http://${process.env["FIREBASE_AUTH_EMULATOR_HOST"] ?? "127.0.0.1:9099"}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "dev@buffaloprojects.test",
        password: "BuffaloDev1",
        returnSecureToken: true,
      }),
    },
  );
  return (await response.json()).idToken;
}
const me = await signIn();
async function api(method, path, token = me, body, extra = {}) {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      ...extra,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, data: text ? JSON.parse(text) : null };
}
async function step(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
  } catch (error) {
    results.push({
      name,
      ok: false,
      note: String(error.message).split("\n")[0].slice(0, 240),
    });
  }
}
function expectEqual(actual, expected, what) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(
      `${what}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
    );
  }
}

// Setup, as a person and their new agent would.
const created = await api("POST", "/api/projects", me, {
  name: `Value ${stamp}`,
  line: "Checked end to end",
});
const project = created.data.project;
made.push(project.id);
const minted = await api("POST", "/api/agent-keys", me, {
  label: `runner-${stamp}`,
  scopes: ["read", "record"],
});
const runner = minted.data.token;

let cursor = "";
await step(
  "catch up: an agent's first read gives a changes cursor",
  async () => {
    const start = await api(
      "GET",
      `/api/projects/${project.id}/changes`,
      runner,
    );
    expectEqual(start.status, 200, "changes");
    cursor = start.data.changesCursor;
    if (!cursor) throw new Error("no changesCursor");
  },
);

await step("record: the agent records a note, attributed to it", async () => {
  const wrote = await api(
    "POST",
    `/api/projects/${project.id}/events`,
    runner,
    {
      events: [
        { clientId: `note-${stamp}`, kind: "note", title: "Checked headers" },
      ],
    },
  );
  expectEqual(wrote.status, 200, "note");
});

await step(
  "rules: retired kinds are refused with what to record instead",
  async () => {
    for (const kind of ["task", "question", "finding", "request", "next"]) {
      const refused = await api(
        "POST",
        `/api/projects/${project.id}/events`,
        runner,
        {
          events: [{ clientId: `${kind}-${stamp}`, kind, title: `A ${kind}` }],
        },
      );
      if (refused.status < 400 || !/note/u.test(JSON.stringify(refused.data)))
        throw new Error(
          `${kind}: ${refused.status} ${JSON.stringify(refused.data).slice(0, 160)}`,
        );
    }
  },
);

await step(
  "brief: notes read without a version or boundaries, and only a person writes",
  async () => {
    const md = await fetch(
      `${BASE}/api/projects/${project.id}/brief?format=md`,
      { headers: { authorization: `Bearer ${runner}` } },
    );
    expectEqual(md.status, 200, "brief");
    if (md.headers.get("x-buffalo-brief") !== null)
      throw new Error("the brief still sends a version header");
    if (/What you may touch|Ask first/u.test(await md.text()))
      throw new Error("the brief still lists boundaries");
    const agentWrite = await api(
      "POST",
      `/api/projects/${project.id}/brief`,
      runner,
      {
        op: "write",
        section: "problem",
        text: "An agent writing notes",
        expectedVersion: 1,
      },
    );
    expectEqual(agentWrite.status, 403, "agent write");
    const propose = await api(
      "POST",
      `/api/projects/${project.id}/brief`,
      runner,
      { op: "propose", section: "problem", text: "A proposal" },
    );
    if (propose.status < 400) throw new Error("propose was accepted");
    const personWrite = await api(
      "POST",
      `/api/projects/${project.id}/brief`,
      me,
      {
        op: "write",
        section: "problem",
        text: "Kilns crack",
        expectedVersion: 1,
      },
    );
    expectEqual(personWrite.status, 200, "person write");
  },
);

await step(
  "catch up: the changes feed returns the note and nothing retired",
  async () => {
    const changes = await api(
      "GET",
      `/api/projects/${project.id}/changes?since=${encodeURIComponent(cursor)}`,
      runner,
    );
    expectEqual(changes.status, 200, "changes");
    const kinds = changes.data.changes.map((change) => change.kind);
    if (!kinds.includes("note")) throw new Error(`no note in ${kinds}`);
    const stale = kinds.filter((kind) =>
      ["loop", "task", "question", "finding", "request", "next"].includes(kind),
    );
    if (stale.length) throw new Error(`retired kinds came back: ${stale}`);
  },
);

// Tidy: the agent goes, the project is archived.
await api("DELETE", `/api/agent-keys?id=${minted.data.key.id}`);
for (const id of made) {
  const brief = await api("GET", `/api/projects/${id}`);
  await api("PATCH", `/api/projects/${id}`, me, {
    expectedRevision: brief.data.project.revision,
    status: "archived",
  });
}

console.log(
  `\nvalue: ${results.filter((r) => r.ok).length}/${results.length}\n`,
);
for (const r of results)
  console.log(
    `${r.ok ? "PASS" : "FAIL"}  ${r.name}${r.note ? `\n      ${r.note}` : ""}`,
  );
process.exitCode = results.every((r) => r.ok) ? 0 : 1;
