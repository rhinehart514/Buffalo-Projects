"use client";

import {
  dollars,
  ORDER_LIMITS,
  orderInputSchema,
  type OrderInput,
  type OrderItem,
} from "@buffalo/schema";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { GetAndPay, OrderLines } from "./OrderParts";
import styles from "./Orders.module.css";

import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Minus, Plus } from "@/icons";
import { whyFailed } from "@/lib/http/whyFailed";
import { LinkBrand } from "@/profile/public/record/LinkBrand";
import type { OpenPageAnswer } from "@/projectRecord/orderContract";
import { formatBuffaloDate, todayIso } from "@/time/buffaloDate";

/*
 * An order page as a buyer opens it: pick, say who you are, read exactly what
 * goes and to whom, send. The key made here is the buyer's own private link:
 * pressing Send twice, or again after a lost answer, is still one order.
 */

type View =
  | { readonly status: "loading" | "gone" | "failed" }
  | { readonly status: "ready"; readonly open: OpenPageAnswer["open"] };

function newKey(): string {
  const bytes = window.crypto.getRandomValues(new Uint8Array(24));
  return window
    .btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_");
}

export function OrderScreen({ token }: { token: string }) {
  const router = useRouter();
  const [view, setView] = useState<View>({ status: "loading" });
  const [picked, setPicked] = useState<Readonly<Record<string, number>>>({});
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [note, setNote] = useState("");
  const [website, setWebsite] = useState("");
  const [key] = useState(newKey);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const path = `/api/order/${token}`;

  const load = useCallback(async () => {
    const response = await fetch(path, { cache: "no-store" });
    if (response.status === 404) {
      setView({ status: "gone" });
      return;
    }
    if (!response.ok) {
      throw new Error("It didn’t load.");
    }
    // SAFETY: our own route returns this shape.
    const body = (await response.json()) as OpenPageAnswer;
    setView({ status: "ready", open: body.open });
  }, [path]);

  const open = useCallback(() => {
    setView({ status: "loading" });
    void load().catch(() => setView({ status: "failed" }));
  }, [load]);
  useEffect(open, [open]);

  if (view.status !== "ready") {
    return (
      <div>
        <LinkBrand />
        {view.status === "loading" ? (
          <p className="text-body text-ink-2">Opening…</p>
        ) : view.status === "gone" ? (
          <>
            <h1 className="text-page text-ink">This link isn’t open</h1>
            <p className="mt-3 text-read text-ink-2">
              It was mistyped, or whoever sent it made a new one. Ask them for
              the link they use now.
            </p>
          </>
        ) : (
          <p className="text-body text-ink" role="alert">
            The page didn’t load.{" "}
            <Button variant="link" size="sm" onClick={open}>
              Try again
            </Button>
          </p>
        )}
      </div>
    );
  }
  if (!view.open) {
    return (
      <div>
        <LinkBrand />
        <h1 className="text-page text-ink">Not taking orders right now</h1>
        <p className="mt-3 text-read text-ink-2">
          This page is closed. The same link works again if they open it.
        </p>
      </div>
    );
  }

  const { projectName, page } = view.open;
  const over = page.lastDay !== null && todayIso() > page.lastDay;
  const items = page.items.flatMap(({ id, name, priceCents, soldOut }) => {
    const quantity = soldOut ? 0 : (picked[id] ?? 0);
    return quantity ? [{ id, name, priceCents, quantity }] : [];
  });

  async function send() {
    const input = {
      key,
      items,
      name,
      contact,
      note,
      website,
    } satisfies OrderInput;
    const checked = orderInputSchema.safeParse(input);
    if (!checked.success) {
      setProblem(checked.error.issues[0]?.message ?? "Check the order.");
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      const response = await fetch(path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(input),
      });
      if (!response.ok) {
        // SAFETY: our own route answers { error }; anything else reads as {}.
        const answer = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        if (response.status === 409) {
          // The page moved on: show it as it is now, with what they typed.
          await load().catch(() => undefined);
        }
        throw new Error(answer.error ?? "It didn’t send. Try again.");
      }
      router.push(`/order/yours/${key}`);
    } catch (error) {
      setProblem(
        error instanceof Error
          ? whyFailed(error.message)
          : "It didn’t send. Try again.",
      );
      setBusy(false);
    }
  }

  return (
    <article>
      <LinkBrand />
      <h1 className="text-page break-words text-ink">{page.title}</h1>
      <p className="mt-2 text-body break-words text-ink-2">
        From {projectName}
        {page.lastDay && !over
          ? ` · Order by ${formatBuffaloDate(page.lastDay, { weekday: "long", year: undefined })}`
          : ""}
      </p>
      {page.about ? (
        <p className="mt-4 text-read break-words whitespace-pre-line text-ink">
          {page.about}
        </p>
      ) : null}
      {over && page.lastDay ? (
        <p className="mt-4 text-read font-medium text-ink">
          The last day to order was{" "}
          {formatBuffaloDate(page.lastDay, { year: undefined })}.
        </p>
      ) : null}

      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <section className={styles["part"]} aria-labelledby="items">
          <h2 id="items">What you can order</h2>
          <ul className={styles["items"]}>
            {page.items.map((item) => (
              <ItemRow
                key={item.id}
                item={item}
                quantity={picked[item.id] ?? 0}
                closed={over}
                onChange={(quantity) =>
                  setPicked((held) => ({ ...held, [item.id]: quantity }))
                }
              />
            ))}
          </ul>
        </section>

        <GetAndPay {...page} />

        {over ? null : (
          <>
            <section className={styles["part"]} aria-labelledby="you">
              <h2 id="you">You</h2>
              <Field.Root className="mt-1">
                <Field.Label>Your name</Field.Label>
                <Input
                  autoComplete="name"
                  maxLength={ORDER_LIMITS.buyerName}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </Field.Root>
              <Field.Root className="mt-2">
                <Field.Label>Email or phone, one is enough</Field.Label>
                <Input
                  autoComplete="email"
                  maxLength={ORDER_LIMITS.contact}
                  value={contact}
                  onChange={(event) => setContact(event.target.value)}
                />
              </Field.Root>
              <Field.Root className="mt-2">
                <Field.Label>Note (optional)</Field.Label>
                <Textarea
                  rows={2}
                  maxLength={ORDER_LIMITS.buyerNote}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
              </Field.Root>
              <div className={styles["trap"]} aria-hidden="true">
                <label>
                  Website
                  <Input
                    name="website"
                    tabIndex={-1}
                    autoComplete="off"
                    value={website}
                    onChange={(event) => setWebsite(event.target.value)}
                  />
                </label>
              </div>
            </section>

            <section className={styles["part"]} aria-labelledby="sends">
              <h2 id="sends">What gets sent</h2>
              {items.length ? (
                <OrderLines items={items} />
              ) : (
                <p className={styles["quiet"]}>Nothing picked yet.</p>
              )}
              <dl className={styles["sent"]}>
                <dt>To</dt>
                <dd>The people who run {projectName}</dd>
                <dt>Your name</dt>
                <dd>{name.trim() || "—"}</dd>
                <dt>Reach you at</dt>
                <dd>{contact.trim() || "—"}</dd>
                {note.trim() ? (
                  <>
                    <dt>Note</dt>
                    <dd>{note.trim()}</dd>
                  </>
                ) : null}
              </dl>
              {problem ? (
                <p className="mt-2 text-error-ink" role="alert">
                  {problem}
                </p>
              ) : null}
              <div className={styles["moves"]}>
                <Button
                  type="submit"
                  size="lg"
                  className="mt-2"
                  disabled={busy || !items.length}
                  status={busy ? "pending" : undefined}
                >
                  Send order
                </Button>
              </div>
              <p className={styles["quiet"]}>
                Next you get a private link to follow, cancel or delete it. No
                account, and we send you no email.
              </p>
            </section>
          </>
        )}
      </form>
    </article>
  );
}

