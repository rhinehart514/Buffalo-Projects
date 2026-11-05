import { projectsResponseSchema } from "@buffalo/schema";
import { z } from "zod";

import { authorizedRequest, clientRequest } from "@/lib/http/clientRequest";

/**
 * The signed-in builder's side of vouches: asking for one, seeing who
 * answered, and withdrawing a link nobody has used yet. Every response is
 * parsed here so the screens never trust an unchecked payload.
 */

export const VOUCH_EXPIRY_CHOICES = [7, 30, 90] as const;
export const DEFAULT_VOUCH_EXPIRY_DAYS = 30;
export const VOUCH_NOTE_MAX = 200;

const createdLinkSchema = z.object({
  token: z.string().min(1),
  url: z.string().min(1),
  expiresAt: z.string(),
});
export type CreatedVouchLink = z.infer<typeof createdLinkSchema>;

const ownerLinkSchema = z.object({
  id: z.string(),
  token: z.string().nullable(),
  projectId: z.string().nullable(),
  note: z.string().nullable(),
  createdAt: z.string().nullable(),
  expiresAt: z.string().nullable(),
  redeemed: z.boolean(),
  revoked: z.boolean(),
});
export type OwnerVouchLink = z.infer<typeof ownerLinkSchema>;
const ownerLinksResponseSchema = z.object({
  tokens: z.array(ownerLinkSchema),
});

const ownerVouchSchema = z.object({
  id: z.string(),
  projectId: z.string().nullable(),
  status: z.enum(["pending", "completed"]),
  completedAt: z.string().nullable(),
  authorName: z.string().nullable(),
  authorRole: z.string().nullable(),
  relationship: z.string().nullable(),
  contribution: z.string().nullable(),
  outcome: z.string().nullable(),
  text: z.string().nullable(),
  // Older servers omit it; absent means the vouch was never hidden.
  visible: z.boolean().default(true),
});
export type OwnerVouch = z.infer<typeof ownerVouchSchema>;
const ownerVouchesResponseSchema = z.object({
  vouches: z.array(ownerVouchSchema),
});

export interface VouchProject {
  id: string;
  title: string;
  privacy: "private" | "link" | "public" | "encrypted";
}

export interface CreateVouchLinkInput {
  projectId: string;
  note: string;
  expiresInDays: number;
}

export interface OwnerVouchApi {
  createLink: (input: CreateVouchLinkInput) => Promise<CreatedVouchLink>;
  listLinks: () => Promise<OwnerVouchLink[]>;
  revokeLink: (id: string) => Promise<void>;
  listVouches: () => Promise<OwnerVouch[]>;
  listProjects: () => Promise<VouchProject[]>;
}

export const ownerVouchApi: OwnerVouchApi = {
  async createLink({ projectId, note, expiresInDays }) {
    const trimmed = note.trim();
    return createdLinkSchema.parse(
      await clientRequest<unknown>(
        "/api/builder/me/vouch-tokens",
        {
          method: "POST",
          // JSON drops an undefined note, which the strict API requires.
          body: JSON.stringify({
            projectId,
            expiresInDays,
            note: trimmed || undefined,
          }),
        },
        "Couldn’t create a vouch link. Try again.",
      ),
    );
  },
  async listLinks() {
    return ownerLinksResponseSchema.parse(
      await clientRequest<unknown>("/api/builder/me/vouch-tokens"),
    ).tokens;
  },
  async revokeLink(id) {
    await authorizedRequest(
      `/api/builder/me/vouch-tokens/${encodeURIComponent(id)}`,
      { method: "DELETE" },
      "Couldn’t turn off that link. Try again.",
    );
  },
  async listVouches() {
    return ownerVouchesResponseSchema.parse(
      await clientRequest<unknown>("/api/builder/me/vouches"),
    ).vouches;
  },
  async listProjects() {
    return projectsResponseSchema
      .parse(await clientRequest<unknown>("/api/builder/projects"))
      .projects.map(({ id, title, privacy }) => ({ id, title, privacy }));
  },
};

/** A link the witness can still open: not used, not turned off, not expired. */
export function isOpenLink(link: OwnerVouchLink, nowMs: number): boolean {
  if (link.redeemed || link.revoked || !link.token || !link.expiresAt) {
    return false;
  }
  return Date.parse(link.expiresAt) > nowMs;
}

/** The address a witness opens. Built from the current origin so it matches. */
export function vouchLinkUrl(origin: string, token: string): string {
  return `${origin}/vouch/${encodeURIComponent(token)}`;
}

/** Plain-language answer to "who can see this vouch?" */
export function vouchVisibility(
  vouch: Pick<OwnerVouch, "visible" | "projectId">,
  project: VouchProject | undefined,
): { shown: boolean; label: string } {
  if (!vouch.visible) {
    return { shown: false, label: "Hidden by Buffalo Projects moderation" };
  }
  if (!vouch.projectId) {
    return { shown: true, label: "Shown on your profile" };
  }
  if (!project) {
    return { shown: false, label: "Not shown: its project is unavailable" };
  }
  if (project.privacy === "public") {
    return { shown: true, label: `Shown with ${project.title}` };
  }
  return {
    shown: false,
    label: `Not shown until ${project.title} is public`,
  };
}

export function formatVouchDate(iso: string | null): string {
  if (!iso) {
    return "";
  }
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
