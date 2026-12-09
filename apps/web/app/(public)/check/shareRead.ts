import {
  checkAddress,
  type AddressCheck,
} from "@/projectRecord/check/addressCheck";
import { stageWords } from "@/projectRecord/check/productState";

/**
 * One address's check for its link preview and README badge. checkAddress
 * remembers recent checks and keeps an hourly budget, so a card or badge
 * fetched by many readers reuses one read instead of running a new one.
 */
export async function readCheckForShare(
  url: URL,
): Promise<AddressCheck | null> {
  const address = url.searchParams.get("address")?.trim().slice(0, 500) ?? "";
  if (!address) {
    return null;
  }
  const result = await checkAddress(address).catch(() => null);
  return result?.status === "checked" ? result.check : null;
}

/**
 * "Live", or "Building · quiet". Cards and badges are cached for hours, so
 * they carry the check's date, never a relative "answered 6 h ago".
 */
export function checkStageLine(check: AddressCheck): string {
  return stageWords(check.stage);
}

/** The /check page for an address, the link a card or badge points back to. */
export function checkPath(address: string): string {
  return `/check?address=${encodeURIComponent(address)}`;
}
