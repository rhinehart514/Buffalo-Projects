"use client";

import {
  contactKind,
  dollars,
  ORDER_STATE_WORDS,
  orderIsOver,
  orderMarkSchema,
  orderStateSchema,
  type OrderState,
} from "@buffalo/schema";
import { useState } from "react";

import { copyLink, OrderPageSheet } from "./OrderPageSheet";
import { useOrders } from "./ordersClient";
import styles from "./ProjectOrders.module.css";

import { SectionHead } from "@/components/patterns/PageHead";
import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { NativeSelect } from "@/components/ui/Select";
import { StatusWord } from "@/components/ui/StatusWord";
import { Copy } from "@/icons";
import { whyFailed } from "@/lib/http/whyFailed";
import { cn } from "@/lib/utils";
import type { OrderPageAnswer, OrderRead } from "@/projectRecord/orderContract";
import { formatBuffaloDate, todayIso } from "@/time/buffaloDate";

/*
 * Orders on a project: what people sent through its order page, newest first,
 * each with who to answer and where it is. They are what people typed, so
 * they stay out of Facts, Stage and every chart. Nothing is sent to a buyer:
 * their own link shows what is marked here.
 */

/** Orders shown at first, and added by each press of "more". */
const SHOWN = 10;

const MARKS = orderMarkSchema.shape.state.options;

const shortDay = (day: string) =>
  formatBuffaloDate(day, { month: "short", year: undefined });

/** Where the page stands, in a line. */
function pageLine({ page, canEdit }: OrderPageAnswer): string {
  if (!page?.live) {
    return canEdit
      ? "Your order page isn’t open. Nobody can order yet."
      : "The order page is closed.";
  }
  const { lastDay } = page.live;
  if (lastDay && todayIso() > lastDay) {
    return `The last day to order was ${shortDay(lastDay)}.`;
  }
  const until = lastDay ? ` until ${shortDay(lastDay)}` : "";
  return page.changed && canEdit
    ? `Open${until}. Your latest changes aren’t on it yet.`
    : `Open${until}. Anyone with the link can order.`;
}

export function ProjectOrders({
  projectId,
  className,
}: {
  projectId: string;
  /** Where it sits; nothing is drawn, so no gap is left, while it has nothing to show. */
  className?: string | undefined;
}) {
  const orders = useOrders(projectId);
  const { read, failed, again } = orders;
  const [editing, setEditing] = useState(false);
  const [shown, setShown] = useState(SHOWN);

  // Order pages are off, or there is nothing here for someone who can't make one.
  if (!failed && (!read || (!read.page && !read.canOpen))) {
    return null;
  }
  const open = (read?.orders ?? []).filter(
    ({ state }) => !orderIsOver(state),
  ).length;
  const more = Math.max(0, (read?.orders.length ?? 0) - shown);
  const url = read?.page?.url;

  return (
    <section
      className={cn(styles["part"], className)}
      aria-labelledby="orders-head"
    >
      <SectionHead
        id="orders-head"
        title="Orders"
        count={open || undefined}
        aside={
          read?.canOpen ? (
            <Button
              variant="secondary"
              size="xs"
              onClick={() => setEditing(true)}
            >
              {read.page ? "Order page" : "Make an order page"}
            </Button>
          ) : null
        }
      />
      {read ? (
        <>
          {read.page ? (
            <div className={styles["standing"]}>
              <p className={styles["quiet"]}>{pageLine(read)}</p>
              {url ? (
                <Button variant="link" size="xs" onClick={() => copyLink(url)}>
                  <Copy size={14} aria-hidden="true" />
                  Copy link
                </Button>
              ) : null}
            </div>
          ) : (
            <p className={styles["quiet"]}>
              Put what you make and your prices on a page, send people its link,
              and their orders land here. They need no account.
            </p>
          )}
          {read.orders.length ? (
            <ol className={styles["rows"]}>
              {read.orders.slice(0, shown).map((order) => (
                <Order
                  key={order.id}
                  order={order}
                  canDelete={read.canOpen}
                  onMark={orders.mark}
                  onDelete={orders.removeOrder}
                />
              ))}
            </ol>
          ) : read.page?.live ? (
            <p className={styles["quiet"]}>No orders yet.</p>
          ) : null}
        </>
      ) : (
        <p className={styles["quiet"]} role="status">
          Orders didn’t load.{" "}
          <Button variant="link" size="xs" onClick={() => void again()}>
            Try again
          </Button>
        </p>
      )}
      {more ? (
        <Button
          className={styles["more"]}
          variant="link"
          size="xs"
          onClick={() => setShown(shown + SHOWN)}
        >
          {more} more
        </Button>
      ) : null}
      {editing && read ? (
        // A sheet mounts inside the screen's instrument frame.
        <div data-instrument="">
          <OrderPageSheet
            read={read}
            moves={orders}
            onClose={() => setEditing(false)}
          />
        </div>
      ) : null}
    </section>
  );
}

