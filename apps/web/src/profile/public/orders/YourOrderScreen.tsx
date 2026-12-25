"use client";

import { orderIsOver, type OrderState } from "@buffalo/schema";
import { useCallback, useEffect, useState } from "react";

import { GetAndPay, OrderLines } from "./OrderParts";
import styles from "./Orders.module.css";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Copy } from "@/icons";
import { whyFailed } from "@/lib/http/whyFailed";
import { LinkBrand } from "@/profile/public/record/LinkBrand";
import type { YourOrder } from "@/projectRecord/orderContract";
import { formatBuffaloDate } from "@/time/buffaloDate";

/*
 * A buyer's own order, on the private link they keep: the same screen right
 * after sending and every time they come back. Where it is, what was sent,
 * cancel and delete. It never says an order is paid: nobody here knows.
 */

type View =
  | { readonly status: "loading" | "gone" | "deleted" | "failed" }
  | { readonly status: "ready"; readonly order: YourOrder };

/** What the maker last marked, said to the buyer. */
const SAID: Readonly<Record<OrderState, { title: string; line: string }>> = {
  new: {
    title: "Order sent",
    line: "They can see it. This page changes when they answer.",
  },
  accepted: { title: "Order accepted", line: "They’re on it." },
  ready: { title: "Your order is ready", line: "See how to get it below." },
  done: { title: "Order done", line: "They marked it done." },
  "turned-down": {
    title: "Order turned down",
    line: "They can’t take this one.",
  },
  cancelled: { title: "Order cancelled", line: "You cancelled it." },
};

export function YourOrderScreen({ token }: { token: string }) {
  const [view, setView] = useState<View>({ status: "loading" });
  const [asking, setAsking] = useState<"cancel" | "delete" | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const path = `/api/order/yours/${token}`;

  const read = useCallback(
    async (init: RequestInit) => {
      const response = await fetch(path, { cache: "no-store", ...init });
      if (response.status === 404) {
        setView({ status: "gone" });
        return;
      }
      // SAFETY: our own route answers { order } or { error }; anything else
      // becomes {} and reads as a failure below.
      const answer = (await response.json().catch(() => ({}))) as {
        order?: YourOrder;
        error?: string;
      };
      if (!response.ok || !answer.order) {
        throw new Error(answer.error ?? "That didn’t work. Try again.");
      }
      setView({ status: "ready", order: answer.order });
    },
    [path],
  );

  const open = useCallback(() => {
    setView({ status: "loading" });
    void read({}).catch(() => setView({ status: "failed" }));
  }, [read]);
  useEffect(open, [open]);
  useEffect(
    () => setLink(`${window.location.origin}/order/yours/${token}`),
    [token],
  );

  async function move(run: () => Promise<void>) {
    setBusy(true);
    setProblem(null);
    try {
      await run();
      setAsking(null);
    } catch (error) {
      setProblem(
        error instanceof Error
          ? whyFailed(error.message)
          : "That didn’t work. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  const cancel = () =>
    move(() =>
      read({
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ state: "cancelled" }),
      }),
    );
  const remove = () =>
    move(async () => {
      const response = await fetch(path, { method: "DELETE" });
      if (!response.ok) {
        throw new Error("It isn’t deleted yet. Try again.");
      }
      setView({ status: "deleted" });
    });

  if (view.status !== "ready") {
    return (
      <div>
        <LinkBrand />
        {view.status === "loading" ? (
          <p className="text-body text-ink-2">Opening…</p>
        ) : view.status === "failed" ? (
          <p className="text-body text-ink" role="alert">
            Your order didn’t load.{" "}
            <Button variant="link" size="sm" onClick={open}>
              Try again
            </Button>
          </p>
        ) : (
          <>
            <h1 className="text-page text-ink">
              {view.status === "deleted"
                ? "Order deleted"
                : "This order isn’t here"}
            </h1>
            <p className="mt-3 text-read text-ink-2">
              {view.status === "deleted"
                ? "Your name, how to reach you and the order are gone from Buffalo Projects."
                : "The link was mistyped, or the order was deleted."}
            </p>
          </>
        )}
      </div>
    );
  }

  const { order } = view;
  const over = orderIsOver(order.state);

  return (
    <article>
      <LinkBrand />
      <h1 className="text-page text-ink">{SAID[order.state].title}</h1>
      <p className="mt-2 text-read text-ink-2" role="status">
        {SAID[order.state].line}
      </p>

      {over ? null : (
        <section className={styles["part"]} aria-labelledby="keep">
          <h2 id="keep">Keep this link</h2>
          <p>It’s the only way back to your order. We don’t email it to you.</p>
          <div className={styles["copy"]}>
            <Input readOnly value={link} aria-label="Your order’s link" />
            <Button
              variant="secondary"
              onClick={() =>
                void navigator.clipboard.writeText(link).then(
                  () => setCopied("Copied"),
                  () => setCopied("Select it and copy"),
                )
              }
            >
              <Copy size={16} aria-hidden="true" />
              Copy
            </Button>
          </div>
          <p className={styles["quiet"]} role="status">
            {copied}
          </p>
        </section>
      )}

      <section className={styles["part"]} aria-labelledby="order">
        <h2 id="order">{order.title}</h2>
        <OrderLines items={order.items} />
        <dl className={styles["sent"]}>
          <dt>Sent to</dt>
          <dd>The people who run {order.projectName}</dd>
          <dt>Sent</dt>
          <dd>{formatBuffaloDate(order.createdAt)}</dd>
          <dt>Your name</dt>
          <dd>{order.name}</dd>
          <dt>Reach you at</dt>
          <dd>{order.contact}</dd>
          {order.note ? (
            <>
              <dt>Note</dt>
              <dd>{order.note}</dd>
            </>
          ) : null}
        </dl>
      </section>

      {over ? null : <GetAndPay {...order} />}

      <section className={styles["part"]} aria-labelledby="change">
        <h2 id="change">Change your mind</h2>
        {asking ? (
          <>
            <p>
              {asking === "cancel"
                ? "Cancel this order? They’ll see it’s cancelled."
                : over
                  ? "Delete it? Your name, how to reach you and the order go for good."
                  : "Delete it? They lose the order, your name and how to reach you, and aren’t told."}
            </p>
            <div className={styles["moves"]}>
              <Button
                variant="destructive"
                disabled={busy}
                status={busy ? "pending" : undefined}
                onClick={() => void (asking === "cancel" ? cancel() : remove())}
              >
                {asking === "cancel" ? "Cancel order" : "Delete order"}
              </Button>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => setAsking(null)}
              >
                Keep it
              </Button>
            </div>
          </>
        ) : (
          <div className={styles["moves"]}>
            {over ? null : (
              <Button variant="outline" onClick={() => setAsking("cancel")}>
                Cancel order
              </Button>
            )}
            <Button variant="outline" onClick={() => setAsking("delete")}>
              Delete order
            </Button>
          </div>
        )}
        {problem ? (
          <p className="text-error-ink" role="alert">
            {problem}
          </p>
        ) : null}
        <p className={styles["quiet"]}>
          {over
            ? "It’s deleted by itself 60 days after it ended."
            : "It’s deleted by itself 60 days after it’s done, turned down or cancelled."}
        </p>
      </section>
    </article>
  );
}
