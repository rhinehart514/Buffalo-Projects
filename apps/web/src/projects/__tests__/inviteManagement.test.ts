import { createHash } from "node:crypto";

import type { DocumentData } from "firebase-admin/firestore";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Just enough of the Admin SDK for the invite service, Project repository,
// and routes to run unchanged: paths, equality/array-contains queries,
// ordering, transactions, and the FieldValue transforms they write.

const { store, fake, fieldValue, auth, sendEmail } = vi.hoisted(() => {
  class Transform {
    constructor(
      readonly op: "serverTimestamp" | "arrayUnion" | "arrayRemove" | "delete",
      readonly values: readonly DocumentData[string][] = [],
    ) {}
  }

  const docs = new Map<string, DocumentData>();
  let autoId = 0;

  const fieldValue = {
    serverTimestamp: () => new Transform("serverTimestamp"),
    arrayUnion: (...values: DocumentData[string][]) =>
      new Transform("arrayUnion", values),
    arrayRemove: (...values: DocumentData[string][]) =>
      new Transform("arrayRemove", values),
    delete: () => new Transform("delete"),
  };

  function apply(current: DocumentData, patch: DocumentData): DocumentData {
    const next = { ...current };
    for (const [key, value] of Object.entries(patch)) {
      const existing: DocumentData[string][] = Array.isArray(next[key])
        ? next[key]
        : [];
      if (!(value instanceof Transform)) {
        next[key] = value;
      } else if (value.op === "serverTimestamp") {
        next[key] = new Date();
      } else if (value.op === "arrayUnion") {
        next[key] = [
          ...existing,
          ...value.values.filter((v) => !existing.includes(v)),
        ];
      } else if (value.op === "arrayRemove") {
        next[key] = existing.filter((v) => !value.values.includes(v));
      } else {
        delete next[key];
      }
    }
    return next;
  }

  function snapshot(path: string) {
    const segments = path.split("/");
    const data = docs.get(path);
    return {
      id: segments[segments.length - 1] ?? "",
      exists: data !== undefined,
      data: () => data,
      get: (field: string) => data?.[field],
      ref: docRef(path),
    };
  }

  function docRef(path: string): DocumentData {
    const segments = path.split("/");
    return {
      id: segments[segments.length - 1],
      path,
      get: async () => snapshot(path),
      collection: (name: string) => collectionRef(`${path}/${name}`),
      parent: {
        id: segments[segments.length - 2],
        parent:
          segments.length > 2 ? { id: segments[segments.length - 3] } : null,
      },
    };
  }

  interface Filter {
    field: string;
    op: string;
    value: DocumentData[string];
  }

  function matches(data: DocumentData, filters: Filter[]) {
    return filters.every(({ field, op, value }) =>
      op === "array-contains"
        ? Array.isArray(data[field]) && data[field].includes(value)
        : data[field] === value,
    );
  }

  function query(
    select: (path: string) => boolean,
    filters: Filter[] = [],
    order: { field: string; dir: string } | null = null,
    max = Infinity,
  ): DocumentData {
    return {
      where: (field: string, op: string, value: DocumentData[string]) =>
        query(select, [...filters, { field, op, value }], order, max),
      orderBy: (field: string, dir = "asc") =>
        query(select, filters, { field, dir }, max),
      limit: (n: number) => query(select, filters, order, n),
      get: async () => {
        let found = [...docs.entries()]
          .filter(([path, data]) => select(path) && matches(data, filters))
          .map(([path]) => snapshot(path));
        if (order) {
          found.sort((a, b) => {
            const av = a.get(order.field).getTime();
            const bv = b.get(order.field).getTime();
            return order.dir === "desc" ? bv - av : av - bv;
          });
        }
        found = found.slice(0, max);
        return { empty: found.length === 0, size: found.length, docs: found };
      },
    };
  }

  function collectionRef(path: string): DocumentData {
    const depth = path.split("/").length + 1;
    return {
      ...query(
        (docPath) =>
          docPath.startsWith(`${path}/`) && docPath.split("/").length === depth,
      ),
      doc: (id?: string) => docRef(`${path}/${id ?? `auto-${++autoId}`}`),
    };
  }

  const fake = {
    collection: (name: string) => collectionRef(name),
    collectionGroup: (name: string) =>
      query((docPath) => {
        const segments = docPath.split("/");
        return segments.length >= 2 && segments[segments.length - 2] === name;
      }),
    runTransaction: async <T>(callback: (tx: DocumentData) => Promise<T>) => {
      const writes: (() => void)[] = [];
      const tx = {
        get: async (ref: DocumentData) => ref.get(),
        set: (ref: DocumentData, data: DocumentData) =>
          writes.push(() => docs.set(ref.path, apply({}, data))),
        update: (ref: DocumentData, data: DocumentData) =>
          writes.push(() =>
            docs.set(ref.path, apply(docs.get(ref.path) ?? {}, data)),
          ),
      };
      const result = await callback(tx);
      writes.forEach((write) => write());
      return result;
    },
  };

  const auth = { uid: "", email: "", verified: true };
  const sendEmail = vi.fn(async () => "sent");

  return { store: docs, fake, fieldValue, auth, sendEmail };
});

