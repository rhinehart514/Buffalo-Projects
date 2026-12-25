import { jevRunner } from "@/services/jev";

export function inboxExtractionRunner() {
  return jevRunner({ timeout: 15_000, retry: { maxRetries: 1 } });
}

/** A shared page is read while the caller waits, so one short try. */
export function findExtractionRunner() {
  return jevRunner({ timeout: 6_000, retry: { maxRetries: 0 } });
}