function ItemRow({
  item,
  quantity,
  closed,
  onChange,
}: {
  item: OrderItem;
  quantity: number;
  closed: boolean;
  onChange: (quantity: number) => void;
}) {
  return (
    <li>
      <span className={styles["what"]}>
        <span className={styles["name"]}>{item.name}</span>
        <span className={styles["money"]}>{dollars(item.priceCents)}</span>
        {item.note ? (
          <span className={styles["quiet"]}>{item.note}</span>
        ) : null}
      </span>
      {item.soldOut ? (
        <span className={styles["quiet"]}>Sold out</span>
      ) : closed ? null : (
        <span className={styles["count"]} role="group" aria-label={item.name}>
          <Button
            variant="outline"
            size="icon"
            aria-label={`One less ${item.name}`}
            disabled={quantity === 0}
            onClick={() => onChange(quantity - 1)}
          >
            <Minus size={16} aria-hidden="true" />
          </Button>
          <output>{quantity}</output>
          <Button
            variant="outline"
            size="icon"
            aria-label={`One more ${item.name}`}
            disabled={quantity >= ORDER_LIMITS.quantity}
            onClick={() => onChange(quantity + 1)}
          >
            <Plus size={16} aria-hidden="true" />
          </Button>
        </span>
      )}
    </li>
  );
}
