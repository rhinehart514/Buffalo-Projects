"use client";

import { PRODUCT_LABELS } from "@/openings/contracts";
import {
  changeDevicePlan,
  devicePlan,
  forgetDevicePlan,
} from "@/plan/devicePlan";
import type { HeldAnswer } from "@/plan/request";
import type { ScoutLookInput, ScoutMove } from "@/scout/contracts";
import { clientRequest } from "@/services/http/clientRequest";

/* A plan followed on a device with no account, taken into a private project. */

/**
 * Someone who started at /sell with no account keeps what already came back.
 * One the project can't hold stays on the device, so nothing is lost.
 */
export async function takeOver(
  product: ScoutLookInput["product"] | null,
  move: (answer: ScoutMove) => Promise<void>,
) {
  const held = devicePlan();
  if (!held.product || held.product !== product) {
    return;
  }
  const left: HeldAnswer[] = [];
  for (const answer of held.answers) {
    const { title: _, organization: __, ...said } = answer;
    try {
      await move(said);
    } catch {
      left.push(answer);
    }
  }
  if (left.length) {
    changeDevicePlan({ answers: left });
  } else {
    forgetDevicePlan();
  }
}

/** Start a private project from the plan on this device; answers where it is. */
export async function keepPlanAsProject(name: string): Promise<string> {
  const { product, by } = devicePlan();
  const send = <T, B>(path: string, method: string, body: B) =>
    clientRequest<T>(path, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  const { project } = await send<
    { project: { id: string } },
    { clientId: string; name: string }
  >(
    "/api/projects",
    "POST",
    // The same name twice is a second press, not a second project.
    { clientId: `first-sale-${product}-${name}`.slice(0, 100), name },
  );
  const scout = `/api/projects/${encodeURIComponent(project.id)}/scout`;
  const look: ScoutLookInput = {
    making: product
      ? `${name}: ${PRODUCT_LABELS[product].toLowerCase()}`
      : name,
    product,
    by,
    // Funding has its own part of an idea's page, asked about there.
    kinds: ["class", "place"],
  };
  await send(scout, "PUT", look);
  await takeOver(product, async (answer) => {
    await send(scout, "POST", answer);
  });
  return project.id;
}
