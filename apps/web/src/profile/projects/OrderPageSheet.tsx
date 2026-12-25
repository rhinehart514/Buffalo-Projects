"use client";

import {
  ORDER_LIMITS,
  orderPageInputSchema,
  type OrderPageContent,
  type OrderPageInput,
} from "@buffalo/schema";
import { useState } from "react";

import styles from "./OrderPageSheet.module.css";
import type { useOrders } from "./ordersClient";

import { say } from "@/components/patterns/Say/say";
import { Sheet, sheet } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Copy, Plus, X } from "@/icons";
import { whyFailed } from "@/lib/http/whyFailed";
import type {
  OrderPageAnswer,
  OrderPageRead,
} from "@/projectRecord/orderContract";
import { todayIso } from "@/time/buffaloDate";

/*
 * An owner writes the order page and opens it. What an agent drafted shows
 * here first, and opening sends exactly what is on this sheet, so no buyer
 * sees a page its owner didn't. Money never passes through here: how to pay
 * is the owner's own words and link.
 */

/** The state's own page for food made at home, read 2026-12-25. We never say who qualifies. */
const HOME_FOOD_RULES =
  "https://agriculture.ny.gov/food-safety/home-processing";

export function copyLink(link: string) {
  void navigator.clipboard.writeText(link).then(
    () => say({ look: "toast", text: "Link copied", irreversible: true }),
    () =>
      say({
        look: "toast",
        tone: "failed",
        text: "It didn’t copy. Open the order page and copy it there.",
        irreversible: true,
      }),
  );
}

/** An item as it is typed: the price stays words until it is sent. */
interface TypedItem {
  readonly key: string;
  readonly id?: string | undefined;
  readonly name: string;
  readonly price: string;
  readonly note: string;
  readonly soldOut: boolean;
}

interface Typed extends Omit<OrderPageContent, "items" | "lastDay" | "payUrl"> {
  readonly items: readonly TypedItem[];
  readonly lastDay: string;
  readonly payUrl: string;
}

const blankItem = (): TypedItem => ({
  key: globalThis.crypto.randomUUID(),
  name: "",
  price: "",
  note: "",
  soldOut: false,
});

function typedFrom(draft: OrderPageContent | undefined): Typed {
  return {
    title: draft?.title ?? "",
    about: draft?.about ?? "",
    howToGet: draft?.howToGet ?? "",
    lastDay: draft?.lastDay ?? "",
    payNote: draft?.payNote ?? "",
    payUrl: draft?.payUrl ?? "",
    items: draft?.items.map(({ priceCents, ...item }) => ({
      ...item,
      key: item.id,
      price: (priceCents / 100).toFixed(2),
    })) ?? [blankItem()],
  };
}

/** "$1,200.50" is 1200.5; anything that isn't a price is NaN, which the schema refuses in words. */
function priceOf(typed: string): number {
  const plain = typed.replaceAll(/[$,\s]/gu, "");
  return plain ? Number(plain) : Number.NaN;
}

function inputOf(typed: Typed): OrderPageInput {
  return {
    title: typed.title,
    about: typed.about,
    howToGet: typed.howToGet,
    lastDay: typed.lastDay || null,
    payNote: typed.payNote,
    payUrl: typed.payUrl.trim() || null,
    items: typed.items.map(({ id, name, price, note, soldOut }) => ({
      id: id || undefined,
      name,
      price: priceOf(price),
      note,
      soldOut,
    })),
  };
}

