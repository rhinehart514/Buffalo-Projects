// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// INSTAGRAM NORMALIZER
// Called directly by the polling cron (not via queue) since IG uses REST polling.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { writeMetric } from "@/services/metricService";
import { enqueue } from "@/services/queue";
import { createWorkEntryIdempotent } from "@/services/workEntryService";

export interface InstagramMedia {
  id: string;
  caption?: string;
  media_type?: "IMAGE" | "VIDEO" | "CAROUSEL_ALBUM";
  media_url?: string;
  permalink?: string;
  timestamp?: string;
  like_count?: number;
  comments_count?: number;
}

export interface InstagramProfile {
  id: string;
  username?: string;
  followers_count?: number;
  media_count?: number;
}

const PROMOTE_TAG_RE = /#(shipped|launched|ship)\b/i;

export async function normalizeInstagramMedia(
  builderId: string,
  media: InstagramMedia,
): Promise<{ workEntryId: string | null; milestoneQueued: boolean }> {
  const occurredAt = media.timestamp ? new Date(media.timestamp) : new Date();
  const caption = (media.caption ?? "").slice(0, 120);
  const title = caption || "Instagram post";

  const result = await createWorkEntryIdempotent(
    builderId,
    `post:${media.id}`,
    {
      source: "instagram_post",
      title,
      visibility: "public",
      occurredAt,
      ...(media.permalink ? { annotation: media.permalink } : {}),
    },
  );

  let milestoneQueued = false;
  if (result.created && PROMOTE_TAG_RE.test(media.caption ?? "")) {
    await enqueue("agent.coach.draft", {
      builderId,
      source: "instagram_post",
      workEntryId: result.id,
      reason: "tagged-post",
    });
    milestoneQueued = true;
  }

  return {
    workEntryId: result.created ? result.id : null,
    milestoneQueued,
  };
}

export async function normalizeInstagramProfile(
  builderId: string,
  profile: InstagramProfile,
): Promise<void> {
  if (profile.followers_count !== undefined) {
    await writeMetric({
      builderId,
      label: "followers",
      value: profile.followers_count,
      unit: "count",
      source: "instagram",
      bucketKey: new Date().toISOString().slice(0, 10), // one row per day
    });
  }
}
