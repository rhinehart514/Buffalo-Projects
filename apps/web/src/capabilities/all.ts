import { findingCapabilities } from "./finding";

import { searchFundingByNeed } from "@/funding/capability";
import type { Capability } from "@/kernel/contract";
import { capabilityOpen } from "@/kernel/gate";
import { createMemoryKeep, type Keep } from "@/kernel/keep";
import { createKernel, type Kernel } from "@/kernel/kernel";
import { findPlacesToSell } from "@/selling/capability";

/** Every capability there is. Adding one is a line here; no way in names it. */
export const CAPABILITIES: readonly Capability[] = [
  findPlacesToSell,
  searchFundingByNeed,
];

/** One memory for this server, kept through a dev reload. */
const shared: typeof globalThis & { capabilityKeep?: Keep } = globalThis;

/**
 * What is remembered lives in one server's memory, and Cloud Run (K_SERVICE)
 * runs several. Until they share a store, only what reads opens there.
 */
const remembers = () => !process.env["K_SERVICE"];

/** The capabilities whose gate is open, ready to call. */
export function openKernel(today?: () => string): Kernel {
  const open = [...CAPABILITIES, ...findingCapabilities(() => kernel)].filter(
    ({ name, effect }) =>
      capabilityOpen(name) && (effect === "reads" || remembers()),
  );
  shared.capabilityKeep ??= createMemoryKeep();
  const kernel = createKernel({
    capabilities: open,
    keep: shared.capabilityKeep,
    ...(today ? { today } : {}),
  });
  return kernel;
}
