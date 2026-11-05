import { z } from "zod";

import {
  embedConfigurationSchema,
  embedThemeSchema,
  type EmbedConfigurationV1,
} from "./contracts";
import { normalizeExactHttpsOrigin } from "./origins";

import type { NetworkSubject } from "@/lib/http/networkAuth";

const exactOriginSchema = z
  .string()
  .trim()
  .refine(
    (value) => normalizeExactHttpsOrigin(value) !== null,
    "Use an exact HTTPS origin, such as https://example.org, without a path.",
  )
  .transform((value) => new URL(value).origin);

export const organizationEmbedCommandSchema = z
  .object({
    expectedOrganizationRevision: z.number().int().nonnegative(),
    expectedUpdatedAt: z.string().datetime().nullable(),
    enabled: z.boolean(),
    allowedOrigins: z.array(exactOriginSchema).max(32),
    theme: embedThemeSchema,
  })
  .strict()
  .superRefine((value, context) => {
    if (value.enabled && value.allowedOrigins.length === 0) {
      context.addIssue({
        code: "custom",
        path: ["allowedOrigins"],
        message: "Add the website where the embed will appear.",
      });
    }
  });

export type OrganizationEmbedCommand = z.infer<
  typeof organizationEmbedCommandSchema
>;

export class OrganizationEmbedConflict extends Error {}
export class OrganizationEmbedUnavailable extends Error {}

export interface OrganizationEmbedAccess {
  readonly organizationId: string;
  readonly revision: number;
}

export interface OrganizationEmbedWrite {
  readonly organizationId: string;
  readonly subject: NetworkSubject;
  readonly command: OrganizationEmbedCommand;
}

export interface OrganizationEmbedDependencies {
  authenticate(request: Request): Promise<NetworkSubject | null>;
  authorize(
    identifier: string,
    subject: NetworkSubject,
  ): Promise<OrganizationEmbedAccess | null>;
  read(organizationId: string): Promise<EmbedConfigurationV1 | null>;
  write(input: OrganizationEmbedWrite): Promise<EmbedConfigurationV1>;
}

export function prepareOrganizationEmbedConfiguration(
  organizationId: string,
  command: OrganizationEmbedCommand,
  current: EmbedConfigurationV1 | null,
  now = new Date(),
): EmbedConfigurationV1 {
  if ((current?.updatedAt ?? null) !== command.expectedUpdatedAt) {
    throw new OrganizationEmbedConflict(
      "Website settings changed. Reload before saving.",
    );
  }
  const previousTime = current ? Date.parse(current.updatedAt) : 0;
  const updatedAt = new Date(
    Math.max(now.getTime(), previousTime + 1),
  ).toISOString();
  return embedConfigurationSchema.parse({
    schemaVersion: 1,
    id: current?.id ?? organizationId,
    resourceType: "organization",
    resourceId: organizationId,
    projectionVersion: "organization.v1",
    sections: ["identity", "activity"],
    theme: command.theme,
    locale: "en-US",
    canonicalAction: "new-tab",
    allowedOrigins: [...new Set(command.allowedOrigins)],
    createdAt: current?.createdAt ?? updatedAt,
    updatedAt,
    revokedAt: command.enabled ? null : updatedAt,
  });
}

function json(
  body: {
    ok: boolean;
    error?: string;
    organizationId?: string;
    revision?: number;
    configuration?: EmbedConfigurationV1 | null;
  },
  status = 200,
): Response {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export function createOrganizationEmbedHandlers(
  dependencies: OrganizationEmbedDependencies,
) {
  async function handle(
    request: Request,
    identifier: string,
    mutate: boolean,
  ): Promise<Response> {
    const subject = await dependencies.authenticate(request);
    if (!subject) {
      return json(
        { ok: false, error: "Sign in to manage website settings." },
        401,
      );
    }
    try {
      const access = await dependencies.authorize(identifier, subject);
      if (!access) {
        return json({ ok: false, error: "Organization unavailable." }, 404);
      }
      if (!mutate) {
        return json({
          ok: true,
          organizationId: access.organizationId,
          revision: access.revision,
          configuration: await dependencies.read(access.organizationId),
        });
      }
      const command = organizationEmbedCommandSchema.parse(
        await request.json(),
      );
      if (command.expectedOrganizationRevision !== access.revision) {
        return json(
          { ok: false, error: "Organization changed. Reload before saving." },
          409,
        );
      }
      const configuration = await dependencies.write({
        organizationId: access.organizationId,
        subject,
        command,
      });
      return json({
        ok: true,
        organizationId: access.organizationId,
        revision: access.revision,
        configuration,
      });
    } catch (error) {
      if (error instanceof z.ZodError || error instanceof SyntaxError) {
        return json(
          { ok: false, error: "Check the website addresses and try again." },
          400,
        );
      }
      if (error instanceof OrganizationEmbedConflict) {
        return json({ ok: false, error: error.message }, 409);
      }
      if (error instanceof OrganizationEmbedUnavailable) {
        return json({ ok: false, error: "Organization unavailable." }, 404);
      }
      return json(
        {
          ok: false,
          error: "Website settings could not be saved or loaded. Try again.",
        },
        503,
      );
    }
  }
  return {
    GET: (request: Request, identifier: string) =>
      handle(request, identifier, false),
    PUT: (request: Request, identifier: string) =>
      handle(request, identifier, true),
  };
}
