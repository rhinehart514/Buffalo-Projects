"use client";

import { useState } from "react";

import styles from "./Saved.module.css";
import { type ImportOutcome, useDeviceImport, type useSaved } from "./useSaved";

import { Button } from "@/components/ui/Button";
import { counted } from "@/lib/counted";

const things = (count: number) => counted(count, "saved item", "saved items");

function outcomeWords(outcome: ImportOutcome): string {
  const words = [
    outcome.imported && `${things(outcome.imported)} added to your account`,
    outcome.alreadySaved &&
      `${things(outcome.alreadySaved)} already in your account`,
    outcome.unavailable &&
      `${things(outcome.unavailable)} kept in this browser because the listing is gone`,
    outcome.failed && `${things(outcome.failed)} could not be added. Try again`,
  ].filter(Boolean);
  return words.length ? `${words.join(". ")}.` : "No saved items were added.";
}

/**
 * Signed in with saves still on this device: add them to the account, or
 * leave them here. On the map and on Saved.
 */
export function DeviceSavesOffer({
  saves,
}: {
  saves: Pick<
    ReturnType<typeof useSaved>,
    "device" | "loading" | "error" | "importSaves"
  >;
}) {
  const offer = useDeviceImport(saves);
  const [said, setSaid] = useState<string | null>(null);
  if (!offer) {
    return said ? (
      <p className={styles["offer"]} role="status">
        {said}
      </p>
    ) : null;
  }
  const { count, unavailableCount, status } = offer;
  const importing = status === "importing";
  return (
    <div
      className={styles["offer"]}
      role="region"
      aria-label="Browser saved items"
    >
      <strong>{count.toLocaleString("en-US")} saved on this browser</strong>
      {unavailableCount < count ? (
        <p>Add them to your account to have them wherever you sign in.</p>
      ) : null}
      {said || importing ? (
        <p role="status">
          {importing ? "Adding saved items to your account…" : said}
        </p>
      ) : null}
      <div className={styles["choices"]}>
        {unavailableCount < count || status === "error" ? (
          <Button
            size="sm"
            status={importing ? "pending" : "idle"}
            onClick={() =>
              void offer
                .importAll()
                .then((outcome) => setSaid(outcomeWords(outcome)))
            }
          >
            {status === "error" ? "Try again" : "Add to my account"}
          </Button>
        ) : null}
        {unavailableCount ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              offer.forgetUnavailable();
              setSaid(`${things(unavailableCount)} removed from this browser.`);
            }}
          >
            Remove from browser
          </Button>
        ) : null}
        <Button
          variant="ghost"
          size="sm"
          disabled={importing}
          onClick={() => {
            offer.keepOnDevice();
            setSaid(null);
          }}
        >
          Not now
        </Button>
      </div>
    </div>
  );
}
