// @vitest-environment node
import {
  orderInputSchema,
  orderPageInputSchema,
  type OrderInput,
  type OrderPageInput,
} from "@buffalo/schema";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { RECORD_COLLECTIONS } from "./collectionsStore";
import { sha256 } from "./core";
import {
  deleteOrderPage,
  moveOrderPage,
  pageByToken,
  readOrderPage,
  saveOrderPageDraft,
} from "./orderPageStore";
import {
  cancelYourOrder,
  deleteOrder,
  deleteYourOrder,
  markOrder,
  placeOrder,
  readOrders,
  readYourOrder,
} from "./orderStore";
import {
  createProject,
  deleteProject,
  leaveProjectRecords,
  mintAgentKey,
  personGrant,
  verifyAgentKey,
} from "./store";

import { ACCOUNT_LINKS } from "@/account/deletion";
import { createFirestoreFixture } from "@/test/firestoreFixture";
import { DAY_MS } from "@/time/duration";

const NOW = new Date("2026-12-18T15:00:00Z");
const daysOn = (days: number) => new Date(NOW.getTime() + days * DAY_MS);
const KEY = "b".repeat(32);

const PAGE: OrderPageInput = {
  title: "December candles",
  about: "Poured on the West Side.",
  items: [
    { name: "Beeswax pillar", price: 12.5 },
    { name: "Tea lights", price: 6, note: "Box of six" },
    { name: "Wreath candle", price: 30, soldOut: true },
  ],
  howToGet: "Pick up Saturday, noon to 3.",
  payNote: "Pay when you pick up, or here:",
  payUrl: "https://pay.example.com/ana",
};
const page = (over: Partial<OrderPageInput> = {}) =>
  orderPageInputSchema.parse({ ...PAGE, ...over });

async function setup() {
  const fixture = createFirestoreFixture();
  const { db } = fixture;
  const ana = personGrant("ana");
  const { id: projectId } = await createProject(
    db,
    ana,
    { name: "Glow", line: "Candles", status: "active" },
    NOW,
  );
  await db
    .collection(RECORD_COLLECTIONS.projects)
    .doc(projectId)
    .update({
      members: { ana: "owner", bo: "contributor", vi: "viewer" },
      memberIds: ["ana", "bo", "vi"],
    });
  const agentOf = async (uid: string, scopes: ("read" | "record")[]) => {
    const { token } = await mintAgentKey(
      db,
      uid,
      { label: "Claude", scopes, projectIds: null },
      NOW,
    );
    return (await verifyAgentKey(db, token, NOW))!;
  };
  return { ...fixture, ana, projectId, agentOf };
}

async function opened() {
  const ready = await setup();
  const { page: read } = await moveOrderPage(
    ready.db,
    ready.ana,
    ready.projectId,
    { move: "open", page: page() },
    NOW,
  );
  const token = read!.url!.split("/").at(-1)!;
  const items = read!.live!.items;
  const order = (over: Partial<OrderInput> = {}) =>
    orderInputSchema.parse({
      key: KEY,
      items: [
        {
          id: items[0]!.id,
          name: "Beeswax pillar",
          priceCents: 1250,
          quantity: 2,
        },
      ],
      name: "Sam",
      contact: "sam@example.org",
      note: "Gift wrap?",
      ...over,
    });
  return { ...ready, token, items, order };
}

async function ordered() {
  const ready = await opened();
  await placeOrder(ready.db, ready.token, ready.order(), NOW);
  const [order] = await readOrders(ready.db, ready.ana, ready.projectId, NOW);
  return { ...ready, orderId: order!.id };
}

const heldOrders = (values: Map<string, object>) =>
  [...values.keys()].filter((path) =>
    path.startsWith(`${RECORD_COLLECTIONS.orders}/`),
  );

beforeEach(() => {
  vi.stubEnv("ORDER_PAGES_OPEN", "1");
});

