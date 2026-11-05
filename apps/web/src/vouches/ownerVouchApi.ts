import { projectsResponseSchema } from "@buffalo/schema";

import {
  createdLinkSchema,
  ownerLinksResponseSchema,
  ownerVouchesResponseSchema,
  type CreatedVouchLink,
  type CreateVouchLinkInput,
  type OwnerVouch,
  type OwnerVouchLink,
  type VouchProject,
} from "./contracts";

import { authorizedRequest, clientRequest } from "@/lib/http/clientRequest";

/**
 * The signed-in builder's side of vouches: asking for one, seeing who
 * answered, and withdrawing a link nobody has used yet. Every response is
 * parsed here so the screens never trust an unchecked payload.
 */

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
