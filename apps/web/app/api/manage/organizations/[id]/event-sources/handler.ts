import { ZodError } from "zod";

import {
  authenticateOrganizationSubject,
  authorizedOrganization,
  mapOrganizationError,
  organizationRepository,
  readJsonObject,
  unauthorizedResponse,
  unavailableResponse,
} from "../../_shared";

import {
  EventSourcePreviewCommandSchema,
  EventSourceSubmitCommandSchema,
  type EventSourceSubmission,
} from "@/events/sourceContracts";
import {
  dataSourceId,
  detectEventSource,
  feedForDetectedSource,
  previewEventSource,
  publicFetcher,
  readEventFeed,
  type EventReaderOptions,
} from "@/events/sourceReader";
import {
  createEventSourceStore,
  EventSourceStoreError,
  type EventSourceStore,
} from "@/events/sourceStore";
import type { NetworkSubject } from "@/lib/networkAuth";
import { privateNoStoreJson as privateJson } from "@/lib/noStoreJson";
import { enforce } from "@/lib/rateLimit";
import type { OrganizationRecordV1 } from "@/organizations/contracts";
import type { OrganizationRepository } from "@/organizations/repository";
import { adminDb } from "@/services/firebaseAdmin";

export interface EventSourceRouteContext {
  readonly params: Promise<{ id: string }>;
}

export interface EventSourceRouteDependencies {
  readonly authenticate: (request: Request) => Promise<NetworkSubject | null>;
  readonly repository: OrganizationRepository;
  readonly store: EventSourceStore;
  /** Fetcher and model seams; production refuses private addresses. */
  readonly reader: Omit<EventReaderOptions, "now">;
  /** Returns a 429 response when the caller is over budget. */
  readonly limit: (key: string) => Promise<Response | null>;
  readonly now: () => Date;
}

/** Fetch and parse failures are the organizer's to fix, so name them. */
class UnreadableSourceError extends Error {}

async function reading<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    throw new UnreadableSourceError(
      error instanceof Error ? error.message : String(error),
    );
  }
}

function routeError(error: Error): Response {
  if (error instanceof ZodError) {
    return privateJson(
      {
        error: error.issues[0]?.message ?? "Enter a full https:// link",
      },
      400,
    );
  }
  if (error instanceof UnreadableSourceError) {
    return privateJson(
      { error: `We could not read that link: ${error.message}` },
      422,
    );
  }
  if (error instanceof EventSourceStoreError) {
    return privateJson({ error: error.message }, 409);
  }
  return privateJson({ error: "Event source request failed" }, 500);
}

type Access =
  | { readonly response: Response }
  | {
      readonly subject: NetworkSubject;
      readonly organization: OrganizationRecordV1;
    };

async function authorize(
  request: Request,
  identifier: string,
  operation: "read" | "connect-source",
  dependencies: EventSourceRouteDependencies,
): Promise<Access> {
  const subject = await dependencies.authenticate(request);
  if (!subject) {
    return { response: unauthorizedResponse() };
  }
  try {
    const managed = await authorizedOrganization(
      identifier,
      subject,
      operation,
      dependencies.repository,
    );
    return managed
      ? { subject, organization: managed.record }
      : { response: unavailableResponse() };
  } catch (error) {
    return { response: mapOrganizationError(error) };
  }
}

async function list(
  request: Request,
  identifier: string,
  dependencies: EventSourceRouteDependencies,
): Promise<Response> {
  const access = await authorize(request, identifier, "read", dependencies);
  if ("response" in access) {
    return access.response;
  }
  try {
    return privateJson({
      ok: true,
      sources: await dependencies.store.listForOrganization(
        access.organization.id,
      ),
    });
  } catch (error) {
    return routeError(
      error instanceof Error ? error : new Error(String(error)),
    );
  }
}

async function preview(
  request: Request,
  identifier: string,
  dependencies: EventSourceRouteDependencies,
): Promise<Response> {
  const access = await authorize(
    request,
    identifier,
    "connect-source",
    dependencies,
  );
  if ("response" in access) {
    return access.response;
  }
  const limited = await dependencies.limit(
    `event-source-preview:${access.subject.uid}`,
  );
  if (limited) {
    return limited;
  }
  try {
    const { url } = EventSourcePreviewCommandSchema.parse(
      await readJsonObject(request),
    );
    const options = { ...dependencies.reader, now: dependencies.now() };
    const preview = await reading(async () => {
      const detected = await detectEventSource(url, options);
      const feed = feedForDetectedSource(detected, {
        id: dataSourceId(access.organization.id, url),
        organization: access.organization.displayName,
        type: "",
        audience: "",
      });
      return previewEventSource(detected, feed, options);
    });
    return privateJson({ ok: true, preview });
  } catch (error) {
    return routeError(
      error instanceof Error ? error : new Error(String(error)),
    );
  }
}

/**
 * Stores a pending source. Detection runs again here (a client's preview is
 * not trusted), but only the deterministic readers are counted: the model
 * runs at preview time and in the daily refresh, not twice per submission.
 */
async function submit(
  request: Request,
  identifier: string,
  dependencies: EventSourceRouteDependencies,
): Promise<Response> {
  const access = await authorize(
    request,
    identifier,
    "connect-source",
    dependencies,
  );
  if ("response" in access) {
    return access.response;
  }
  const limited = await dependencies.limit(
    `event-source-submit:${access.subject.uid}`,
  );
  if (limited) {
    return limited;
  }
  try {
    const command = EventSourceSubmitCommandSchema.parse(
      await readJsonObject(request),
    );
    const now = dependencies.now();
    const options = { ...dependencies.reader, now };
    const { detected, feed, previewEventCount } = await reading(async () => {
      const detected = await detectEventSource(command.url, options);
      const feed = feedForDetectedSource(detected, {
        id: dataSourceId(access.organization.id, command.url),
        organization: access.organization.displayName,
        type: command.type,
        audience: command.audience,
      });
      const previewEventCount =
        feed.format === "page"
          ? null
          : (await readEventFeed(feed, options, detected.text)).result.records
              .length;
      return { detected, feed, previewEventCount };
    });
    const at = now.toISOString();
    const submission: EventSourceSubmission = {
      feed,
      organizationId: access.organization.id,
      submittedUrl: command.url,
      submittedBy: access.subject.uid,
      detectedVia: detected.detectedVia,
      previewEventCount,
      status: "pending",
      createdAt: at,
      updatedAt: at,
      reviewedAt: null,
      reviewedBy: null,
      reviewReason: null,
    };
    return privateJson(
      { ok: true, source: await dependencies.store.submit(submission) },
      201,
    );
  } catch (error) {
    return routeError(
      error instanceof Error ? error : new Error(String(error)),
    );
  }
}

export function createEventSourceHandlers(
  dependencies: EventSourceRouteDependencies,
) {
  return {
    async GET(request: Request, context: EventSourceRouteContext) {
      return list(request, (await context.params).id, dependencies);
    },
    async POST(request: Request, context: EventSourceRouteContext) {
      return submit(request, (await context.params).id, dependencies);
    },
    async PREVIEW(request: Request, context: EventSourceRouteContext) {
      return preview(request, (await context.params).id, dependencies);
    },
  };
}

export function productionEventSourceHandlers() {
  return createEventSourceHandlers({
    authenticate: authenticateOrganizationSubject,
    repository: organizationRepository(),
    store: createEventSourceStore(adminDb),
    reader: { fetcher: publicFetcher },
    // Previews can spend a model call, so they share the agent budget.
    limit: (key) => enforce("api.agent", key),
    now: () => new Date(),
  });
}
