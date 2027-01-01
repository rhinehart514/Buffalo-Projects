import styles from "./Places.module.css";

import { StatusWord, type TelemetryTone } from "@/components/ui/StatusWord";
import { cn } from "@/lib/utils";
import type { SellingContact, SellingStatus } from "@/selling/contracts";
import { SELLING_STATUS_LABELS } from "@/selling/display";

const STATUS_TONE: Record<SellingStatus, TelemetryTone> = {
  taking: "done",
  later: "queued",
  "doesnt-say": "idle",
  "not-now": "idle",
};

/** Whether it takes new makers, with its date when one is stated. */
export function PlaceStatus({
  status,
  date,
  inRow = false,
}: {
  status: SellingStatus;
  date: string | null;
  /** In a list row, where a phone puts the date on its own line. */
  inRow?: boolean;
}) {
  // "Opens Aug 1" says it all; "Opens later opens Aug 1" says it twice.
  if (status === "later" && date) {
    return (
      <StatusWord status={STATUS_TONE[status]}>
        {date.charAt(0).toUpperCase() + date.slice(1)}
      </StatusWord>
    );
  }
  return (
    <>
      <StatusWord status={STATUS_TONE[status]}>
        {SELLING_STATUS_LABELS[status]}
      </StatusWord>
      {date ? (
        <span className={cn(styles["date"], inRow && styles["rowDate"])}>
          {" "}
          {date}
        </span>
      ) : null}
    </>
  );
}

/** Its published phone and address, one a line, ready to call or write. */
export function AskThem({ contacts }: { contacts: readonly SellingContact[] }) {
  return contacts.map((contact) => (
    <span key={contact.kind} className={styles["contact"]}>
      <a
        href={
          contact.kind === "phone"
            ? `tel:+1${contact.value.replace(/\D/gu, "")}`
            : `mailto:${contact.value}`
        }
      >
        {contact.value}
      </a>
    </span>
  ));
}