describe("the order page", () => {
  it("does nothing while the gate is off", async () => {
    const { db, ana, projectId, token, order } = await opened();
    vi.stubEnv("ORDER_PAGES_OPEN", "");
    await expect(readOrderPage(db, ana, projectId)).rejects.toThrow(
      "Not found",
    );
    await expect(
      saveOrderPageDraft(db, ana, projectId, page(), NOW),
    ).rejects.toThrow("Not found");
    await expect(readOrders(db, ana, projectId, NOW)).rejects.toThrow(
      "Not found",
    );
    expect(await pageByToken(db, token)).toBeNull();
    expect(await readYourOrder(db, KEY, NOW)).toBeNull();
    await expect(placeOrder(db, token, order(), NOW)).rejects.toThrow(
      "isn’t open",
    );
  });

  it("lets an owner's agent write the draft, and only the owner in person open it", async () => {
    const { db, ana, projectId, agentOf } = await setup();
    const agent = await agentOf("ana", ["read", "record"]);
    const drafted = await saveOrderPageDraft(db, agent, projectId, page(), NOW);
    expect(drafted).toMatchObject({
      page: { live: null, url: null, changed: true },
      canEdit: true,
      canOpen: false,
    });
    await expect(
      moveOrderPage(db, agent, projectId, { move: "open", page: page() }, NOW),
    ).rejects.toThrow();

    const open = await moveOrderPage(
      db,
      ana,
      projectId,
      { move: "open", page: page() },
      NOW,
    );
    expect(open.page?.url).toMatch(/\/order\/[\w-]{32}$/u);
    expect(open.page?.changed).toBe(false);

    // A later draft changes nothing buyers see until the owner opens it.
    const again = await saveOrderPageDraft(
      db,
      agent,
      projectId,
      page({ title: "January candles" }),
      NOW,
    );
    expect(again.page).toMatchObject({
      draft: { title: "January candles" },
      live: { title: "December candles" },
      changed: true,
    });
  });

  it("is changed by owners alone, and its link shown to them alone", async () => {
    const { db, projectId, agentOf } = await opened();
    for (const uid of ["bo", "vi"]) {
      const grant = personGrant(uid);
      await expect(
        saveOrderPageDraft(db, grant, projectId, page(), NOW),
      ).rejects.toThrow();
      await expect(
        moveOrderPage(db, grant, projectId, { move: "close" }, NOW),
      ).rejects.toThrow();
      await expect(deleteOrderPage(db, grant, projectId)).rejects.toThrow();
      expect(await readOrderPage(db, grant, projectId)).toMatchObject({
        page: { url: null },
        canEdit: false,
        canOpen: false,
      });
    }
    await expect(
      readOrderPage(db, personGrant("stranger"), projectId),
    ).rejects.toThrow();
    const reader = await agentOf("ana", ["read"]);
    await expect(
      saveOrderPageDraft(db, reader, projectId, page(), NOW),
    ).rejects.toThrow();
    expect((await readOrderPage(db, reader, projectId)).page?.url).toBeNull();
  });

  it("closes, opens again on the same link, and a new link ends the old one", async () => {
    const { db, ana, projectId, token, order } = await opened();
    await moveOrderPage(db, ana, projectId, { move: "close" }, NOW);
    expect(await pageByToken(db, token)).toBe("closed");
    await expect(placeOrder(db, token, order(), NOW)).rejects.toThrow(
      "isn’t taking orders",
    );

    await moveOrderPage(
      db,
      ana,
      projectId,
      { move: "open", page: page() },
      NOW,
    );
    expect(await pageByToken(db, token)).toMatchObject({ projectName: "Glow" });

    const moved = await moveOrderPage(
      db,
      ana,
      projectId,
      { move: "new-link" },
      NOW,
    );
    expect(moved.page?.url).not.toContain(token);
    expect(await pageByToken(db, token)).toBeNull();
    await expect(placeOrder(db, token, order(), NOW)).rejects.toThrow(
      "isn’t open",
    );
  });

  it("stops taking orders once the owner who opened it stops owning the project", async () => {
    const { db, projectId, token, order } = await opened();
    await db
      .collection(RECORD_COLLECTIONS.projects)
      .doc(projectId)
      .update({ members: { bo: "owner" }, memberIds: ["bo"] });
    expect(await pageByToken(db, token)).toBe("closed");
    await expect(placeOrder(db, token, order(), NOW)).rejects.toThrow(
      "isn’t taking orders",
    );
  });

  it("keeps an item's id when an agent writes the list again by name", async () => {
    const { db, ana, projectId, items } = await opened();
    const { page: again } = await saveOrderPageDraft(
      db,
      ana,
      projectId,
      page({ items: [{ name: "tea lights", price: 7 }] }),
      NOW,
    );
    expect(again?.draft.items[0]?.id).toBe(items[1]!.id);
  });
});

