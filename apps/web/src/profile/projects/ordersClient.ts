"use client";

import type {
  OrderPageInput,
  OrderPageMove,
  OrderState,
} from "@buffalo/schema";
import { useCallback, useRef } from "react";

import { useReadWhileOpen } from "@/profile/public/record/handoffWords";
import type {
  OrderPageAnswer,
  OrderPageRead,
  OrderRead,
} from "@/projectRecord/orderContract";
import {
  ClientRequestError,
  clientRequest,
} from "@/services/http/clientRequest";
import { useAuthStore } from "@/stores/authStore";
import { peekOwnerRead, useOwnerRead, writeOwner } from "@/stores/ownerReads";

/*
 * A project's order page and the orders sent to it, in the browser. While
 * order pages are off the route answers 404, which reads as null: no page,
 * no orders, nothing on screen.
 */

const projectUrl = (projectId: string) =>
  `/api/projects/${encodeURIComponent(projectId)}`;

const json = (
  method: string,
  body: OrderPageInput | OrderPageMove | { state: OrderState },
) => ({
  method,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

const NOT_SAVED = "That didn’t save. Try again.";
const NOT_DELETED = "That didn’t delete. Try again.";

/** What a project takes orders with, and the moves that change it. Each throws what went wrong. */
export function useOrders(projectId: string) {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const key = `orders:${projectId}`;
  const page = `${projectUrl(projectId)}/order-page`;
  const orderUrl = (id: string) =>
    `${projectUrl(projectId)}/orders/${encodeURIComponent(id)}`;
  const { value, error, again } = useOwnerRead<OrderPageAnswer | null>(
    uid,
    key,
    () =>
      clientRequest<OrderPageAnswer>(page, { cache: "no-store" }).catch(
        (failed: Error) => {
          if (failed instanceof ClientRequestError && failed.status === 404) {
            return null;
          }
          throw failed;
        },
      ),
  );
  // Orders come in while the page is open, and while they were away.
  const latest = useRef(again);
  latest.current = again;
  const refresh = useCallback(() => latest.current(), []);
  useReadWhileOpen(refresh, Boolean(value?.page?.live));

  /** The answer as it is held now, not as this render saw it: two moves can overlap. */
  const put = (next: (held: OrderPageAnswer) => OrderPageAnswer) => {
    const held = peekOwnerRead<OrderPageAnswer | null>(uid, key).value;
    if (uid && held) {
      writeOwner(uid, key, next(held));
    }
  };
  const keep = (read: OrderPageRead) => {
    put((held) => ({ ...held, ...read }));
    return read;
  };

  return {
    read: value ?? null,
    failed: Boolean(error) && value === undefined,
    again,
    saveDraft: async (input: OrderPageInput) =>
      keep(
        await clientRequest<OrderPageRead>(page, json("PUT", input), NOT_SAVED),
      ),
    move: async (move: OrderPageMove) =>
      keep(
        await clientRequest<OrderPageRead>(page, json("POST", move), NOT_SAVED),
      ),
    removePage: async () => {
      await clientRequest<{ ok: true }>(
        page,
        { method: "DELETE" },
        NOT_DELETED,
      );
      put((held) => ({ ...held, page: null, orders: [] }));
    },
    mark: async (order: OrderRead, state: OrderState) => {
      const answer = await clientRequest<{ order: OrderRead }>(
        orderUrl(order.id),
        json("PATCH", { state }),
        NOT_SAVED,
      );
      put((held) => ({
        ...held,
        orders: held.orders.map((each) =>
          each.id === order.id ? answer.order : each,
        ),
      }));
    },
    removeOrder: async (order: OrderRead) => {
      await clientRequest<{ ok: true }>(
        orderUrl(order.id),
        { method: "DELETE" },
        NOT_DELETED,
      );
      put((held) => ({
        ...held,
        orders: held.orders.filter((each) => each.id !== order.id),
      }));
    },
  };
}
