// Browser side of the door: ask for a link. Stub until the door owner wires
// it to POST /api/auth/door.

import type { RequestDoorInput, RequestDoorResult } from "./contracts";

export async function requestDoor(input: RequestDoorInput): Promise<RequestDoorResult> {
  const response = await fetch("/api/auth/door", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    return { status: "error", message: "That didn't send. Try again in a moment." };
  }
  return (await response.json()) as RequestDoorResult;
}