describe("an order", () => {
  it("is kept once, with prices as they were, and nothing reaches the record", async () => {
    const { db, ana, projectId, token, order, values } = await opened();
    const before = new Set(values.keys());
    await placeOrder(db, token, order(), NOW);
    // The answer got lost and the browser sent it again.
    await placeOrder(db, token, order(), NOW);
    const added = [...values.keys()].filter((path) => !before.has(path));
    expect(added).toEqual([`${RECORD_COLLECTIONS.orders}/${sha256(KEY)}`]);
    expect(JSON.stringify([...values])).not.toContain(KEY);

    await moveOrderPage(
      db,
      ana,
      projectId,
      {
        move: "open",
        page: page({ items: [{ name: "Beeswax pillar", price: 99 }] }),
      },
      NOW,
    );
    expect(await readOrders(db, ana, projectId, NOW)).toEqual([
      {
        id: sha256(KEY),
        title: "December candles",
        items: [{ name: "Beeswax pillar", priceCents: 1250, quantity: 2 }],
        totalCents: 2500,
        state: "new",
        createdAt: NOW.toISOString(),
        updatedAt: NOW.toISOString(),
        buyer: {
          name: "Sam",
          contact: "sam@example.org",
          note: "Gift wrap?",
        },
      },
    ]);
  });

  it("is refused when the page changed, the item sold out or the last day passed", async () => {
    const { db, ana, projectId, token, items, order } = await opened();
    const line = (id: string, name: string, priceCents: number) => ({
      items: [{ id, name, priceCents, quantity: 1 }],
    });
    await expect(
      placeOrder(
        db,
        token,
        order(line(items[0]!.id, "Beeswax pillar", 1)),
        NOW,
      ),
    ).rejects.toThrow("This page changed");
    await expect(
      placeOrder(db, token, order(line("nope", "Beeswax pillar", 1250)), NOW),
    ).rejects.toThrow("This page changed");
    await expect(
      placeOrder(
        db,
        token,
        order(line(items[2]!.id, "Wreath candle", 3000)),
        NOW,
      ),
    ).rejects.toThrow("Wreath candle just sold out");

    await moveOrderPage(
      db,
      ana,
      projectId,
      { move: "open", page: page({ lastDay: "2026-12-18" }) },
      NOW,
    );
    // 11:30 at night in Buffalo is still the last day.
    await placeOrder(db, token, order(), new Date("2026-12-19T04:30:00Z"));
    await expect(
      placeOrder(
        db,
        token,
        order({ key: "c".repeat(32) }),
        new Date("2026-12-19T05:30:00Z"),
      ),
    ).rejects.toThrow("last day");
  });

  it("shows the buyer to people who can add to the project, and to nobody else", async () => {
    const { db, projectId, agentOf } = await ordered();
    const buyerFor = async (grant: ReturnType<typeof personGrant>) =>
      (await readOrders(db, grant, projectId, NOW))[0]?.buyer;
    expect(await buyerFor(personGrant("bo"))).toMatchObject({ name: "Sam" });
    expect(await buyerFor(personGrant("vi"))).toBeNull();
    expect(
      await buyerFor(await agentOf("ana", ["read", "record"])),
    ).toMatchObject({ contact: "sam@example.org" });
    expect(await buyerFor(await agentOf("ana", ["read"]))).toBeNull();
    await expect(
      readOrders(db, personGrant("stranger"), projectId, NOW),
    ).rejects.toThrow();
  });

  it("is marked by people who can add, shown on the buyer's link, and back again", async () => {
    const { db, projectId, orderId } = await ordered();
    const bo = personGrant("bo");
    await markOrder(db, bo, projectId, orderId, "ready", NOW);
    expect(await readYourOrder(db, KEY, NOW)).toMatchObject({
      projectName: "Glow",
      state: "ready",
      totalCents: 2500,
      howToGet: "Pick up Saturday, noon to 3.",
      payUrl: "https://pay.example.com/ana",
    });
    await markOrder(db, bo, projectId, orderId, "done", NOW);
    await markOrder(db, bo, projectId, orderId, "accepted", NOW);
    // Marked back, it no longer runs out.
    expect(await readYourOrder(db, KEY, daysOn(90))).toMatchObject({
      state: "accepted",
    });
    await expect(
      markOrder(db, personGrant("vi"), projectId, orderId, "done", NOW),
    ).rejects.toThrow();
    // An order of another project can't be reached through one of theirs.
    const cy = personGrant("cy");
    const other = await createProject(
      db,
      cy,
      { name: "Other", line: "", status: "active" },
      NOW,
    );
    await expect(
      markOrder(db, cy, other.id, orderId, "done", NOW),
    ).rejects.toThrow("gone");
    await deleteOrder(db, cy, other.id, orderId);
    expect(await readYourOrder(db, KEY, NOW)).not.toBeNull();
  });

  it("is cancelled by the buyer until it is over, and then can't be marked", async () => {
    const { db, projectId, orderId } = await ordered();
    await cancelYourOrder(db, KEY, NOW);
    await cancelYourOrder(db, KEY, NOW);
    expect((await readYourOrder(db, KEY, NOW))?.state).toBe("cancelled");
    await expect(
      markOrder(db, personGrant("bo"), projectId, orderId, "ready", NOW),
    ).rejects.toThrow("They cancelled");
  });

  it("can't be cancelled once done", async () => {
    const { db, projectId, orderId } = await ordered();
    await markOrder(db, personGrant("bo"), projectId, orderId, "done", NOW);
    await expect(cancelYourOrder(db, KEY, NOW)).rejects.toThrow("finished");
  });
});