// oxlint-disable-next-line anti-slop/no-module-mocking -- SAFETY: FieldValue transforms are replaced by sentinels the in-memory store applies.
vi.mock("firebase-admin/firestore", () => ({ FieldValue: fieldValue }));
// oxlint-disable-next-line anti-slop/no-module-mocking -- SAFETY: Firestore Admin is swapped for an in-memory store so the real service and routes run end-to-end.
vi.mock("@/services/firebaseAdmin", () => ({ adminDb: fake }));
// oxlint-disable-next-line anti-slop/no-module-mocking -- SAFETY: Firebase ID-token verification is an external identity boundary; the stub honors requireBuilder against the store.
vi.mock("@/builders/requestAuth", () => ({
  verifyBuilderSubject: async (
    request: Request,
    options?: { requireBuilder?: boolean },
  ) => {
    // Like a real ID-token check, an agent key is not a session.
    if (request.headers.get("authorization")?.startsWith("Bearer bp_")) {
      return null;
    }
    if (!auth.uid) {
      return null;
    }
    if (options?.requireBuilder && !store.has(`builders/${auth.uid}`)) {
      return null;
    }
    return {
      uid: auth.uid,
      email: auth.email || null,
      emailVerified: auth.verified,
      isAdmin: false,
    };
  },
}));
// oxlint-disable-next-line anti-slop/no-module-mocking -- SAFETY: the distributed limiter is a network boundary; limits are covered in rateLimit.test.ts.
vi.mock("@/lib/http/rateLimit", () => ({ enforce: async () => null }));
// oxlint-disable-next-line anti-slop/no-module-mocking -- SAFETY: SMTP is an external delivery boundary; the spy records the message the route would send.
vi.mock("@/projects/inviteEmail", () => ({
  sendProjectInviteEmail: sendEmail,
}));

import { DELETE as removeCollaboratorRoute } from "../../../app/api/builder/projects/[projectId]/collaborators/route";
import {
  DELETE as revokeRoute,
  GET as listRoute,
  POST as createRoute,
} from "../../../app/api/builder/projects/[projectId]/invites/route";
import { POST as respondToInvite } from "../../../app/api/invites/[token]/route";

import {
  acceptInvite,
  createInvite,
  getInviteByToken,
  hashInviteToken,
  listInvites,
  listProjectMembers,
  ProjectInviteError,
  removeCollaborator,
  revokeInvite,
} from "@/projects/invites";

const OWNER = "owner-1";
const CO_OWNER = "co-1";
const COLLAB = "collab-1";
const STRANGER = "stranger-1";
const NEWCOMER = "new-1";
const AGENT_KEY = "bp_agent";
const NEWCOMER_EMAIL = "nia@example.com";
const PROJECT = "project-1";
const PROJECT_PATH = `builders/${OWNER}/projects/${PROJECT}`;

function seed() {
  store.clear();
  for (const [uid, name, privacy] of [
    [OWNER, "Olive Owner", "public"],
    [CO_OWNER, "Cole Co", "private"],
    [COLLAB, "Cara Collab", "public"],
    [STRANGER, "Sam Stranger", "public"],
    [NEWCOMER, "Nia New", "public"],
  ] as const) {
    store.set(`builders/${uid}`, {
      name,
      handle: name.split(" ")[0]!.toLowerCase(),
      privacy,
    });
  }
  store.set(`builders/${OWNER}`, {
    ...store.get(`builders/${OWNER}`),
    apiKeyHash: createHash("sha256").update(AGENT_KEY).digest("hex"),
    apiKeyExpiresAt: "2099-01-01T00:00:00.000Z",
  });
  store.set(PROJECT_PATH, {
    title: "Shared Project",
    description: "Built together.",
    privacy: "private",
    createdAt: new Date("2026-10-01T00:00:00Z"),
    lastActiveAt: new Date("2026-10-01T00:00:00Z"),
    coOwnerIds: [CO_OWNER],
    collaborators: [
      {
        builderId: COLLAB,
        role: "developer",
        joinedAt: new Date("2026-10-02T00:00:00Z"),
        invitedBy: OWNER,
      },
    ],
    collaboratorIds: [COLLAB],
  });
}

