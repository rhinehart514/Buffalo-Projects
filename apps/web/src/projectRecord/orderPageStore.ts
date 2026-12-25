import "server-only";

import { randomBytes } from "node:crypto";

import {
  orderPageContentSchema,
  type orderPageInputSchema,
  type orderPageMoveSchema,
  orderTokenSchema,
  type OrderPageContent,
  type RecordProject,
} from "@buffalo/schema";
import type {
  DocumentData,
  Firestore,
  Transaction,
} from "firebase-admin/firestore";
import { z } from "zod";

import {
  RECORD_COLLECTIONS,
  findProject,
  loadProject,
} from "./collectionsStore";
import { authorize, RecordRuleBroken, type ActorGrant } from "./core";
import type { OrderPageRead } from "./orderContract";

import { getSiteUrl } from "@/lib/siteOrigin";

// An order page (docs/architecture.md): what someone makes and what it costs,
// on an unlisted link they send. Built, and off until Jacob sets
// ORDER_PAGES_OPEN=1: off, every page and route answers 404, no button shows
// and no tool mentions it.
//
// The draft and what buyers see are kept apart. An agent writes the draft; a
// person opens it, and opening carries the page they were looking at, so
// nothing reaches a buyer that no person saw. Nothing here is evidence: an
// order never moves a Stage, a fact or a chart.

/** The gate. Nothing sets it but Jacob. */
export function orderPagesOpen(): boolean {
  return process.env["ORDER_PAGES_OPEN"] === "1";
}

/** Where buyers open a page; app/(link)/order. */
const ORDER_PATH = "/order";

const storedPageSchema = z.object({
  projectId: z.string().min(1),
  /** The owner who answers for it: the page stops when they stop owning the project. */
  ownerUid: z.string().min(1),
  draft: orderPageContentSchema,
  /** What buyers see; null until someone opens it. Kept when it closes, for the orders it took. */
  live: orderPageContentSchema.nullable(),
  /** The link's secret. Closing keeps it, so the same link works when it opens again. */
  token: orderTokenSchema.nullable(),
  open: z.boolean(),
  updatedAt: z.string(),
});
type StoredPage = z.infer<typeof storedPageSchema>;

export function orderPageRef(db: Firestore, projectId: string) {
  return db.collection(RECORD_COLLECTIONS.orderPages).doc(projectId);
}

export function storedPage(data: DocumentData | undefined): StoredPage | null {
  return storedPageSchema.safeParse(data).data ?? null;
}

export function requireOrderPages(): void {
  if (!orderPagesOpen()) {
    throw new RecordRuleBroken("not-found", "Not found");
  }
}

/** Whether this grant may add to the project: who sees a buyer's details. */
export function mayRecord(grant: ActorGrant, project: RecordProject): boolean {
  try {
    authorize(grant, project, "record");
    return true;
  } catch (error) {
    if (error instanceof RecordRuleBroken) {
      return false;
    }
    throw error;
  }
}

const owns = (grant: ActorGrant, project: RecordProject) =>
  project.members[grant.principalId] === "owner";

const same = (a: OrderPageContent, b: OrderPageContent) =>
  JSON.stringify(orderPageContentSchema.parse(a)) ===
  JSON.stringify(orderPageContentSchema.parse(b));

function pageRead(
  stored: StoredPage | null,
  project: RecordProject,
  grant: ActorGrant,
): OrderPageRead {
  const canEdit = owns(grant, project) && mayRecord(grant, project);
  const open = stored !== null && takesOrders(stored, project);
  return {
    page: stored
      ? {
          draft: stored.draft,
          live: open ? stored.live : null,
          changed: stored.live === null || !same(stored.draft, stored.live),
          url:
            open && canEdit && stored.token
              ? `${getSiteUrl()}${ORDER_PATH}/${stored.token}`
              : null,
        }
      : null,
    canEdit,
    canOpen: canEdit && grant.scopes === "person",
  };
}

/** Open, on a project that isn't archived, with the owner who opened it still its owner. */
export function takesOrders(page: StoredPage, project: RecordProject): boolean {
  return (
    page.open &&
    page.live !== null &&
    project.status !== "archived" &&
    project.members[page.ownerUid] === "owner"
  );
}

/** The page as the people on the project see it. */
export async function readOrderPage(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
): Promise<OrderPageRead> {
  requireOrderPages();
  const project = await loadProject(db, projectId);
  authorize(grant, project, "read");
  const stored = storedPage((await orderPageRef(db, projectId).get()).data());
  return pageRead(stored, project, grant);
}

const newToken = () => randomBytes(24).toString("base64url");

