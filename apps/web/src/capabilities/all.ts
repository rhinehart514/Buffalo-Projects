import type { Capability } from "@/kernel/contract";
import { capabilityOpen } from "@/kernel/gate";
import { createKernel, type Kernel } from "@/kernel/kernel";
import { findPlacesToSell } from "@/selling/capability";

/** Every capability there is. Adding one is a line here; no way in names it. */
export const CAPABILITIES: readonly Capability[] = [findPlacesToSell];

/** The capabilities whose gate is open, ready to call. */
export function openKernel(today?: () => string): Kernel {
  return createKernel({
    capabilities: CAPABILITIES.filter(({ name }) => capabilityOpen(name)),
    ...(today ? { today } : {}),
  });
}
