// Browser side of the door: ask for a link, and finish it once opened.

import { z } from "zod";

import {
  DOOR_EMAIL_STORAGE_KEY,
  DOOR_SAID_STORAGE_KEY,
  type CompleteDoorResult,
  type RequestDoorInput,
  type RequestDoorResult,
} from "./contracts";

const sentSchema = z.object({ status: z.literal("sent"), email: z.string() });
const refusedSchema = z.object({ error: z.string() });

export async function requestDoor(
  input: RequestDoorInput,
): Promise<RequestDoorResult> {
  let response: Response;
  try {
    response = await fetch("/api/auth/door", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    });
  } catch {
    return {
      status: "error",
      message: "That didn't send. Check your connection and try again.",
    };
  }
  const body: unknown = await response.json().catch(() => null);
  const sent = sentSchema.safeParse(body);
  if (response.ok && sent.success) {
    return sent.data;
  }
  if (response.status === 429) {
    return {
      status: "error",
      message: "Too many tries. Wait a little, then try again.",
    };
  }
  const refused = refusedSchema.safeParse(body);
  if (response.status === 400 && refused.success) {
    return { status: "error", message: refused.data.error };
  }
  return {
    status: "error",
    message: "That didn't send. Try again in a moment.",
  };
}

export function rememberDoorEmail(email: string): void {
  try {
    window.localStorage.setItem(DOOR_EMAIL_STORAGE_KEY, email);
  } catch {
    /* private window or blocked storage: the field still works */
  }
}

export function recallDoorEmail(): string {
  try {
    return window.localStorage.getItem(DOOR_EMAIL_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

export async function completeDoor(
  idToken: string,
  door: string,
): Promise<CompleteDoorResult> {
  try {
    const response = await fetch("/api/auth/door/complete", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ door }),
    });
    if (response.status === 410) {
      return { status: "expired" };
    }
    return (await response.json()) as CompleteDoorResult;
  } catch {
    return {
      status: "error",
      message: "That didn't go through. Try the link again.",
    };
  }
}

/** Hand the confirmation line to the page the person lands on. */
export function stashDoorSaid(said: string): void {
  try {
    window.sessionStorage.setItem(DOOR_SAID_STORAGE_KEY, said);
  } catch {
    /* the confirmation is a courtesy; the action already happened */
  }
  // The root layout stays mounted across client navigation, so tell the
  // mounted DoorSaid directly as well as leaving it for a full load.
  window.dispatchEvent(new CustomEvent(DOOR_SAID_EVENT, { detail: said }));
}

/** Fired on window when a door finishes; detail is the line to say. */
export const DOOR_SAID_EVENT = "buffalo:door-said";