function Order({
  order,
  canDelete,
  onMark,
  onDelete,
}: {
  order: OrderRead;
  canDelete: boolean;
  onMark: (order: OrderRead, state: OrderState) => Promise<void>;
  onDelete: (order: OrderRead) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const { buyer, state } = order;

  async function run(move: () => Promise<void>) {
    setBusy(true);
    try {
      await move();
    } catch (error) {
      say({
        look: "toast",
        tone: "failed",
        text:
          error instanceof Error
            ? whyFailed(error.message)
            : "That didn’t save. Try again.",
        irreversible: true,
      });
    }
    setBusy(false);
  }

  return (
    <li
      className={styles["row"]}
      data-over={orderIsOver(state) ? "" : undefined}
    >
      <div className={styles["who"]}>
        {buyer ? (
          <>
            <span className={styles["name"]}>{buyer.name}</span>
            <Contact value={buyer.contact} />
          </>
        ) : (
          <span className={styles["name"]}>An order</span>
        )}
        <time className={styles["meta"]} dateTime={order.createdAt}>
          {formatBuffaloDate(order.createdAt, {
            month: "short",
            year: undefined,
            hour: "numeric",
            minute: "2-digit",
          })}
        </time>
      </div>
      <div className={styles["what"]}>
        <span>
          {order.items
            .map((item) => `${item.quantity} × ${item.name}`)
            .join(", ")}
        </span>
        {buyer?.note ? (
          <span className={styles["note"]}>“{buyer.note}”</span>
        ) : null}
      </div>
      <span className={styles["total"]}>{dollars(order.totalCents)}</span>
      <div className={styles["state"]}>
        {/* Only someone who can answer the buyer marks the order. */}
        {buyer && state !== "cancelled" ? (
          <NativeSelect
            aria-label={`Where ${buyer.name}’s order is`}
            value={state}
            disabled={busy}
            onChange={(event) => {
              const next = orderStateSchema.parse(event.target.value);
              void run(() => onMark(order, next));
            }}
          >
            {MARKS.map((each) => (
              <option key={each} value={each}>
                {ORDER_STATE_WORDS[each]}
              </option>
            ))}
          </NativeSelect>
        ) : (
          <StatusWord status={orderIsOver(state) ? "idle" : "queued"}>
            {ORDER_STATE_WORDS[state]}
          </StatusWord>
        )}
        {canDelete ? (
          <ConfirmButton
            label="Delete"
            confirm="Delete this order"
            busy={busy}
            onConfirm={() => void run(() => onDelete(order))}
          />
        ) : null}
      </div>
    </li>
  );
}

/** The one way they gave to reach them, ready to press. */
function Contact({ value }: { value: string }) {
  const href =
    contactKind(value) === "email"
      ? `mailto:${encodeURIComponent(value).replace("%40", "@")}`
      : `tel:${value.replaceAll(/[^\d+]/gu, "")}`;
  return (
    <a className={styles["contact"]} href={href}>
      {value}
    </a>
  );
}
