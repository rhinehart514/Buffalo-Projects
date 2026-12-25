import "server-only";

import {
  orderIsOver,
  orderStateSchema,
  orderTokenSchema,
  orderTotal,
  type orderInputSchema,
  type OrderPageContent,
  type OrderState,
} from "@buffalo/schema";
import {
  Timestamp,
  type DocumentData,
  type Firestore,
} from "firebase-admin/firestore";
import { z } from "zod";

import { RECORD_COLLECTIONS, loadProject } from "./collectionsStore";
import { authorize, RecordRuleBroken, sha256, type ActorGrant } from "./core";
import type { OrderRead, YourOrder } from "./orderContract";
import {
  mayRecord,
  orderPageRef,
  orderPagesOpen,
  pageByToken,
  requireOrderPages,
  storedPage,
  takesOrders,
} from "./orderPageStore";

import { todayIso } from "@/time/buffaloDate";
import { DAY_MS } from "@/time/duration";

// The orders sent to an order page (./orderPageStore.ts). A buyer has no
// account: a key their browser made opens their own order, kept here only as
// a hash. Their name, contact and note go to people who can add to the
// project, and to nobody else.

/** How long an order is kept once it is done, turned down or cancelled. */
export const ORDER_KEPT_DAYS = 60;
/** A page holds this many at once; a flood can't fill the store. */
export const ORDERS_PER_PAGE = 1_000;

const storedOrderSchema = z.object({
  projectId: z.string().min(1),
  /** The owner whose page it was sent to; it goes with their account. */
  ownerUid: z.string().min(1),
  /** The page's title when it was sent. */
  title: z.string(),
  /** Names and prices when it was sent. */
  items: z.array(
    z.object({
      name: z.string(),
      priceCents: z.number().int().min(0),
      quantity: z.number().int().min(1),
    }),
  ),
  name: z.string(),
  contact: z.string(),
  note: z.string(),
  state: orderStateSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
  /** Set once it is over; Firestore's TTL policy deletes it then. */
  expiresAt: z.instanceof(Timestamp).nullable(),
});
type StoredOrder = z.infer<typeof storedOrderSchema>;

/** An order still kept: one past its date is gone, whether or not it was deleted yet. */
function storedOrder(
  data: DocumentData | undefined,
  now: Date,
): StoredOrder | null {
  const order = storedOrderSchema.safeParse(data).data;
  return order && (order.expiresAt?.toMillis() ?? Infinity) > now.getTime()
    ? order
    : null;
}

/** The hash of the buyer's key names the document, so one key is one order. */
const orderRef = (db: Firestore, id: string) =>
  db.collection(RECORD_COLLECTIONS.orders).doc(id);

/** In this state from now: kept until it is over, then 60 days more. */
function moved(order: StoredOrder, state: OrderState, now: Date): StoredOrder {
  return {
    ...order,
    state,
    updatedAt: now.toISOString(),
    expiresAt: orderIsOver(state)
      ? (order.expiresAt ??
        Timestamp.fromMillis(now.getTime() + ORDER_KEPT_DAYS * DAY_MS))
      : null,
  };
}

function yourOrder(
  order: StoredOrder,
  projectName: string,
  page: Pick<OrderPageContent, "howToGet" | "payNote" | "payUrl">,
): YourOrder {
  const { title, items, name, contact, note, state, createdAt, updatedAt } =
    order;
  return {
    projectName,
    title,
    items,
    totalCents: orderTotal(items),
    name,
    contact,
    note,
    state,
    createdAt,
    updatedAt,
    howToGet: page.howToGet,
    payNote: page.payNote,
    payUrl: page.payUrl,
  };
}

const LINK_CLOSED = "This page isn’t taking orders right now";

/**
 * A buyer sends an order. Every item is checked against the page as it
 * stands in the same write: what they agreed to is what is kept, or nothing is.
 */
export async function placeOrder(
  db: Firestore,
  token: string,
  input: z.output<typeof orderInputSchema>,
  now: Date,
): Promise<void> {
  const found = await pageByToken(db, token);
  if (!found) {
    throw new RecordRuleBroken("not-found", "This link isn’t open");
  }
  if (found === "closed") {
    throw new RecordRuleBroken("conflict", LINK_CLOSED);
  }
  const { projectId } = found;
  const held = await db
    .collection(RECORD_COLLECTIONS.orders)
    .where("projectId", "==", projectId)
    .count()
    .get();
  if (held.data().count >= ORDERS_PER_PAGE) {
    throw new RecordRuleBroken(
      "conflict",
      "This page can’t hold any more orders. Tell whoever sent you the link",
    );
  }
  await db.runTransaction(async (tx) => {
    const project = await loadProject(db, projectId, tx);
    const page = storedPage((await tx.get(orderPageRef(db, projectId))).data());
    const ref = orderRef(db, sha256(input.key));
    const sent = await tx.get(ref);
    if (sent.exists) {
      // The same order again, after an answer that never arrived.
      return;
    }
    if (!page?.live || page.token !== token || !takesOrders(page, project)) {
      throw new RecordRuleBroken("conflict", LINK_CLOSED);
    }
    if (page.live.lastDay && todayIso(now) > page.live.lastDay) {
      throw new RecordRuleBroken(
        "conflict",
        "The last day to order has passed",
      );
    }
    const items = input.items.map(({ id, name, priceCents, quantity }) => {
      const item = page.live?.items.find((each) => each.id === id);
      if (!item || item.name !== name || item.priceCents !== priceCents) {
        throw new RecordRuleBroken(
          "conflict",
          "This page changed while you were ordering. Check the items and send it again",
        );
      }
      if (item.soldOut) {
        throw new RecordRuleBroken("conflict", `${item.name} just sold out`);
      }
      return { name, priceCents, quantity };
    });
    const at = now.toISOString();
    tx.create(
      ref,
      storedOrderSchema.parse({
        projectId,
        ownerUid: page.ownerUid,
        title: page.live.title,
        items,
        name: input.name,
        contact: input.contact,
        note: input.note,
        state: "new",
        createdAt: at,
        updatedAt: at,
        expiresAt: null,
      }),
    );
  });
}