describe("a buyer's name and contact go", () => {
  it("60 days after the order is over", async () => {
    const { db, ana, projectId, orderId, values } = await ordered();
    await markOrder(db, ana, projectId, orderId, "done", NOW);
    expect(await readOrders(db, ana, projectId, daysOn(59))).toHaveLength(1);
    expect(await readOrders(db, ana, projectId, daysOn(60))).toEqual([]);
    expect(await readYourOrder(db, KEY, daysOn(60))).toBeNull();
    // The TTL policy in firestore.indexes.json deletes on this field.
    const held = values.get(heldOrders(values)[0]!);
    expect(held?.["expiresAt"].toDate()).toEqual(daysOn(60));
  });

  it("when the buyer deletes the order", async () => {
    const { db, values } = await ordered();
    await deleteYourOrder(db, "x".repeat(32));
    expect(heldOrders(values)).toHaveLength(1);
    await deleteYourOrder(db, KEY);
    expect(heldOrders(values)).toEqual([]);
    expect(await readYourOrder(db, KEY, NOW)).toBeNull();
  });

  it("when an owner deletes the order, and only an owner can", async () => {
    const { db, ana, projectId, orderId, values } = await ordered();
    await expect(
      deleteOrder(db, personGrant("bo"), projectId, orderId),
    ).rejects.toThrow();
    await deleteOrder(db, ana, projectId, orderId);
    expect(heldOrders(values)).toEqual([]);
  });

  it("when an owner deletes the page", async () => {
    const { db, ana, projectId, token, values } = await ordered();
    await deleteOrderPage(db, ana, projectId);
    expect(heldOrders(values)).toEqual([]);
    expect(await pageByToken(db, token)).toBeNull();
  });

  it("when the project is deleted", async () => {
    const { db, ana, projectId, values } = await ordered();
    await deleteProject(db, ana, projectId);
    expect(JSON.stringify([...values])).not.toContain("sam@example.org");
    expect(
      [...values.keys()].filter((path) => path.includes("recordOrder")),
    ).toEqual([]);
  });

  it("when the owner's account is deleted, though the project stays with others", async () => {
    const { db, token, values } = await ordered();
    await leaveProjectRecords(db, "ana", NOW);
    expect(await pageByToken(db, token)).toBe("closed");
    // What deleteAccountData does with each linked collection.
    for (const { collection, fields } of ACCOUNT_LINKS) {
      for (const field of fields) {
        const held = await db
          .collection(collection)
          .where(field, "==", "ana")
          .get();
        await Promise.all(held.docs.map((doc) => doc.ref.delete()));
      }
    }
    expect(
      [...values.keys()].filter((path) => path.includes("recordOrder")),
    ).toEqual([]);
  });
});
