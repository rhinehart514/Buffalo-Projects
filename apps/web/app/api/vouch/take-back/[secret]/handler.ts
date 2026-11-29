import { getBuilder } from "@/builders/service";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { enforce, ipIdentifier } from "@/lib/http/rateLimit";
import { jsonResponse } from "@/lib/http/response";
import { getProjectById } from "@/projects/repository";
import { logger } from "@/utils/logger";
import { previewTakeBack, withdrawVouch } from "@/vouches/vouchService";

export interface TakeBackDependencies {
  readonly previewTakeBack: typeof previewTakeBack;
  readonly withdrawVouch: typeof withdrawVouch;
  readonly getBuilder: typeof getBuilder;
  readonly getProjectById: typeof getProjectById;
  readonly enforce: typeof enforce;
}

const DEFAULT_DEPENDENCIES: TakeBackDependencies = {
  previewTakeBack,
  withdrawVouch,
  getBuilder,
  getProjectById,
  enforce,
};

const noStore = { "Cache-Control": CACHE_CONTROL.privateNoStore };

/** What the witness said and whose page it is on, so they know what they would remove. */
export async function readTakeBack(
  request: Request,
  secret: string,
  deps: TakeBackDependencies = DEFAULT_DEPENDENCIES,
) {
  const limited = await deps.enforce(
    "api.vouch-read-public",
    ipIdentifier(request),
  );
  if (limited) {
    return limited;
  }
  try {
    const preview = await deps.previewTakeBack(secret);
    if (!preview) {
      return jsonResponse(
        { error: "Nothing to take back", reason: "not_found" },
        { status: 404, headers: noStore },
      );
    }
    const [builder, project] = await Promise.all([
      deps.getBuilder(preview.builderId),
      preview.projectId
        ? deps.getProjectById(preview.builderId, preview.projectId)
        : null,
    ]);
    const builderName = builder?.name ?? null;
    const projectName = project?.title ?? null;
    return jsonResponse(
      {
        builderName: builderName ?? "a Buffalo Builder",
        projectName,
        authorName: preview.authorName,
        text: preview.text,
      },
      { headers: noStore },
    );
  } catch (err) {
    logger.error("Error reading vouch take-back:", err);
    return jsonResponse(
      { error: "Failed to read this vouch" },
      { status: 500, headers: noStore },
    );
  }
}

/** The witness takes the vouch back. It is deleted everywhere. */
export async function withdrawTakeBack(
  request: Request,
  secret: string,
  deps: TakeBackDependencies = DEFAULT_DEPENDENCIES,
) {
  const limited = await deps.enforce(
    "api.vouch-take-back",
    ipIdentifier(request),
  );
  if (limited) {
    return limited;
  }
  try {
    const result = await deps.withdrawVouch(secret);
    if (!result.ok) {
      return jsonResponse(
        { error: "Nothing to take back", reason: "not_found" },
        { status: 404, headers: noStore },
      );
    }
    return jsonResponse({ success: true }, { headers: noStore });
  } catch (err) {
    logger.error("Error withdrawing vouch:", err);
    return jsonResponse(
      { error: "Failed to take back this vouch" },
      { status: 500, headers: noStore },
    );
  }
}