const EMPTY_PAGE = { howToGet: "", payNote: "", payUrl: null } as const;

/** One buyer's order by their own link, or null when it is gone. */
export async function readYourOrder(
  db: Firestore,
  key: string,
  now: Date,
): Promise<YourOrder | null> {
  if (!orderPagesOpen() || !orderTokenSchema.safeParse(key).success) {
    return null;
  }
  const order = storedOrder(
    (await orderRef(db, sha256(key)).get()).data(),
    now,
  );
  if (!order) {
    return null;
  }
  const project = await loadProject(db, order.projectId);
  const page = storedPage(
    (await orderPageRef(db, order.projectId).get()).data(),
  );
  return yourOrder(order, project.name, page?.live ?? EMPTY_PAGE);
}

/** The buyer changes their mind before it is over. The maker sees it cancelled. */
export async function cancelYourOrder(
  db: Firestore,
  key: string,
  now: Date,
): Promise<void> {
  requireOrderPages();
  const ref = orderRef(db, sha256(orderTokenSchema.parse(key)));
  await db.runTransaction(async (tx) => {
    const order = storedOrder((await tx.get(ref)).data(), now);
    if (!order) {
      throw new RecordRuleBroken("not-found", "This link isn’t open");
    }
    if (order.state === "cancelled") {
      return;
    }
    if (orderIsOver(order.state)) {
      throw new RecordRuleBroken("conflict", "This order is already finished");
    }
    tx.set(ref, moved(order, "cancelled", now));
  });
}

/** The buyer deletes their order, with their name and contact, at once. */
export async function deleteYourOrder(
  db: Firestore,
  key: string,
): Promise<void> {
  requireOrderPages();
  await orderRef(db, sha256(orderTokenSchema.parse(key))).delete();
}

function orderRead(
  id: string,
  order: StoredOrder,
  seesBuyer: boolean,
): OrderRead {
  return {
    id,
    title: order.title,
    items: order.items,
    totalCents: orderTotal(order.items),
    state: order.state,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    buyer: seesBuyer
      ? { name: order.name, contact: order.contact, note: order.note }
      : null,
  };
}

/** A project's orders, newest first. */
export async function readOrders(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  now: Date,
): Promise<readonly OrderRead[]> {
  requireOrderPages();
  const project = await loadProject(db, projectId);
  authorize(grant, project, "read");
  const seesBuyer = mayRecord(grant, project);
  const held = await db
    .collection(RECORD_COLLECTIONS.orders)
    .where("projectId", "==", projectId)
    .get();
  return held.docs
    .flatMap((doc) => {
      const order = storedOrder(doc.data(), now);
      return order ? [orderRead(doc.id, order, seesBuyer)] : [];
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

const orderIdSchema = z.string().regex(/^[\da-f]{64}$/u);

/** Someone on the project says where an order is. The buyer's link shows it. */
export async function markOrder(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  orderId: string,
  state: Exclude<OrderState, "cancelled">,
  now: Date,
): Promise<OrderRead> {
  requireOrderPages();
  const ref = orderRef(db, orderIdSchema.parse(orderId));
  return db.runTransaction(async (tx) => {
    const project = await loadProject(db, projectId, tx);
    authorize(grant, project, "record");
    const order = storedOrder((await tx.get(ref)).data(), now);
    if (order?.projectId !== projectId) {
      throw new RecordRuleBroken("not-found", "This order is gone");
    }
    if (order.state === "cancelled") {
      throw new RecordRuleBroken("conflict", "They cancelled this order");
    }
    const next = moved(order, state, now);
    tx.set(ref, next);
    return orderRead(orderId, next, true);
  });
}

/** An owner deletes one order, with the buyer's name and contact. */
export async function deleteOrder(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  orderId: string,
): Promise<void> {
  requireOrderPages();
  const ref = orderRef(db, orderIdSchema.parse(orderId));
  const project = await loadProject(db, projectId);
  authorize(grant, project, "publish");
  const order = await ref.get();
  if (order.exists && order.get("projectId") === projectId) {
    await ref.delete();
  }
}
