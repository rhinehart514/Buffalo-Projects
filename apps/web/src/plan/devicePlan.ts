"use client";

import { useSyncExternalStore } from "react";
import { z } from "zod";

import { type HeldAnswer, heldAnswerSchema } from "./request";

import { PRODUCTS } from "@/openings/contracts";
import { LEFT_IN_BROWSER } from "@/services/http/pagePerson";

/*
 * A plan someone is following without an account: what they sell, by when, and
 * what came back, on this device only. A project can take it over later.
 */
const KEY = LEFT_IN_BROWSER.sellPlan;
const devicePlanSchema = z.object({
  product: z.enum(PRODUCTS).nullable(),
  by: z.iso.date().nullable(),
  answers: z.array(heldAnswerSchema),
  /** What they call it, once they start keeping it in a project. */
  name: z.string().max(80).default(""),
});
export type DevicePlan = z.infer<typeof devicePlanSchema>;

const NONE: DevicePlan = { product: null, by: null, answers: [], name: "" };
let raw: string | null = null;
let held = NONE;
const listeners = new Set<() => void>();

export function devicePlan(): DevicePlan {
  try {
    const value = window.localStorage.getItem(KEY);
    if (value !== raw) {
      raw = value;
      held =
        devicePlanSchema.safeParse(JSON.parse(value ?? "null")).data ?? NONE;
    }
  } catch {
    // Storage is blocked or unreadable: this visit's own is still held.
  }
  return held;
}

/** Change it; false when the browser kept it for this visit only. */
export function changeDevicePlan(change: Partial<DevicePlan>): boolean {
  held = { ...devicePlan(), ...change };
  let kept = true;
  try {
    const next = JSON.stringify(held);
    window.localStorage.setItem(KEY, next);
    // Only once it is kept: else the old one there reads as a newer change.
    raw = next;
  } catch {
    kept = false;
  }
  listeners.forEach((listener) => listener());
  return kept;
}

export function forgetDevicePlan(): void {
  changeDevicePlan(NONE);
}

export const keepAnswer = (
  answers: readonly HeldAnswer[],
  answer: HeldAnswer,
): HeldAnswer[] => [...answers.filter(({ key }) => key !== answer.key), answer];

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Null until the browser has said what it holds. */
export const useDevicePlan = (): DevicePlan | null =>
  useSyncExternalStore<DevicePlan | null>(subscribe, devicePlan, () => null);
