import { createHash } from "node:crypto";

import { NextResponse } from "next/server";
import { z } from "zod";

import { verifyNetworkSubject } from "@/lib/networkAuth";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { listPublicOrganizationProjections } from "@/organizations/capabilities";
import {
  createOrganizationClaimRequestStore,
  OrganizationClaimRequestError,
} from "@/organizations/claimRequests";
import { parseOrganizationRecord } from "@/organizations/contracts";
import { createOrganizationRepository } from "@/organizations/repository";

const inputSchema = z
  .object({
    name: z.string().trim().min(2).max(240),
    website: z
      .string()
      .trim()
      .url()
      .max(2000)
      .refine((value) => {
        const url = new URL(value);
        return (
          ["http:", "https:"].includes(url.protocol) &&
          !url.username &&
          !url.password
        );
      }, "Enter a public HTTP or HTTPS website"),
    reason: z.string().trim().min(10).max(1600),
  })
  .strict();

const normalize = (value: string) =>
  value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const json = (body: object, status = 200) =>
  NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });

function defaults() {
  return {
    authenticate: verifyNetworkSubject,
    rateLimit: enforceApiRateLimit,
    listPublic: listPublicOrganizationProjections,
    repository: createOrganizationRepository(),
    store: createOrganizationClaimRequestStore(),
  };
}

export function createOrganizationRequestHandler(
  overrides: Partial<ReturnType<typeof defaults>> = {},
) {
  const deps = { ...defaults(), ...overrides };
  return async (request: Request) => {
    try {
      const subject = await deps.authenticate(request);
      if (!subject) {
        return json(
          { ok: false, error: "Sign in to submit your request." },
          401,
        );
      }
      if (!subject.email || !subject.emailVerified) {
        return json(
          {
            ok: false,
            error: "Verify your email before submitting your request.",
          },
          403,
        );
      }
      const limit = await deps.rateLimit(
        request,
        `organization-add:${subject.uid}`,
      );
      if (!limit.allowed) {
        return (
          limit.response ??
          json({ ok: false, error: "Too many requests. Try again later." }, 429)
        );
      }
      const raw = await request.text();
      if (raw.length > 10000) {
        return json({ ok: false, error: "Request is too large." }, 413);
      }
      let input: z.infer<typeof inputSchema>;
      try {
        input = inputSchema.parse(JSON.parse(raw));
      } catch {
        return json(
          {
            ok: false,
            error:
              "Enter an organization name, a valid website, and your connection to the organization (at least 10 characters).",
          },
          400,
        );
      }
      const key = normalize(input.name);
      if (!key) {
        return json(
          { ok: false, error: "Enter a searchable organization name." },
          400,
        );
      }
      const match = (await deps.listPublic()).find((p) =>
        [p.organization.displayName, ...p.organization.aliases].some(
          (name) => normalize(name) === key,
        ),
      );
      if (match) {
        return json(
          {
            ok: false,
            error:
              "This organization already has a page. Open it to request access.",
            href: `/organizations/${encodeURIComponent(match.organization.slug)}`,
          },
          409,
        );
      }
      const slug = key.replaceAll(" ", "-").slice(0, 100);
      const id = `requested-${createHash("sha256").update(key).digest("hex").slice(0, 24)}`;
      const prior = await deps.store.getForSubject(id, subject.uid);
      if (prior) {
        if (prior.status === "pending") {
          return json({ ok: true, status: "pending", requestId: prior.id });
        }
        return json(
          {
            ok: false,
            error:
              "Your previous request has been reviewed. Check your organizations or find the public page before submitting again.",
          },
          409,
        );
      }
      if (await deps.repository.getBySlug(slug)) {
        return json(
          {
            ok: false,
            error:
              "An organization with this name is already listed or awaiting review. Check the directory or try again after review.",
          },
          409,
        );
      }
      const now = new Date().toISOString();
      const organization = parseOrganizationRecord({
        schemaVersion: 1,
        id,
        slug,
        displayName: input.name,
        aliases: [],
        identityState: "provisional",
        lifecycle: "inactive",
        stewardship: "unclaimed",
        canonicalWebsite: input.website,
        authoredDescription: null,
        authoredLinks: [],
        createdAt: now,
        updatedAt: now,
        revision: 0,
      });
      const result = await deps.store.createPending({
        organizationId: id,
        organizationSlug: slug,
        organizationRevision: 0,
        organization,
        claimantSubjectId: subject.uid,
        claimantEmail: subject.email,
        reason: `Add organization: ${input.name}\n\n${input.reason}`,
        evidenceUrls: [input.website],
      });
      return json(
        { ok: true, status: "pending", requestId: result.request.id },
        result.created ? 201 : 200,
      );
    } catch (error) {
      if (
        error instanceof OrganizationClaimRequestError &&
        ["conflict", "already_exists", "unavailable"].includes(error.code)
      ) {
        return json(
          {
            ok: false,
            error:
              "This organization already has a request or record. Check the directory before trying again.",
          },
          409,
        );
      }
      return json(
        {
          ok: false,
          error:
            "Your request could not be saved. Your details are still here; please try again.",
        },
        503,
      );
    }
  };
}