function project() {
  return store.get(PROJECT_PATH)!;
}

function create(
  actorUid: string,
  kind: "collaborator" | "co_owner" = "collaborator",
) {
  return createInvite({
    storageOwnerId: OWNER,
    projectId: PROJECT,
    actorUid,
    kind,
    role: null,
    email: kind === "co_owner" ? NEWCOMER_EMAIL : null,
  });
}

const routeParams = { params: Promise.resolve({ projectId: PROJECT }) };
const tokenParams = (token: string) => ({ params: Promise.resolve({ token }) });

function jsonRequest(
  url: string,
  method: string,
  body: DocumentData | null = null,
) {
  return new Request(`https://buffaloprojects.com${url}`, {
    method,
    headers: { "content-type": "application/json" },
    body: body === null ? null : JSON.stringify(body),
  });
}

async function readJson(response: Response): Promise<DocumentData> {
  return response.json();
}

beforeEach(() => {
  seed();
  auth.uid = "";
  auth.email = "";
  auth.verified = true;
  sendEmail.mockClear();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("createInvite", () => {
  it("lets the owner and a co-owner create invites", async () => {
    await expect(create(OWNER)).resolves.toMatchObject({
      invite: { kind: "collaborator" },
    });
    await expect(create(CO_OWNER, "co_owner")).resolves.toMatchObject({
      invite: { kind: "co_owner" },
    });
  });

  it("rejects collaborators and strangers", async () => {
    await expect(create(COLLAB)).rejects.toMatchObject({ status: 403 });
    await expect(create(STRANGER)).rejects.toBeInstanceOf(ProjectInviteError);
  });

  it("stores only a digest of the token with a 14-day expiry", async () => {
    const { token, invite } = await create(OWNER);
    const stored = store.get(`project_invites/${invite.id}`)!;
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(stored["inviteToken"]).toBeUndefined();
    expect(stored["inviteTokenHash"]).toBe(hashInviteToken(token));
    expect(JSON.stringify(stored)).not.toContain(token);
    const days =
      (Date.parse(invite.expiresAt) - Date.parse(invite.createdAt)) /
      86_400_000;
    expect(days).toBe(14);
    await expect(getInviteByToken(token)).resolves.toMatchObject({
      id: invite.id,
      status: "pending",
    });
  });
});

describe("create → accept", () => {
  it("collaborator invites grant collaborators + collaboratorIds only", async () => {
    const { token } = await create(OWNER);
    const invite = (await getInviteByToken(token))!;
    await expect(
      acceptInvite(invite.id, NEWCOMER, OWNER, NEWCOMER_EMAIL),
    ).resolves.toEqual({
      success: true,
    });
    const after = project();
    expect(after["collaboratorIds"]).toContain(NEWCOMER);
    expect(after["collaborators"]).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ builderId: NEWCOMER, invitedBy: OWNER }),
      ]),
    );
    expect(after["coOwnerIds"]).not.toContain(NEWCOMER);
    await expect(getInviteByToken(token)).resolves.toMatchObject({
      status: "accepted",
    });
    // Single use.
    await expect(
      acceptInvite(invite.id, STRANGER, OWNER, NEWCOMER_EMAIL),
    ).resolves.toEqual({
      success: false,
      error: "Invite already accepted",
    });
  });

  it("co-owner invites grant coOwnerIds, hidden from the page by default", async () => {
    const { token } = await create(CO_OWNER, "co_owner");
    const invite = (await getInviteByToken(token))!;
    await expect(
      acceptInvite(invite.id, NEWCOMER, OWNER, NEWCOMER_EMAIL),
    ).resolves.toEqual({
      success: true,
    });
    const after = project();
    expect(after["coOwnerIds"]).toContain(NEWCOMER);
    expect(after["ownerPageHidden"]).toContain(NEWCOMER);
    expect(after["collaboratorIds"]).not.toContain(NEWCOMER);
  });

  it("upgrades a collaborator who accepts a co-owner invite", async () => {
    const { invite } = await create(OWNER, "co_owner");
    await expect(
      acceptInvite(invite.id, COLLAB, OWNER, NEWCOMER_EMAIL),
    ).resolves.toEqual({
      success: true,
    });
    const after = project();
    expect(after["coOwnerIds"]).toContain(COLLAB);
    expect(after["collaboratorIds"]).not.toContain(COLLAB);
    expect(after["collaborators"]).toEqual([]);
  });

  it("rejects already-members", async () => {
    const a = await create(OWNER);
    await expect(
      acceptInvite(a.invite.id, COLLAB, OWNER, NEWCOMER_EMAIL),
    ).resolves.toMatchObject({
      success: false,
      error: "Already a collaborator on this project",
    });
    const b = await create(OWNER);
    await expect(
      acceptInvite(b.invite.id, CO_OWNER, OWNER, NEWCOMER_EMAIL),
    ).resolves.toMatchObject({
      success: false,
      error: "Already a co-owner of this project",
    });
    const c = await create(OWNER, "co_owner");
    await expect(
      acceptInvite(c.invite.id, CO_OWNER, OWNER, NEWCOMER_EMAIL),
    ).resolves.toMatchObject({
      success: false,
    });
    const d = await create(OWNER);
    await expect(
      acceptInvite(d.invite.id, OWNER, OWNER, NEWCOMER_EMAIL),
    ).resolves.toMatchObject({
      success: false,
      error: "Cannot join your own project",
    });
  });
});