/** The page as kept: prices in cents, and an item keeps its id by id or by name. */
function contentOf(
  input: z.output<typeof orderPageInputSchema>,
  before: OrderPageContent | undefined,
): OrderPageContent {
  const known = new Map(
    (before?.items ?? []).map((item) => [item.name.toLowerCase(), item.id]),
  );
  const used = new Set(input.items.flatMap((item) => item.id ?? []));
  const idFor = (name: string) => {
    const held = known.get(name.toLowerCase());
    const id = held && !used.has(held) ? held : randomBytes(6).toString("hex");
    used.add(id);
    return id;
  };
  return {
    ...input,
    items: input.items.map((item) => ({
      id: item.id ?? idFor(item.name),
      name: item.name,
      priceCents: Math.round(item.price * 100),
      note: item.note,
      soldOut: item.soldOut,
    })),
  };
}

async function change(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  action: "record" | "publish",
  write: (
    tx: Transaction,
    stored: StoredPage | null,
    project: RecordProject,
  ) => StoredPage,
): Promise<OrderPageRead> {
  requireOrderPages();
  return db.runTransaction(async (tx) => {
    const project = await loadProject(db, projectId, tx);
    authorize(grant, project, action);
    if (!owns(grant, project)) {
      throw new RecordRuleBroken(
        "forbidden",
        "Only an owner changes a project’s order page",
      );
    }
    const ref = orderPageRef(db, projectId);
    const stored = storedPage((await tx.get(ref)).data());
    const next = write(tx, stored, project);
    tx.set(ref, storedPageSchema.parse(next));
    return pageRead(next, project, grant);
  });
}

/** Write the draft. Buyers see nothing new until an owner opens it. */
export async function saveOrderPageDraft(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  input: z.output<typeof orderPageInputSchema>,
  now: Date,
): Promise<OrderPageRead> {
  return change(db, grant, projectId, "record", (_tx, stored) => ({
    live: null,
    token: null,
    open: false,
    ownerUid: grant.principalId,
    ...stored,
    projectId,
    draft: contentOf(input, stored?.draft),
    updatedAt: now.toISOString(),
  }));
}

/**
 * An owner opens the page with what is in front of them, closes it, or makes
 * a new link, which ends the old one. Orders already sent stay.
 */
export async function moveOrderPage(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  move: z.output<typeof orderPageMoveSchema>,
  now: Date,
): Promise<OrderPageRead> {
  return change(db, grant, projectId, "publish", (_tx, stored, project) => {
    const updatedAt = now.toISOString();
    if (move.move === "open") {
      if (project.status === "archived") {
        throw new RecordRuleBroken(
          "conflict",
          "This project is archived, so its order page can’t open",
        );
      }
      const page = contentOf(move.page, stored?.draft);
      return {
        projectId,
        ownerUid: grant.principalId,
        draft: page,
        live: page,
        token: stored?.token ?? newToken(),
        open: true,
        updatedAt,
      };
    }
    if (!stored) {
      throw new RecordRuleBroken("not-found", "There is no order page yet");
    }
    if (move.move === "close") {
      return { ...stored, open: false, updatedAt };
    }
    if (!takesOrders(stored, project)) {
      throw new RecordRuleBroken("conflict", "Open the page first");
    }
    return { ...stored, token: newToken(), updatedAt };
  });
}

/** An owner deletes the page, and every order sent to it with it. */
export async function deleteOrderPage(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
): Promise<void> {
  requireOrderPages();
  const project = await loadProject(db, projectId);
  authorize(grant, project, "publish");
  // The page first: an order needs it, so none arrives behind this.
  await orderPageRef(db, projectId).delete();
  const orders = await db
    .collection(RECORD_COLLECTIONS.orders)
    .where("projectId", "==", projectId)
    .get();
  for (let i = 0; i < orders.docs.length; i += 400) {
    const batch = db.batch();
    for (const doc of orders.docs.slice(i, i + 400)) {
      batch.delete(doc.ref);
    }
    await batch.commit();
  }
}

export interface OpenPage {
  readonly projectId: string;
  readonly projectName: string;
  readonly page: OrderPageContent;
}

/** What a link opens: the page, "closed" while it takes no orders, or null for no such link. */
export async function pageByToken(
  db: Firestore,
  token: string,
): Promise<OpenPage | "closed" | null> {
  if (!orderPagesOpen() || !orderTokenSchema.safeParse(token).success) {
    return null;
  }
  const found = await db
    .collection(RECORD_COLLECTIONS.orderPages)
    .where("token", "==", token)
    .limit(1)
    .get();
  const page = storedPage(found.docs[0]?.data());
  const project = page ? await findProject(db, page.projectId) : null;
  if (!page || !project) {
    return null;
  }
  return page.live && takesOrders(page, project)
    ? { projectId: project.id, projectName: project.name, page: page.live }
    : "closed";
}
