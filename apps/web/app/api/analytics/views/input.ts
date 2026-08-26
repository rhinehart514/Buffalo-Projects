import type { DecodedIdToken } from "firebase-admin/auth";
import { z } from "zod";

export const viewRequestSchema = z.object({
  handle: z
    .string()
    .trim()
    .min(1)
    .max(60)
    .transform((value) => value.toLowerCase()),
  projectId: z.string().nullable().optional(),
  referrer: z.string().nullable().optional(),
  campaignId: z.string().nullable().optional(),
  channel: z.string().nullable().optional(),
});

type VerifiedViewer = {
  viewerId: string;
  viewerName: string | null;
  viewerRole: string | null;
  viewerAvatarUrl: string | null;
};

export function verifiedViewer(
  decoded: DecodedIdToken | null,
): VerifiedViewer | null {
  if (!decoded) {
    return null;
  }

  const name = z.string().trim().min(1).safeParse(decoded["name"]);
  const role = z.string().trim().min(1).safeParse(decoded["role"]);
  return {
    viewerId: decoded.uid,
    viewerName: name.success ? name.data : null,
    viewerRole: role.success ? role.data : null,
    viewerAvatarUrl: decoded.picture?.trim() || null,
  };
}