describe("co-owner invites are bound to the invitee email", () => {
  it("requires an email to create one, but not for a collaborator", async () => {
    await expect(
      createInvite({
        storageOwnerId: OWNER,
        projectId: PROJECT,
        actorUid: OWNER,
        kind: "co_owner",
        role: null,
        email: "  ",
      }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(create(OWNER)).resolves.toMatchObject({
      invite: { kind: "collaborator", inviteeEmail: null },
    });
  });

  it("refuses a forwarded link at the accept route and leaves it usable", async () => {
    const { invite, token } = await create(OWNER, "co_owner");
    const accept = () =>
      respondToInvite(
        jsonRequest(`/api/invites/${token}`, "POST", { action: "accept" }),
        tokenParams(token),
      );

    auth.uid = STRANGER;
    auth.email = "sam@example.com";
    const refused = await accept();
    expect(refused.status).toBe(403);
    await expect(refused.json()).resolves.toMatchObject({
      code: "invite_email_mismatch",
    });
    expect(project()["coOwnerIds"]).not.toContain(STRANGER);

    auth.email = "nia@example.com";
    auth.verified = false;
    expect((await accept()).status).toBe(403);

    auth.uid = NEWCOMER;
    auth.email = "NIA@example.com";
    auth.verified = true;
    expect((await accept()).status).toBe(200);
    expect(project()["coOwnerIds"]).toContain(NEWCOMER);
    expect(store.get(`project_invites/${invite.id}`)!["status"]).toBe(
      "accepted",
    );
  });

  it("lets anyone signed in accept a collaborator link", async () => {
    const { token } = await create(OWNER);
    auth.uid = STRANGER;
    auth.email = "sam@example.com";
    const response = await respondToInvite(
      jsonRequest(`/api/invites/${token}`, "POST", { action: "accept" }),
      tokenParams(token),
    );
    expect(response.status).toBe(200);
    expect(project()["collaboratorIds"]).toContain(STRANGER);
  });
});

describe("revokeInvite", () => {
  it("only owners and co-owners can revoke", async () => {
    const { invite } = await create(OWNER);
    await expect(
      revokeInvite(OWNER, PROJECT, invite.id, COLLAB),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      revokeInvite(OWNER, PROJECT, invite.id, STRANGER),
    ).rejects.toMatchObject({ status: 403 });
    await revokeInvite(OWNER, PROJECT, invite.id, CO_OWNER);
    expect(store.get(`project_invites/${invite.id}`)!["status"]).toBe(
      "revoked",
    );
  });

  it("rejects an invite from another project", async () => {
    const { invite } = await create(OWNER);
    await expect(
      revokeInvite(OWNER, "other-project", invite.id, OWNER),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("revoked invites cannot be accepted and leave the pending list", async () => {
    const { invite, token } = await create(OWNER);
    await revokeInvite(OWNER, PROJECT, invite.id, OWNER);
    await expect(
      acceptInvite(invite.id, NEWCOMER, OWNER, NEWCOMER_EMAIL),
    ).resolves.toEqual({
      success: false,
      error: "Invite already revoked",
    });
    await expect(getInviteByToken(token)).resolves.toMatchObject({
      status: "revoked",
    });
    await expect(listInvites(OWNER, PROJECT)).resolves.toEqual([]);
    expect(project()["collaboratorIds"]).not.toContain(NEWCOMER);
  });
});

describe("expiry", () => {
  it("expired invites are rejected and dropped from the list", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-01T12:00:00Z"));
    const { invite, token } = await create(OWNER);
    vi.setSystemTime(new Date("2026-10-16T12:00:00Z"));
    await expect(listInvites(OWNER, PROJECT)).resolves.toEqual([]);
    await expect(
      acceptInvite(invite.id, NEWCOMER, OWNER, NEWCOMER_EMAIL),
    ).resolves.toEqual({
      success: false,
      error: "Invite has expired",
    });
    await expect(getInviteByToken(token)).resolves.toMatchObject({
      status: "expired",
    });
    expect(project()["collaboratorIds"]).not.toContain(NEWCOMER);
  });
});

describe("removeCollaborator", () => {
  it("owners and co-owners can remove; collaborators may only leave", async () => {
    await expect(
      removeCollaborator(OWNER, PROJECT, STRANGER, COLLAB),
    ).rejects.toMatchObject({ status: 403 });
    await removeCollaborator(OWNER, PROJECT, CO_OWNER, COLLAB);
    expect(project()["collaboratorIds"]).toEqual([]);
    expect(project()["collaborators"]).toEqual([]);
  });

  it("lets a collaborator leave", async () => {
    await removeCollaborator(OWNER, PROJECT, COLLAB, COLLAB);
    expect(project()["collaboratorIds"]).toEqual([]);
  });
});

describe("listProjectMembers", () => {
  it("labels tiers and links only public profiles", async () => {
    const members = await listProjectMembers({
      builderId: OWNER,
      coOwnerIds: [CO_OWNER],
      collaborators: [
        {
          builderId: COLLAB,
          role: "developer",
          joinedAt: new Date(),
          invitedBy: OWNER,
        },
      ],
    });
    expect(members).toEqual([
      expect.objectContaining({
        uid: OWNER,
        tier: "owner",
        profileHref: "/b/olive",
      }),
      expect.objectContaining({
        uid: CO_OWNER,
        tier: "co_owner",
        profileHref: null,
      }),
      expect.objectContaining({
        uid: COLLAB,
        tier: "collaborator",
        role: "developer",
        profileHref: "/b/cara",
      }),
    ]);
  });
});

describe("agent keys cannot send or revoke invites", () => {
  const keyRequest = (url: string, method: string, body?: DocumentData) =>
    new Request(`https://buffaloprojects.com${url}`, {
      method,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${AGENT_KEY}`,
      },
      body: body ? JSON.stringify(body) : null,
    });
  const invitesUrl = `/api/builder/projects/${PROJECT}/invites`;

  it("refuses create and revoke by key, allows reading", async () => {
    const { invite } = await create(OWNER);
    const created = await createRoute(
      keyRequest(invitesUrl, "POST", {
        kind: "collaborator",
        email: "x@example.com",
      }),
      routeParams,
    );
    expect(created.status).toBe(401);
    expect(sendEmail).not.toHaveBeenCalled();
    const revoked = await revokeRoute(
      keyRequest(`${invitesUrl}?id=${invite.id}`, "DELETE"),
      routeParams,
    );
    expect(revoked.status).toBe(401);
    expect(store.get(`project_invites/${invite.id}`)!["status"]).toBe(
      "pending",
    );
    const listed = await listRoute(keyRequest(invitesUrl, "GET"), routeParams);
    expect(listed.status).toBe(200);
  });
});

describe("invite routes end-to-end", () => {
  it("creates via POST, lists via GET, and accepts via /api/invites/[token]", async () => {
    auth.uid = OWNER;
    const created = await createRoute(
      jsonRequest(`/api/builder/projects/${PROJECT}/invites`, "POST", {
        kind: "co_owner",
        email: "Nia@Example.com",
      }),
      routeParams,
    );
    expect(created.status).toBe(201);
    const body = await readJson(created);
    expect(body["emailDelivery"]).toBe("sent");
    expect(body["invite"]["inviteeEmail"]).toBe("nia@example.com");
    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "nia@example.com",
        inviteUrl: body["inviteUrl"],
        kind: "co_owner",
      }),
    );
    const token = String(body["inviteUrl"]).split("/invite/")[1] ?? "";

    const listed = await listRoute(
      jsonRequest(`/api/builder/projects/${PROJECT}/invites`, "GET"),
      routeParams,
    );
    const listBody = await readJson(listed);
    expect(listBody["invites"].map((i: DocumentData) => i["id"])).toEqual([
      body["invite"]["id"],
    ]);
    expect(listBody["members"].map((m: DocumentData) => m["uid"])).toEqual([
      OWNER,
      CO_OWNER,
      COLLAB,
    ]);
    expect(JSON.stringify(listBody)).not.toContain(token);

    auth.uid = NEWCOMER;
    auth.email = "nia@example.com";
    const accepted = await respondToInvite(
      jsonRequest(`/api/invites/${token}`, "POST", { action: "accept" }),
      tokenParams(token),
    );
    expect(accepted.status).toBe(200);
    expect(project()["coOwnerIds"]).toContain(NEWCOMER);
  });

  it("only owners and co-owners can create, list, or revoke", async () => {
    auth.uid = OWNER;
    const created = await createRoute(
      jsonRequest(`/api/builder/projects/${PROJECT}/invites`, "POST", {
        kind: "collaborator",
      }),
      routeParams,
    );
    const { invite } = await readJson(created);

    auth.uid = COLLAB;
    expect(
      (
        await createRoute(
          jsonRequest(`/api/builder/projects/${PROJECT}/invites`, "POST", {
            kind: "collaborator",
          }),
          routeParams,
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await listRoute(
          jsonRequest(`/api/builder/projects/${PROJECT}/invites`, "GET"),
          routeParams,
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await revokeRoute(
          jsonRequest(
            `/api/builder/projects/${PROJECT}/invites?id=${invite.id}`,
            "DELETE",
          ),
          routeParams,
        )
      ).status,
    ).toBe(404);

    auth.uid = "";
    expect(
      (
        await createRoute(
          jsonRequest(`/api/builder/projects/${PROJECT}/invites`, "POST", {
            kind: "collaborator",
          }),
          routeParams,
        )
      ).status,
    ).toBe(401);

    auth.uid = CO_OWNER;
    const revoked = await revokeRoute(
      jsonRequest(
        `/api/builder/projects/${PROJECT}/invites?id=${invite.id}`,
        "DELETE",
      ),
      routeParams,
    );
    expect(revoked.status).toBe(200);
    const again = await revokeRoute(
      jsonRequest(
        `/api/builder/projects/${PROJECT}/invites?id=${invite.id}`,
        "DELETE",
      ),
      routeParams,
    );
    expect(again.status).toBe(409);
  });

  it("rejects a revoked link at the accept route", async () => {
    const { invite, token } = await create(OWNER);
    await revokeInvite(OWNER, PROJECT, invite.id, OWNER);
    auth.uid = NEWCOMER;
    const response = await respondToInvite(
      jsonRequest(`/api/invites/${token}`, "POST", { action: "accept" }),
      tokenParams(token),
    );
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Invite already revoked",
    });
  });

  it("sends a signed-in user with no Builder profile to setup, then accepts", async () => {
    const { token } = await create(OWNER);
    store.delete(`builders/${NEWCOMER}`);
    auth.uid = NEWCOMER;
    const first = await respondToInvite(
      jsonRequest(`/api/invites/${token}`, "POST", { action: "accept" }),
      tokenParams(token),
    );
    expect(first.status).toBe(409);
    await expect(first.json()).resolves.toMatchObject({
      code: "profile_required",
    });

    store.set(`builders/${NEWCOMER}`, { name: "Nia New", handle: "nia" });
    const second = await respondToInvite(
      jsonRequest(`/api/invites/${token}`, "POST", { action: "accept" }),
      tokenParams(token),
    );
    expect(second.status).toBe(200);
    expect(project()["collaboratorIds"]).toContain(NEWCOMER);
  });

  it("removes a collaborator through the collaborators route", async () => {
    auth.uid = STRANGER;
    expect(
      (
        await removeCollaboratorRoute(
          jsonRequest(
            `/api/builder/projects/${PROJECT}/collaborators?uid=${COLLAB}`,
            "DELETE",
          ),
          routeParams,
        )
      ).status,
    ).toBe(404);
    auth.uid = CO_OWNER;
    const response = await removeCollaboratorRoute(
      jsonRequest(
        `/api/builder/projects/${PROJECT}/collaborators?uid=${COLLAB}`,
        "DELETE",
      ),
      routeParams,
    );
    expect(response.status).toBe(200);
    expect(project()["collaboratorIds"]).toEqual([]);
  });
});
