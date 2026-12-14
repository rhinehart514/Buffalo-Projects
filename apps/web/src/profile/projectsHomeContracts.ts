import type { RecordStage } from "@buffalo/schema";

/** A pasted address, read once before there is an account. */
export type DoorCheck =
  | {
      readonly status: "checked";
      readonly name: string;
      readonly address: string;
      readonly stage: RecordStage;
      /** What would move it to the next Stage; null once Paid. */
      readonly next: string | null;
      readonly lines: readonly {
        readonly text: string;
        readonly tone: "good" | "problem" | "fact";
        readonly source: string;
      }[];
    }
  | { readonly status: "refused"; readonly message: string };

/**
 * Whether what was typed is an address to read rather than an idea in words:
 * one token with a dot or an owner/name. The server decides for real.
 */
export function looksLikeAddress(said: string): boolean {
  const text = said.trim();
  return (
    text.length > 0 &&
    !/\s/u.test(text) &&
    (/^[\w.-]+\/[\w.-]+$/u.test(text) || /\.[a-z]{2,}/iu.test(text))
  );
}
