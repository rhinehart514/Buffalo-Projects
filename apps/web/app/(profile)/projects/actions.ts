"use server";

import { recordStageSchema } from "@buffalo/schema";
import { headers } from "next/headers";
import { z } from "zod";

import { checkRateLimit, ipIdentifier } from "@/lib/http/rateLimit";
import { publicPageUrl } from "@/lib/publicPages";
import type { DoorCheck } from "@/profile/projectsHomeContracts";
import { checkAddress } from "@/projectRecord/check/addressCheck";

const addressSchema = z.string().trim().min(3).max(500);

/**
 * The first read of something pasted before there is an account: the same
 * check /check runs, nothing stored. Same per-address limit as /check.
 */
export async function checkBeforeKeeping(address: string): Promise<DoorCheck> {
  const parsed = addressSchema.safeParse(address);
  if (!parsed.success) {
    return {
      status: "refused",
      message: "Paste a site, a shop page or a repository.",
    };
  }
  const request = new Request(publicPageUrl("/projects"), {
    headers: await headers(),
  });
  const limit = await checkRateLimit(
    "api.project-check-public",
    ipIdentifier(request),
  );
  if (!limit.allowed) {
    return {
      status: "refused",
      message:
        "That’s a lot of checks from one place. Try again within the hour.",
    };
  }
  const result = await checkAddress(parsed.data);
  if (result.status === "refused") {
    return { status: "refused", message: result.message };
  }
  const { check } = result;
  return {
    status: "checked",
    name: check.name,
    address: check.address,
    stage: recordStageSchema.catch("idea").parse(check.stage.stage),
    next: check.stage.next?.line ?? null,
    lines: check.lines.slice(0, 4).map((line) => ({
      text: line.text,
      tone: line.tone,
      source: line.source,
    })),
  };
}
