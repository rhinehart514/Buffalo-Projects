import { jevRunner } from "@/services/jev";

export function inboxExtractionRunner() {
  return jevRunner({ timeout: 15_000, retry: { maxRetries: 1 } });
}
