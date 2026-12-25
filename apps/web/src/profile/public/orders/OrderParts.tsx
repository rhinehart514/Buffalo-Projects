import { dollars, orderTotal, type OrderedItem } from "@buffalo/schema";

import styles from "./Orders.module.css";

/** What was picked and what it comes to, a line each. */
export function OrderLines({ items }: { items: readonly OrderedItem[] }) {
  return (
    <ul className={styles["lines"]}>
      {items.map((item) => (
        <li key={item.name}>
          <span>
            {item.quantity} × {item.name}
          </span>
          <span className={styles["money"]}>
            {dollars(item.priceCents * item.quantity)}
          </span>
        </li>
      ))}
      <li className={styles["total"]}>
        <span>Total</span>
        <span className={styles["money"]}>{dollars(orderTotal(items))}</span>
      </li>
    </ul>
  );
}

/** How to get it and how to pay, in the maker's own words. The link says where it goes. */
export function GetAndPay({
  howToGet,
  payNote,
  payUrl,
}: {
  howToGet: string;
  payNote: string;
  payUrl: string | null;
}) {
  return (
    <>
      {howToGet ? (
        <section className={styles["part"]} aria-labelledby="get">
          <h2 id="get">How to get it</h2>
          <p className={styles["words"]}>{howToGet}</p>
        </section>
      ) : null}
      {payNote || payUrl ? (
        <section className={styles["part"]} aria-labelledby="pay">
          <h2 id="pay">How to pay</h2>
          {payNote ? <p className={styles["words"]}>{payNote}</p> : null}
          {payUrl ? (
            <p>
              <a href={payUrl} rel="noopener noreferrer" target="_blank">
                Pay on {new URL(payUrl).hostname}
              </a>
            </p>
          ) : null}
          <p className={styles["quiet"]}>
            You pay them directly. Buffalo Projects never takes payments.
          </p>
        </section>
      ) : null}
    </>
  );
}