export function OrderPageSheet({
  read,
  moves,
  onClose,
}: {
  read: OrderPageAnswer;
  moves: Pick<
    ReturnType<typeof useOrders>,
    "saveDraft" | "move" | "removePage"
  >;
  onClose: () => void;
}) {
  const { page } = read;
  const isOpen = Boolean(page?.live);
  const [typed, setTyped] = useState(() => typedFrom(page?.draft));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);

  const set = (next: Partial<Typed>) =>
    setTyped((held) => ({ ...held, ...next }));
  const setItem = (key: string, next: Partial<TypedItem>) =>
    setTyped((held) => ({
      ...held,
      items: held.items.map((item) =>
        item.key === key ? { ...item, ...next } : item,
      ),
    }));

  async function run(
    move: () => Promise<OrderPageRead | void>,
    after: (read: OrderPageRead | void) => void,
  ) {
    setBusy(true);
    setProblem(null);
    try {
      after(await move());
    } catch (error) {
      setProblem(
        error instanceof Error
          ? whyFailed(error.message)
          : "That didn’t save. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  const finish = (text: string) => () => {
    say({ look: "toast", tone: "done", text, irreversible: true });
    onClose();
  };

  function save(open: boolean) {
    const input = inputOf(typed);
    const checked = orderPageInputSchema.safeParse(input);
    if (!checked.success) {
      setProblem(checked.error.issues[0]?.message ?? "Check the page.");
      return;
    }
    if (!open) {
      void run(() => moves.saveDraft(input), finish("Draft saved"));
      return;
    }
    void run(
      () => moves.move({ move: "open", page: input }),
      isOpen
        ? finish("Order page changed")
        : (opened) => setLink(opened?.page?.url ?? null),
    );
  }

  if (link) {
    return (
      <Sheet title="Send people this link" onClose={onClose}>
        <div className={sheet["body"]}>
          <p className={styles["lead"]}>
            Your order page is open. Anyone with this link can order, with no
            account. Nobody finds it unless you send it.
          </p>
          <div className={styles["copy"]}>
            <Input readOnly value={link} aria-label="Order page link" />
            <Button variant="secondary" onClick={() => copyLink(link)}>
              <Copy size={16} aria-hidden="true" />
              Copy
            </Button>
          </div>
        </div>
        <div className={sheet["foot"]}>
          <p className={sheet["promise"]} />
          <Button onClick={onClose}>Done</Button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet title="Order page" onClose={onClose} locked={busy}>
      <form
        className={sheet["composer"]}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          save(true);
        }}
      >
        <div className={sheet["body"]}>
          {isOpen && page?.changed ? (
            <p className={styles["quiet"]}>
              This has changes buyers don’t see yet. Look it over before you
              save.
            </p>
          ) : null}
          <Field.Root>
            <Field.Label>Title</Field.Label>
            <Input
              value={typed.title}
              maxLength={ORDER_LIMITS.title}
              placeholder="Saturday bread"
              onChange={(event) => set({ title: event.target.value })}
            />
          </Field.Root>
          <Field.Root>
            <Field.Label>About it (optional)</Field.Label>
            <Textarea
              rows={2}
              value={typed.about}
              maxLength={ORDER_LIMITS.about}
              onChange={(event) => set({ about: event.target.value })}
            />
          </Field.Root>

          <fieldset className={styles["items"]}>
            <legend className={styles["label"]}>What people can order</legend>
            <ul>
              {typed.items.map((item, index) => (
                <ItemFields
                  key={item.key}
                  item={item}
                  number={index + 1}
                  onChange={(next) => setItem(item.key, next)}
                  onRemove={
                    typed.items.length > 1
                      ? () =>
                          set({
                            items: typed.items.filter(
                              ({ key }) => key !== item.key,
                            ),
                          })
                      : null
                  }
                />
              ))}
            </ul>
            {typed.items.length < ORDER_LIMITS.items ? (
              <Button
                className={styles["add"]}
                variant="ghost"
                size="sm"
                icon="start"
                onClick={() => set({ items: [...typed.items, blankItem()] })}
              >
                <Plus size={16} aria-hidden="true" />
                Add an item
              </Button>
            ) : null}
            <p className={styles["quiet"]}>
              Selling food you make at home? New York State has rules for it.{" "}
              <a href={HOME_FOOD_RULES} rel="noreferrer" target="_blank">
                Read the state’s home processor page
              </a>
            </p>
          </fieldset>

          <Field.Root>
            <Field.Label>How people get it</Field.Label>
            <Textarea
              rows={2}
              value={typed.howToGet}
              maxLength={ORDER_LIMITS.howToGet}
              placeholder="Where and when to pick it up, or how you deliver"
              onChange={(event) => set({ howToGet: event.target.value })}
            />
          </Field.Root>
          <Field.Root>
            <Field.Label>Last day to order (optional)</Field.Label>
            <Input
              type="date"
              value={typed.lastDay}
              onChange={(event) => set({ lastDay: event.target.value })}
            />
            {typed.lastDay && typed.lastDay < todayIso() ? (
              <Field.Description>
                That day has passed, so nobody can order.
              </Field.Description>
            ) : null}
          </Field.Root>
          <Field.Root>
            <Field.Label>How to pay (optional)</Field.Label>
            <Input
              value={typed.payNote}
              maxLength={ORDER_LIMITS.payNote}
              placeholder="Cash at pickup, or pay online"
              onChange={(event) => set({ payNote: event.target.value })}
            />
          </Field.Root>
          <Field.Root>
            <Field.Label>Your payment link (optional)</Field.Label>
            <Input
              type="url"
              value={typed.payUrl}
              maxLength={ORDER_LIMITS.payUrl}
              placeholder="https://"
              onChange={(event) => set({ payUrl: event.target.value })}
            />
            <Field.Description>
              Your own page, such as Stripe, Square, Venmo or PayPal. People pay
              you there. We never take money, and can’t tell you who paid.
            </Field.Description>
          </Field.Root>

          {page ? (
            <div className={styles["moves"]}>
              {isOpen ? (
                <>
                  <ConfirmButton
                    label="Stop taking orders"
                    confirm="Close the page"
                    keep="Keep it open"
                    busy={busy}
                    onConfirm={() =>
                      void run(
                        () => moves.move({ move: "close" }),
                        finish("Order page closed"),
                      )
                    }
                  />
                  <ConfirmButton
                    label="Make a new link"
                    confirm="End the old link"
                    busy={busy}
                    onConfirm={() =>
                      void run(
                        () => moves.move({ move: "new-link" }),
                        (moved) => setLink(moved?.page?.url ?? null),
                      )
                    }
                  />
                </>
              ) : null}
              <ConfirmButton
                label="Delete page"
                confirm={
                  read.orders.length
                    ? `Delete it and ${read.orders.length === 1 ? "its order" : `all ${read.orders.length} orders`}`
                    : "Delete the page"
                }
                busy={busy}
                onConfirm={() =>
                  void run(moves.removePage, finish("Order page deleted"))
                }
              />
            </div>
          ) : null}
        </div>
        <div className={sheet["foot"]}>
          {problem ? (
            <p className={styles["problem"]} role="alert">
              {problem}
            </p>
          ) : (
            <p className={sheet["promise"]}>
              Anyone you send the link to sees it.
            </p>
          )}
          {isOpen ? null : (
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => save(false)}
            >
              Save draft
            </Button>
          )}
          <Button
            type="submit"
            disabled={busy}
            status={busy ? "pending" : undefined}
          >
            {isOpen ? "Save changes" : "Open it"}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

function ItemFields({
  item,
  number,
  onChange,
  onRemove,
}: {
  item: TypedItem;
  number: number;
  onChange: (next: Partial<TypedItem>) => void;
  /** Null for the only one: a page has something on it. */
  onRemove: (() => void) | null;
}) {
  return (
    <li className={styles["item"]}>
      <Input
        aria-label={`Item ${number}`}
        placeholder="Sourdough loaf"
        maxLength={ORDER_LIMITS.name}
        value={item.name}
        onChange={(event) => onChange({ name: event.target.value })}
      />
      <Input
        aria-label={`Price of item ${number}, in dollars`}
        placeholder="$"
        inputMode="decimal"
        maxLength={12}
        value={item.price}
        onChange={(event) => onChange({ price: event.target.value })}
      />
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Remove item ${number}`}
        disabled={!onRemove}
        onClick={() => onRemove?.()}
      >
        <X size={16} aria-hidden="true" />
      </Button>
      <Input
        aria-label={`Note on item ${number}`}
        placeholder="Note (optional)"
        maxLength={ORDER_LIMITS.note}
        value={item.note}
        onChange={(event) => onChange({ note: event.target.value })}
      />
      <Checkbox
        className={styles["soldOut"]}
        label="Sold out"
        checked={item.soldOut}
        onCheckedChange={(soldOut) => onChange({ soldOut })}
      />
    </li>
  );
}
