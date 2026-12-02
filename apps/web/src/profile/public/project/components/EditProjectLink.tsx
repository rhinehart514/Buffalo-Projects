"use client";

import { ButtonLink } from "@/components/ui/Button";
import { useProfileOwner, type SubscribeToOwnerAuth } from "@/profile/owner";

/**
 * A project is edited in one place: its page in Projects. This page reads the
 * same for everyone; when the signed-in reader is the person whose page it
 * is, it carries the way there. /app/<id> opens the Grid entry tied to the
 * project, and nothing here can write.
 */
export function EditProjectLink({
  handle,
  projectId,
  subscribeToAuth,
}: {
  handle: string;
  projectId: string;
  subscribeToAuth?: SubscribeToOwnerAuth;
}) {
  const owner = useProfileOwner(handle, subscribeToAuth) !== null;
  if (!owner) {
    return null;
  }
  return (
    <ButtonLink
      variant="secondary"
      size="sm"
      href={`/app/${encodeURIComponent(projectId)}`}
    >
      Edit
    </ButtonLink>
  );
}
